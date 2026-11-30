"""Import customers + transactions from an Excel sheet (one row per transaction).

    python manage.py import_excel file.xlsx --dry-run     # check only, saves nothing
    python manage.py import_excel file.xlsx               # real import
Options: --sheet NAME, --skip-bad (import good customers, report the rest), --user USERNAME
Weights are recomputed by the system (2 decimals, half-up); balances are rebuilt from the full history.
"""
import re
from collections import defaultdict
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal

import jdatetime
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction as db
from openpyxl import load_workbook
from rest_framework.exceptions import ValidationError

from funds import services
from funds.models import Customer, Transaction

def norm(s):
    s = str(s if s is not None else '').replace('ي', 'ی').replace('ك', 'ک')
    return re.sub(r'[\s\u200c()_\-]', '', s).lower()

def digits(s):
    return str(s).translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'))

RAW = {
    'first_name': ['نام', 'first_name', 'firstname', 'name'],
    'last_name': ['نام خانوادگی', 'last_name', 'lastname', 'family'],
    'full_name': ['نام و نام خانوادگی', 'نام کامل', 'مشتری', 'نام مشتری', 'full_name', 'customer'],
    'city': ['شهر', 'city'],
    'phone': ['موبایل', 'شماره موبایل', 'تلفن همراه', 'همراه', 'شماره همراه', 'mobile', 'phone', 'phone_number'],
    'date': ['تاریخ', 'تاریخ تراکنش', 'date', 'transaction_date'],
    'type': ['نوع', 'نوع تراکنش', 'type', 'transaction_type'],
    'amount': ['مبلغ', 'مبلغ ریال', 'مبلغ (ریال)', 'amount'],
    'price': ['قیمت', 'قیمت طلا', 'قیمت هر گرم', 'قیمت هر گرم طلا', 'نرخ', 'price', 'gold_price'],
    'weight': ['وزن', 'وزن طلا', 'گرم', 'weight', 'gold_weight'],
    'note': ['توضیحات', 'شرح', 'description', 'note'],
}
ALIASES = {k: {norm(a) for a in v} for k, v in RAW.items()}
TYPES = {norm(k): v for k, v in {'واریز': 'deposit', 'deposit': 'deposit', 'برداشت': 'withdrawal', 'withdrawal': 'withdrawal',
         'withdraw': 'withdrawal', 'معامله': 'trade', 'معامله طلا': 'trade', 'فروش': 'trade', 'trade': 'trade', 'انتقال': 'transfer', 'transfer': 'transfer'}.items()}

def map_headers(row):
    cols = {}
    for i, h in enumerate(row):
        n, n2 = norm(h), norm(re.sub(r'\(.*?\)', '', str(h or '')))  # also match without a trailing "(unit)"
        for k, al in ALIASES.items():
            if (n in al or n2 in al) and k not in cols:
                cols[k] = i
    return cols

def parse_phone(v):
    if isinstance(v, float) and v.is_integer(): v = int(v)
    p = re.sub(r'\D', '', digits(v))
    if p.startswith('98') and len(p) == 12: p = '0' + p[2:]
    elif len(p) == 10 and p.startswith('9'): p = '0' + p
    if not re.fullmatch(r'09\d{9}', p): raise ValueError(f'invalid mobile number: {v!r}')
    return p

def parse_date(v):
    if isinstance(v, datetime): return v.date()
    if isinstance(v, date): return v
    p = [int(x) for x in re.split(r'[/\-.]', digits(v).strip().split()[0]) if x]
    y, m, d = p[:3]
    return jdatetime.date(y, m, d).togregorian() if y < 1700 else date(y, m, d)

def parse_num(v):
    if v is None or str(v).strip() == '': return None
    if isinstance(v, (int, float, Decimal)): return Decimal(str(v))
    return Decimal(re.sub(r'[,٬\s]', '', digits(v)).replace('٫', '.').replace('/', '.'))

class _Skip(Exception):
    pass

