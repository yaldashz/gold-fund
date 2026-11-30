from django.contrib import admin
from .models import AuditLog, Customer, Transaction

@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'city', 'phone_number', 'created_at')
    search_fields = ('first_name', 'last_name', 'phone_number', 'city')
    list_filter = ('city',)

class ReadOnly(admin.ModelAdmin):
    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False

@admin.register(Transaction)  # read-only: edits must go through the API so balances are recalculated
class TransactionAdmin(ReadOnly):
    list_display = ('id', 'customer', 'transaction_type', 'transaction_date', 'amount', 'gold_weight', 'new_balance')
    list_filter = ('transaction_type', 'transaction_date')
    search_fields = ('customer__first_name', 'customer__last_name', 'customer__phone_number')
    date_hierarchy = 'transaction_date'

@admin.register(AuditLog)
class AuditLogAdmin(ReadOnly):
    list_display = ('created_at', 'user', 'action', 'customer', 'transaction_id')
    list_filter = ('action',)
