from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models
from datetime import timedelta
from django.utils import timezone

class Customer(models.Model):
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    phone_number = models.CharField(max_length=11, unique=True,
        validators=[RegexValidator(r'^09\d{9}$', 'شماره موبایل باید مانند 09121234567 باشد.')])
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    class Meta:
        indexes = [models.Index(fields=['last_name', 'first_name']), models.Index(fields=['city'])]
    @property
    def full_name(self):
        return f'{self.first_name} {self.last_name}'
    def __str__(self):
        return self.full_name

class Transaction(models.Model):
    DEPOSIT, WITHDRAWAL, TRADE, TRANSFER = 'deposit', 'withdrawal', 'trade', 'transfer'
    TYPES = [(DEPOSIT, 'واریز'), (WITHDRAWAL, 'برداشت'), (TRADE, 'معامله طلا'), (TRANSFER, 'انتقال')]
    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name='transactions')
    transaction_type = models.CharField(max_length=12, choices=TYPES)
    transaction_date = models.DateField()
    amount = models.BigIntegerField(default=0, validators=[MinValueValidator(0)])  # Rial (0 = none)
    gold_price = models.BigIntegerField(default=0, validators=[MinValueValidator(0)])  # Rial per gram (0 = not given; transfers only)
    gold_weight = models.DecimalField(max_digits=18, decimal_places=8)
    previous_balance = models.DecimalField(max_digits=18, decimal_places=8, default=0)
    new_balance = models.DecimalField(max_digits=18, decimal_places=8, default=0)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    class Meta:
        ordering = ['transaction_date', 'id']
        indexes = [models.Index(fields=['customer', 'transaction_date', 'id']), models.Index(fields=['transaction_type'])]
        constraints = [models.CheckConstraint(condition=models.Q(gold_weight__gt=0), name='tx_weight_positive')]

class AuditLog(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name='+')
    customer = models.ForeignKey(Customer, null=True, on_delete=models.SET_NULL, related_name='+')
    transaction_id = models.BigIntegerField(null=True, db_index=True)
    action = models.CharField(max_length=30)
    previous_data = models.JSONField(null=True)
    new_data = models.JSONField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering = ['-created_at', '-id']

class GoldPrice(models.Model):
    VALIDITY_CHOICES = [
        (1, '۱ ساعت'),
        (2, '۲ ساعت'),
        (4, '۴ ساعت'),
        (6, '۶ ساعت'),
        (12, '۱۲ ساعت'),
        (24, '۲۴ ساعت'),
    ]

    # نرخ هر گرم طلا به ریال
    price = models.BigIntegerField(
        validators=[MinValueValidator(1)]
    )

    valid_hours = models.PositiveSmallIntegerField(
        choices=VALIDITY_CHOICES
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name='gold_prices'
    )

    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ['-created_at', '-id']

    def save(self, *args, **kwargs):
        if not self.pk and not self.expires_at:
            self.expires_at = timezone.now() + timedelta(
                hours=self.valid_hours
            )
        super().save(*args, **kwargs)

    @property
    def is_valid(self):
        return self.expires_at > timezone.now()

    def __str__(self):
        return f'{self.price} Rial - {self.created_at}'
