from django.apps import AppConfig
def create_roles(sender, **kwargs):
    from django.contrib.auth.models import Group
    for name in ('Administrator', 'Data Entry Operator', 'Read-only User'):
        Group.objects.get_or_create(name=name)
class FundsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'funds'
    def ready(self):
        from django.db.models.signals import post_migrate
        post_migrate.connect(create_roles, sender=self)
