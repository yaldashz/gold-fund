from decimal import Decimal
from django.db.models import Sum
from rest_framework import serializers
from .models import AuditLog, Customer, Transaction, GoldPrice


class TransactionInputSerializer(serializers.Serializer):
    transaction_type = serializers.ChoiceField(choices=Transaction.TYPES)
    transaction_date = serializers.DateField()
    gold_price = serializers.IntegerField(min_value=0, required=False)
    amount = serializers.IntegerField(min_value=1, required=False)
    gold_weight = serializers.DecimalField(
        max_digits=18,
        decimal_places=8,
        min_value=Decimal('0.00000001'),
        required=False
    )
    description = serializers.CharField(required=False, allow_blank=True)

    def validate(self, d):
        if not self.partial:
            t = d['transaction_type']

            if t == 'withdrawal':
                supplied = [
                    k for k in ('amount', 'gold_weight', 'gold_price')
                    if d.get(k) is not None and d.get(k) > 0
                ]
                if len(supplied) < 2:
                    raise serializers.ValidationError({
                        'detail': 'برای برداشت، حداقل دو مورد از مبلغ، وزن و نرخ طلا را وارد کنید.'
                    })

            elif t in ('trade', 'transfer'):
                if not d.get('gold_weight'):
                    raise serializers.ValidationError({
                        'gold_weight': 'وزن طلا الزامی است.'
                    })

            else:
                for k in ('amount', 'gold_price'):
                    if not d.get(k):
                        raise serializers.ValidationError({
                            k: 'این فیلد الزامی است.'
                        })

        return d


class DepositInputSerializer(TransactionInputSerializer):
    transaction_type = serializers.ChoiceField(choices=[('deposit', 'واریز')], default='deposit')

class TransactionSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source='customer.full_name', read_only=True)
    class Meta:
        model = Transaction
        fields = ['id', 'customer', 'customer_name', 'transaction_type', 'transaction_date', 'amount', 'gold_price',
                  'gold_weight', 'previous_balance', 'new_balance', 'description', 'created_at', 'updated_at']

class CustomerSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    balance = serializers.SerializerMethodField()
    class Meta:
        model = Customer
        fields = ['id', 'first_name', 'last_name', 'full_name', 'city', 'phone_number', 'balance', 'created_at']
    def get_balance(self, obj):
        t = obj.transactions.order_by('-transaction_date', '-id').first()
        return str(t.new_balance) if t else '0'

class CustomerDetailSerializer(CustomerSerializer):
    totals = serializers.SerializerMethodField()
    class Meta(CustomerSerializer.Meta):
        fields = CustomerSerializer.Meta.fields + ['totals']
    def get_totals(self, obj):
        rows = {r['transaction_type']: r for r in obj.transactions.values('transaction_type').annotate(w=Sum('gold_weight'), a=Sum('amount'))}
        return {k: {'weight': str(rows.get(k, {}).get('w') or 0), 'amount': rows.get(k, {}).get('a') or 0}
                for k in ('deposit', 'withdrawal', 'trade', 'transfer')}

class RegisterSerializer(serializers.ModelSerializer):
    first_deposit = DepositInputSerializer(required=False)
    class Meta:
        model = Customer
        fields = ['first_name', 'last_name', 'city', 'phone_number', 'first_deposit']

class AuditLogSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True, default=None)
    class Meta:
        model = AuditLog
        fields = ['id', 'username', 'customer', 'transaction_id', 'action', 'previous_data', 'new_data', 'created_at']

# ---- user management (admin panel) ----
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from .permissions import role as user_role

ROLE_GROUPS = {'admin': 'Administrator', 'operator': 'Data Entry Operator', 'readonly': 'Read-only User'}

class UserSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=list(ROLE_GROUPS), write_only=True, required=False)
    password = serializers.CharField(write_only=True, required=False)
    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'first_name', 'last_name', 'is_active', 'role', 'password']
    def to_representation(self, u):
        d = super().to_representation(u); d['role'] = user_role(u); return d
    def _save(self, u, v):
        pw, r = v.pop('password', None), v.pop('role', None)
        req = self.context['request'].user
        if u.pk == req.pk and v.get('is_active') is False:
            raise serializers.ValidationError({'detail': 'نمی‌توانید حساب خودتان را غیرفعال کنید.'})
        for k, x in v.items(): setattr(u, k, x)
        if pw:
            try: validate_password(pw, u)
            except DjangoValidationError as e: raise serializers.ValidationError({'password': e.messages})
            u.set_password(pw)
        u.save()
        if r: u.groups.set(Group.objects.filter(name=ROLE_GROUPS[r]))
        return u
    def create(self, v):
        if not v.get('password'): raise serializers.ValidationError({'password': 'این فیلد الزامی است.'})
        v.setdefault('role', 'readonly')
        return self._save(get_user_model()(), dict(v))
    def update(self, u, v): return self._save(u, dict(v))

class GoldPriceSerializer(serializers.ModelSerializer):
    price_toman = serializers.SerializerMethodField()
    created_by_username = serializers.CharField(
        source='created_by.username',
        read_only=True,
        default=None
    )

    class Meta:
        model = GoldPrice
        fields = [
            'id',
            'price_toman',
            'valid_hours',
            'created_at',
            'expires_at',
            'created_by_username',
        ]

    def get_price_toman(self, obj):
        return obj.price // 10


class GoldPriceCreateSerializer(serializers.Serializer):
    price_toman = serializers.IntegerField(min_value=1)
    valid_hours = serializers.ChoiceField(
        choices=GoldPrice.VALIDITY_CHOICES
    )

    def create(self, validated_data):
        price_toman = validated_data.pop('price_toman')

        return GoldPrice.objects.create(
            price=price_toman * 10,
            created_by=self.context['request'].user,
            **validated_data
        )