class Command(BaseCommand):
    help = 'Import customers and transactions from an Excel file (see module docstring).'

    def add_arguments(self, p):
        p.add_argument('file'); p.add_argument('--sheet'); p.add_argument('--user')
        p.add_argument('--dry-run', action='store_true'); p.add_argument('--skip-bad', action='store_true')

    def handle(self, *a, **o):
        out = self.stdout.write
        ws = (lambda wb: wb[o['sheet']] if o['sheet'] else wb.active)(load_workbook(o['file'], data_only=True, read_only=True))
        rows = list(ws.iter_rows(values_only=True))
        for hi, r in enumerate(rows[:15]):
            cols = map_headers(r)
            if all(k in cols for k in ('phone', 'date', 'type', 'price')): break
        else:
            raise CommandError('Required columns not found (mobile, date, type, price). Headers seen in the first row: %s' % [c for c in rows[0] if c])
        if not ('full_name' in cols or ('first_name' in cols and 'last_name' in cols)):
            raise CommandError('Name columns not found (need first name + last name, or full name).')
        user = get_user_model().objects.filter(username=o['user']).first() if o['user'] else None
        by, info, bad = defaultdict(list), {}, defaultdict(list)
        for n, r in enumerate(rows[hi + 1:], start=hi + 2):
            if not any(c not in (None, '') for c in r): continue
            g = lambda k: r[cols[k]] if k in cols and cols[k] < len(r) else None
            key = f'row {n}'
            try:
                key = phone = parse_phone(g('phone'))
                typ = TYPES.get(norm(g('type')))
                if not typ: raise ValueError(f'unknown type: {g("type")!r}')
                d, price, amount, w = parse_date(g('date')), parse_num(g('price')), parse_num(g('amount')), parse_num(g('weight'))
                if typ != 'transfer' and (not price or price <= 0): raise ValueError('invalid gold price')
                price = price or Decimal(0)  # transfers may have no rate
                if typ in ('trade', 'transfer'):
                    if (not w or w <= 0) and amount and amount > 0 and price: w = amount / price
                    if not w or w <= 0: raise ValueError(f'{typ} needs a weight')
                elif not amount or amount <= 0: raise ValueError('deposit/withdrawal needs an amount')
                if phone not in info:
                    if 'full_name' in cols and not g('first_name'):
                        parts = str(g('full_name') or '').split(); first, last = ' '.join(parts[:-1]), (parts[-1] if parts else '')
                    else: first, last = str(g('first_name') or '').strip(), str(g('last_name') or '').strip()
                    if not first or not last: raise ValueError('missing first/last name')
                    info[phone] = {'first_name': first, 'last_name': last, 'city': str(g('city') or '').strip() or '-', 'phone_number': phone}
                by[phone].append({'n': n, 'date': d, 'type': typ, 'price': int(price), 'note': str(g('note') or ''),
                                  'amount': int(amount.to_integral_value(ROUND_HALF_UP)) if amount else 0,
                                  'weight': w if typ in ('trade', 'transfer') else None, 'file_w': None if typ in ('trade', 'transfer') else w})
            except Exception as e:
                bad[key].append(f'row {n}: {e}')
        done = imported = 0; skipped, failed, warns = [], [], []
        with db.atomic():
            for phone, items in by.items():
                if phone in bad: continue
                items.sort(key=lambda x: (x['date'], x['n']))
                try:
                    with db.atomic():
                        c = Customer.objects.filter(phone_number=phone).first()
                        if c and c.transactions.exists(): skipped.append(phone); raise _Skip
                        c = c or Customer.objects.create(**info[phone])
                        objs = []
                        for it in items:
                            t = Transaction(customer=c, created_by=user, transaction_type=it['type'], transaction_date=it['date'],
                                            gold_price=it['price'], amount=it['amount'], gold_weight=it['weight'] or 0, description=it['note'])
                            services.derive(t)
                            if it['file_w'] is not None and abs(Decimal(it['file_w']) - t.gold_weight) > Decimal('0.01'):
                                warns.append(f'row {it["n"]}: file weight {it["file_w"]} differs from computed {t.gold_weight}')
                            objs.append(t)
                        Transaction.objects.bulk_create(objs)
                        services.recalculate(c)
                        services.log(user, c, None, 'customer_imported', None, {'transactions': len(objs)})
                        done += 1; imported += len(objs)
                except _Skip: pass
                except ValidationError as e:
                    m = next(iter(e.detail.values())); m = m[0] if isinstance(m, list) else m
                    failed.append(f'{phone} ({info[phone]["first_name"]} {info[phone]["last_name"]}): {m}')
            problems = bool(bad or failed)
            if o['dry_run'] or (problems and not o['skip_bad']): db.set_rollback(True)
        for k, v in bad.items(): out(f'ERROR {k}: ' + '; '.join(v[:3]))
        for f in failed: out('ERROR balance problem for ' + f)
        for w in warns[:20]: out('WARNING ' + w)
        for s in skipped: out(f'SKIPPED {s}: customer already has transactions')
        saved = not o['dry_run'] and (not problems or o['skip_bad'])
        out(f'\n{"IMPORTED" if saved else "NOTHING SAVED (would import)"}: {done} customers, {imported} transactions'
            f' | errors: {len(bad) + len(failed)} | skipped: {len(skipped)} | warnings: {len(warns)}')
        if o['dry_run']: out('Dry run only: remove --dry-run to save.')
        elif problems and not o['skip_bad']: out('Fix the errors above and run again, or use --skip-bad to import only the clean customers.')
