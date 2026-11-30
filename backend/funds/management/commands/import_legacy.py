"""Import the OLD per-customer Excel files (one file = one customer).

Expected layout: header row (date | amount | gold rate | pure weight | total weight | notes), first data row's first
cell holds "title name / mobile / city". Old files are in Toman -> converted to Rial (x10) by default.

    python manage.py import_legacy "C:\\old-files" --dry-run     # a folder of .xlsx files, or one file, or a pattern
    python manage.py import_legacy "C:\\old-files"               # real import
Options: --unit rial (if amounts are already Rial), --skip-bad, --user USERNAME
"""
import glob
import os
import re
from decimal import ROUND_HALF_UP, Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction as db
from openpyxl import load_workbook
from rest_framework.exceptions import ValidationError

from funds import services
from funds.models import Customer, Transaction
from .import_excel import digits, norm, parse_date, parse_phone

TITLES = ('خانوم', 'خانم', 'آقای', 'اقای', 'جناب', 'سرکار', 'دکتر', 'مهندس')

class _Skip(Exception):
    pass

def money(v):  # "5/200/000" -> 5200000 ('/' is the thousands separator in money columns)
    if v is None or str(v).strip() == '': return None
    if isinstance(v, (int, float, Decimal)): return Decimal(str(v))
    return Decimal(re.sub(r'[/,٬\s]', '', digits(v)))

def weight(v):  # "11/940" -> 11.940 ('/' is the decimal separator in weight columns)
    if v is None or str(v).strip() == '': return None
    if isinstance(v, (int, float, Decimal)): return Decimal(str(v))
    return Decimal(re.sub(r'[,٬\s]', '', digits(v)).replace('/', '.').replace('٫', '.'))

def find_cols(rows):
    for hi, r in enumerate(rows[:10]):
        h = [norm(c) for c in r]
        if any('تاریخ' in x for x in h):
            def f(*keys, default):
                return next((i for i, x in enumerate(h) if all(k in x for k in keys)), default)
            total = f('وزن', 'کل', default=5)
            return hi, {'date': f('تاریخ', default=1), 'amount': f('مبلغ', default=2), 'price': f('نرخ', default=3),
                        'weight': f('وزن', 'خالص', default=4), 'total': total, 'note': total + 1}
    raise ValueError('header row (with a date column) not found')

def parse_customer(s):
    parts = [p.strip() for p in str(s).replace('\\', '/').split('/') if p.strip()]
    for i, p in enumerate(parts):
        try: phone = parse_phone(p); break
        except ValueError: continue
    else: raise ValueError(f'mobile number not found in: {s!r}')
    name = ' '.join(parts[:i])
    for t in TITLES: name = re.sub(rf'^{t}\s+', '', name)
    words = name.split()
    if not words: raise ValueError(f'customer name not found in: {s!r}')
    return {'first_name': words[0], 'last_name': ' '.join(words[1:]) or '-', 'city': ' '.join(parts[i + 1:]) or '-', 'phone_number': phone}

