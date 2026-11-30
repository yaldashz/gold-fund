from datetime import date
from decimal import Decimal
from django.test import TestCase
from rest_framework.exceptions import ValidationError
from . import services
from .models import Customer, Transaction

def tx(c, typ, d=1, **kw):
    return services.create_transaction(c.pk, None, {'transaction_type': typ, 'transaction_date': date(2026, 1, d), 'gold_price': 2_000_000, **kw})

class BalanceTests(TestCase):
    def test_transfer_without_rate(self):
        c = Customer.objects.create(first_name='a', last_name='b', city='c', phone_number='09121234569')
        tx(c, 'deposit', amount=4_000_000)
        t = services.create_transaction(c.pk, None, {'transaction_type': 'transfer', 'transaction_date': date(2026, 1, 2), 'gold_weight': Decimal('0.5')})
        self.assertEqual((t.amount, t.gold_price, t.new_balance), (0, 0, Decimal('1.5')))
        with self.assertRaises(ValidationError):
            services.create_transaction(c.pk, None, {'transaction_type': 'transfer', 'transaction_date': date(2026, 1, 3), 'gold_weight': Decimal('5')})

    def test_rounding(self):
        c = Customer.objects.create(first_name='a', last_name='b', city='c', phone_number='09121234568')
        self.assertEqual(tx(c, 'deposit', amount=10_000_000, gold_price=3_000_000).gold_weight, Decimal('3.33'))  # 3.3333 -> 3.33
        t = tx(c, 'deposit', d=2, amount=250_000)  # 0.125 -> 0.13 (half-up)
        self.assertEqual((t.gold_weight, t.new_balance), (Decimal('0.13'), Decimal('3.46')))
        self.assertEqual(tx(c, 'trade', d=3, gold_weight=Decimal('0.456')).gold_weight, Decimal('0.46'))


    def test_flow(self):
        c = Customer.objects.create(first_name='a', last_name='b', city='c', phone_number='09121234567')
        d = tx(c, 'deposit', amount=4_000_000)
        w = tx(c, 'withdrawal', d=2, amount=1_000_000)
        t = tx(c, 'trade', d=3, gold_weight=Decimal(1))
        self.assertEqual((d.new_balance, w.new_balance, t.new_balance, t.amount), (2, Decimal('1.5'), Decimal('0.5'), 2_000_000))
        with self.assertRaises(ValidationError): tx(c, 'withdrawal', d=4, amount=10_000_000)
        services.update_transaction(d.pk, None, {'amount': 8_000_000})
        self.assertEqual(list(Transaction.objects.values_list('new_balance', flat=True)), [4, Decimal('3.5'), Decimal('2.5')])
        with self.assertRaises(ValidationError): services.update_transaction(d.pk, None, {'amount': 1_000_000})
        services.delete_transaction(w.pk, None)
        self.assertEqual(Transaction.objects.get(pk=t.pk).new_balance, 3)
        self.assertEqual(c.transactions.count(), 2)
