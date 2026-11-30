from rest_framework.permissions import SAFE_METHODS, BasePermission

def role(user):
    if user.is_superuser: return 'super'
    names = set(user.groups.values_list('name', flat=True))
    if 'Administrator' in names: return 'admin'
    if 'Data Entry Operator' in names: return 'operator'
    return 'readonly'

class RolePermission(BasePermission):
    """readonly: GET only. operator: GET + POST (create). admin/super: everything (edit/delete)."""
    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated and u.is_active): return False
        if request.method in SAFE_METHODS: return True
        r = role(u)
        return r in ('super', 'admin') or (r == 'operator' and request.method == 'POST')

class AdminOnly(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.is_active and role(u) in ('super', 'admin'))