class Command(BaseCommand):
    help = 'Import old per-customer Excel files (see module docstring).'

    def add_arguments(self, p):
        p.add_argument('paths', nargs='+'); p.add_argument('--unit', choices=['toman', 'rial'], default='toman'); p.add_argument('--user')
        p.add_argument('--dry-run', action='store_true'); p.add_argument('--skip-bad', action='store_true')

    def one(self, path, mult, user):
        rows = list(load_workbook(path, data_only=True).active.iter_rows(values_only=True))
        hi, c = find_cols(rows); data = rows[hi + 1:]
        cell = next((r[0] for r in data if r and r[0] not in (None, '')), None)
        if cell is None: raise ValueError('customer info (name / mobile / city) not found in the first column')
        info = parse_customer(cell); items, warns, prev_tot = [], [], None
        for n, r in enumerate(data, start=hi + 2):
            g = lambda k: r[c[k]] if c[k] < len(r) else None
            if g('date') in (None, ''): continue
            try:
                d, amt, price, w, tot = parse_date(g('date')), money(g('amount')), money(g('price')), weight(g('weight')), weight(g('total'))
                note = str(g('note') or '').strip()
                if amt:
                    typ, amt = ('deposit' if amt > 0 else 'withdrawal'), abs(amt)
                    if typ == 'deposit' and w and tot is not None and prev_tot is not None and abs((prev_tot - tot) - w) <= Decimal('0.01'):
                        typ = 'withdrawal'; warns.append(f'row {n}: the file total DEcreases by the weight, so this row was imported as a WITHDRAWAL ("{note}")')
                    if not price: raise ValueError('gold rate missing')
                elif w and w > 0:
                    typ = 'transfer'  # weight-only row: the rate is optional
                else: raise ValueError('no amount or weight')
            except Exception as e:
                raise ValueError(f'row {n}: {e}')
            prev_tot = tot
            items.append({'n': n, 'date': d, 'type': typ, 'price': int((price or 0) * mult), 'tot': tot, 'note': note,
                          'amount': 0 if typ == 'transfer' else int((amt * mult).to_integral_value(ROUND_HALF_UP)),
                          'weight': w if typ == 'transfer' else None, 'file_w': None if typ == 'transfer' else w})
        if not items: raise ValueError('no transaction rows found')
        cust = Customer.objects.filter(phone_number=info['phone_number']).first()
        if cust and cust.transactions.exists(): raise _Skip
        cust = cust or Customer.objects.create(**info)
        items.sort(key=lambda x: (x['date'], x['n'])); objs = []
        for it in items:
            t = Transaction(customer=cust, created_by=user, transaction_type=it['type'], transaction_date=it['date'], gold_price=it['price'],
                            amount=it['amount'], gold_weight=it['weight'] or 0, description=it['note'])
            services.derive(t)
            if it['file_w'] is not None and abs(it['file_w'] - t.gold_weight) > Decimal('0.01'):
                warns.append(f'row {it["n"]}: file weight {it["file_w"]} differs from computed {t.gold_weight}')
            objs.append(t)
        Transaction.objects.bulk_create(objs); services.recalculate(cust)
        services.log(user, cust, None, 'customer_imported', None, {'transactions': len(objs), 'source': os.path.basename(path)})
        mism = 0
        for it, t in zip(items, cust.transactions.order_by('transaction_date', 'id')):
            if it['tot'] is not None and abs(t.new_balance - it['tot']) > Decimal('0.005'):
                mism += 1
                if mism <= 3: warns.append(f'row {it["n"]}: running total in file {it["tot"]} vs system {t.new_balance}')
        if mism > 3: warns.append(f'... {mism} running-total mismatches in total')
        return info, len(items), cust.transactions.order_by('transaction_date', 'id').last().new_balance, warns

    def handle(self, *a, **o):
        out = self.stdout.write; mult = 10 if o['unit'] == 'toman' else 1
        files = []
        for p in o['paths']:
            files += sorted(glob.glob(os.path.join(p, '*.xlsx'))) if os.path.isdir(p) else sorted(glob.glob(p))
        files = [f for f in files if not os.path.basename(f).startswith('~$')]
        if not files: raise CommandError('No .xlsx files found')
        user = get_user_model().objects.filter(username=o['user']).first() if o['user'] else None
        ok = tx = errors = skipped = nwarn = 0
        with db.atomic():
            for f in files:
                name = os.path.basename(f)
                try:
                    with db.atomic(): info, n, bal, warns = self.one(f, mult, user)
                    ok += 1; tx += n; nwarn += len(warns)
                    out(f'OK  {name}: {info["first_name"]} {info["last_name"]} | {info["phone_number"]} | {info["city"]} | {n} rows | final balance {bal} g')
                    for w in warns: out('    WARNING ' + w)
                except _Skip: skipped += 1; out(f'SKIPPED {name}: customer already has transactions')
                except (ValueError, ValidationError, ArithmeticError) as e:
                    errors += 1; m = getattr(e, 'detail', e); out(f'ERROR {name}: {m}')
            if o['dry_run'] or (errors and not o['skip_bad']): db.set_rollback(True)
        saved = not o['dry_run'] and (not errors or o['skip_bad'])
        out(f'\n{"IMPORTED" if saved else "NOTHING SAVED (would import)"}: {ok} customers, {tx} transactions | errors: {errors} | skipped: {skipped} | warnings: {nwarn}')
        if o['dry_run']: out('Dry run only: remove --dry-run to save.')
        elif errors and not o['skip_bad']: out('Fix the errors above and run again, or use --skip-bad to import only the clean files.')
