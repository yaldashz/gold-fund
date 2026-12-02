from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views
router = DefaultRouter()
router.register('customers', views.CustomerViewSet, basename='customer')
router.register('transactions', views.TransactionViewSet, basename='transaction')
router.register('audit-logs', views.AuditLogViewSet, basename='auditlog')
router.register('users', views.UserViewSet, basename='user')
urlpatterns = [
    path('auth/login/', TokenObtainPairView.as_view()),
    path('auth/refresh/', TokenRefreshView.as_view()),
    path('auth/me/', views.MeView.as_view()),
    path('auth/change-password/', views.ChangePasswordView.as_view()),
    path('dashboard/', views.DashboardView.as_view()),

    path('gold-prices/current/', views.CurrentGoldPriceView.as_view()),
    path('gold-prices/', views.GoldPriceCreateView.as_view()),
    path('gold-prices/history/', views.GoldPriceHistoryView.as_view()),

    *router.urls,
]
    
