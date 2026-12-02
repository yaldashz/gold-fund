"""All financial logic lives here. Backend is the single source of truth."""
from decimal import ROUND_HALF_UP, Decimal
from django.db import transaction as db
from rest_framework.exceptions import ValidationError
from .models import AuditLog, Customer, Transaction

Q2 = Decimal('0.01')  # gold weight is calculated to 2 decimals, rounded half-up
SIGN = {'deposit': 1, 'withdrawal': -1, 'trade': -1, 'transfer': -1}

def snapshot(t):
    return {'id': t.pk, 'type': t.transaction_type, 'date': str(t.transaction_date), 'amount': t.amount,
            'gold_price': t.gold_price, 'gold_weight': str(t.gold_weight),
            'previous_balance': str(t.previous_balance), 'new_balance': str(t.new_balance),
            'description': t.description}

def log(user, customer, tx_id, action, prev, new):
    AuditLog.objects.create(user=user, customer=customer, transaction_id=tx_id, action=action,
                            previous_data=prev, new_data=new)


def derive(t, provided_fields=None):
    price = Decimal(t.gold_price or 0)
    amount = int(t.amount or 0)
    weight = Decimal(t.gold_weight or 0)

    provided = set(provided_fields or [])

    if t.transaction_type == Transaction.WITHDRAWAL:
        # هر سه فیلد وارد شده‌اند: سازگاری آن‌ها را بررسی کن
        if {'amount', 'gold_weight', 'gold_price'}.issubset(provided):
            expected = int(
                (weight * price).quantize(Decimal('1'), ROUND_HALF_UP)
            )
            if abs(amount - expected) > 1:
                raise ValidationError({
                    'detail': 'مبلغ، وزن و نرخ واردشده با یکدیگر مطابقت ندارند.'
                })

        # مبلغ + وزن => نرخ
        elif {'amount', 'gold_weight'}.issubset(provided):
            if weight <= 0:
                raise ValidationError({'gold_weight': 'وزن باید بیشتر از صفر باشد.'})
            t.gold_price = int(
                (Decimal(amount) / weight).quantize(
                    Decimal('1'), ROUND_HALF_UP
                )
            )

        # مبلغ + نرخ => وزن
        elif {'amount', 'gold_price'}.issubset(provided):
            if price <= 0:
                raise ValidationError({'gold_price': 'نرخ باید بیشتر از صفر باشد.'})
            t.gold_weight = (
                Decimal(amount) / price
            ).quantize(Q2, ROUND_HALF_UP)

        # وزن + نرخ => مبلغ
        elif {'gold_weight', 'gold_price'}.issubset(provided):
            if price <= 0:
                raise ValidationError({'gold_price': 'نرخ باید بیشتر از صفر باشد.'})
            t.amount = int(
                (weight * price).quantize(Decimal('1'), ROUND_HALF_UP)
            )

        # ویرایش فقط مبلغ
        elif 'amount' in provided:
            if price <= 0:
                raise ValidationError({'gold_price': 'نرخ قبلی معتبر نیست.'})
            t.gold_weight = (
                Decimal(amount) / price
            ).quantize(Q2, ROUND_HALF_UP)

        # ویرایش فقط وزن یا نرخ
        elif 'gold_weight' in provided or 'gold_price' in provided:
            if price <= 0 or weight <= 0:
                raise ValidationError({
                    'detail': 'برای محاسبه مبلغ، وزن و نرخ معتبر لازم است.'
                })
            t.amount = int(
                (weight * price).quantize(Decimal('1'), ROUND_HALF_UP)
            )

        # حالت اطلاعات قبلی
        else:
            if amount > 0 and weight > 0:
                t.gold_price = int(
                    (Decimal(amount) / weight).quantize(
                        Decimal('1'), ROUND_HALF_UP
                    )
                )
            elif amount > 0 and price > 0:
                t.gold_weight = (
                    Decimal(amount) / price
                ).quantize(Q2, ROUND_HALF_UP)
            elif weight > 0 and price > 0:
                t.amount = int(
                    (weight * price).quantize(Decimal('1'), ROUND_HALF_UP)
                )

    elif t.transaction_type in (Transaction.TRADE, Transaction.TRANSFER):
        t.gold_weight = weight.quantize(Q2, ROUND_HALF_UP)
        t.amount = (
            int((t.gold_weight * price).quantize(Decimal('1'), ROUND_HALF_UP))
            if price else 0
        )

    else:
        if price <= 0:
            raise ValidationError({'gold_price': 'قیمت طلا الزامی است.'})
        t.gold_weight = (
            Decimal(amount) / price
        ).quantize(Q2, ROUND_HALF_UP)

    if t.gold_weight <= 0:
        raise ValidationError({
            'gold_weight': 'وزن طلا باید بیشتر از صفر باشد.'
        })


def recalculate(customer):
    """Replay the full history chronologically; reject any state with a negative balance."""
    bal, changed = Decimal(0), []
    for t in customer.transactions.order_by('transaction_date', 'id'):
        new = bal + SIGN[t.transaction_type] * t.gold_weight
        if new < 0:
            raise ValidationError({'detail': f'موجودی طلا در تاریخ {t.transaction_date} کافی نیست.'})
        if (t.previous_balance, t.new_balance) != (bal, new):
            t.previous_balance, t.new_balance = bal, new
            changed.append(t)
        bal = new
    Transaction.objects.bulk_update(changed, ['previous_balance', 'new_balance'])
    return bal

@db.atomic
def create_transaction(customer_id, user, data):
    c = Customer.objects.select_for_update().get(pk=customer_id)
    t = Transaction(customer=c, created_by=user, transaction_type=data['transaction_type'],
                    transaction_date=data['transaction_date'], gold_price=data.get('gold_price', 0),
                    amount=data.get('amount', 0), gold_weight=data.get('gold_weight', 0),
                    description=data.get('description', ''))
    derive(t, data.keys())
    t.save()
    recalculate(c)
    t.refresh_from_db()
    log(user, c, t.pk, 'transaction_created', None, snapshot(t))
    return t

@db.atomic
def update_transaction(tx_id, user, data):
    c = Customer.objects.select_for_update().get(pk=Transaction.objects.get(pk=tx_id).customer_id)
    t = Transaction.objects.get(pk=tx_id)
    prev = snapshot(t)
    for k, v in data.items():
        if k != 'transaction_type':
            setattr(t, k, v)
    derive(t, data.keys())
    t.save()
    recalculate(c)
    t.refresh_from_db()
    log(user, c, t.pk, 'transaction_updated', prev, snapshot(t))
    return t

@db.atomic
def delete_transaction(tx_id, user):
    c = Customer.objects.select_for_update().get(pk=Transaction.objects.get(pk=tx_id).customer_id)
    t = Transaction.objects.get(pk=tx_id)
    prev = snapshot(t)
    t.delete()
    recalculate(c)
    log(user, c, tx_id, 'transaction_deleted', prev, None)

@db.atomic
def register_customer(user, cdata, deposit=None):
    c = Customer.objects.create(**cdata)
    log(user, c, None, 'customer_created', None, dict(cdata))
    t = create_transaction(c.pk, user, {**deposit, 'transaction_type': 'deposit'}) if deposit else None
    return c, t
