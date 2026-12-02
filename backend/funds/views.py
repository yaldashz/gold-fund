from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, Q, Sum, Value, Min
from django.db.models.deletion import ProtectedError
from django.db.models.functions import Concat, TruncMonth
from django.http import HttpResponse
from django.utils import timezone 
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from . import services
from .excel import build_report
from .models import AuditLog, Customer, Transaction, GoldPrice
from .permissions import AdminOnly, role
from .serializers import (AuditLogSerializer,
    CustomerDetailSerializer,
    CustomerSerializer,
    RegisterSerializer,
    TransactionInputSerializer,
    TransactionSerializer,
    GoldPriceSerializer,
    GoldPriceCreateSerializer,)
from pathlib import Path
from django.conf import settings
from openpyxl.drawing.image import Image as XLImage


class CustomerViewSet(viewsets.ModelViewSet):
    def get_queryset(self):
        qs = Customer.objects.order_by('-created_at')
        s = self.request.query_params.get('search')
        if s:
            qs = qs.annotate(full=Concat('first_name', Value(' '), 'last_name')).filter(
                Q(full__icontains=s) | Q(phone_number__icontains=s) | Q(city__icontains=s))
        return qs

    def get_serializer_class(self):
        return CustomerDetailSerializer if self.action == 'retrieve' else CustomerSerializer

    def create(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        dep = d.pop('first_deposit', None)
        c, _ = services.register_customer(request.user, d, dep)
        return Response(CustomerDetailSerializer(c).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, *a, **k):
        try:
            return super().destroy(request, *a, **k)
        except ProtectedError:
            raise ValidationError({'detail': 'مشتری دارای تراکنش است و قابل حذف نیست.'})

    @action(detail=True, methods=['get', 'post'])
    def transactions(self, request, pk=None):
        c = self.get_object()
        if request.method == 'POST':
            s = TransactionInputSerializer(data=request.data)
            s.is_valid(raise_exception=True)
            t = services.create_transaction(c.pk, request.user, s.validated_data)
            return Response(TransactionSerializer(t).data, status=status.HTTP_201_CREATED)

        return Response(TransactionSerializer(
            c.transactions.order_by('-transaction_date', '-id'), many=True
        ).data)

    @action(detail=True, methods=['get'])
    def export(self, request, pk=None):
        c = self.get_object()

        excel_file = build_report(
            c,
            c.transactions.order_by('transaction_date', 'id')
        )

        from io import BytesIO
        from openpyxl import load_workbook

        logo_path = Path(settings.BASE_DIR).parent / "frontend" / "public" / "logo.png"

        if logo_path.exists():
            workbook = load_workbook(BytesIO(excel_file))
            ws = workbook.active

            logo = XLImage(str(logo_path))
            logo.width = 75
            logo.height = 75
            ws.add_image(logo, "H3")

            output = BytesIO()
            workbook.save(output)
            excel_file = output.getvalue()

        resp = HttpResponse(
            excel_file,
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        resp['Content-Disposition'] = f'attachment; filename="{c.full_name}.xlsx"'
        return resp


class TransactionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                         mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = TransactionSerializer
    def get_queryset(self):
        qs, p = Transaction.objects.select_related('customer'), self.request.query_params
        if p.get('customer'): qs = qs.filter(customer_id=p['customer'])
        if p.get('type'): qs = qs.filter(transaction_type=p['type'])
        if p.get('date_from'): qs = qs.filter(transaction_date__gte=p['date_from'])
        if p.get('date_to'): qs = qs.filter(transaction_date__lte=p['date_to'])
        if p.get('search'):
            s = p['search']
            qs = qs.filter(Q(customer__first_name__icontains=s) | Q(customer__last_name__icontains=s) | Q(customer__phone_number__icontains=s))
        return qs.order_by('transaction_date', 'id') if p.get('ordering') == 'date' else qs.order_by('-transaction_date', '-id')
    def update(self, request, *a, **k):
        t = self.get_object()
        s = TransactionInputSerializer(data=request.data, partial=True); s.is_valid(raise_exception=True)
        return Response(TransactionSerializer(services.update_transaction(t.pk, request.user, s.validated_data)).data)
    def destroy(self, request, *a, **k):
        services.delete_transaction(self.get_object().pk, request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)

class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AdminOnly]
    serializer_class = AuditLogSerializer
    def get_queryset(self):
        qs = AuditLog.objects.select_related('user'); c = self.request.query_params.get('customer')
        return qs.filter(customer_id=c) if c else qs



class DashboardView(APIView):
    def get(self, request):
        by = {
            r['transaction_type']: r
            for r in Transaction.objects.values('transaction_type')
            .annotate(
                n=Count('id'),
                amount=Sum('amount'),
                weight=Sum('gold_weight')
            )
        }

        def g(transaction_type, key):
            return by.get(transaction_type, {}).get(key) or 0

        trend = (
            Transaction.objects
            .annotate(m=TruncMonth('transaction_date'))
            .values('m', 'transaction_type')
            .annotate(
                weight=Sum('gold_weight'),
                n=Count('id')
            )
            .order_by('m')
        )

        # تاریخ اولین واریزی هر مشتری
        first_deposits = (
            Transaction.objects
            .filter(transaction_type='deposit')
            .values('customer_id')
            .annotate(
                first_deposit_date=Min('transaction_date')
            )
        )

        # تعداد مشتریان بر اساس ماه اولین واریزی
        monthly_counts = {}

        for item in first_deposits:
            month = item['first_deposit_date'].replace(day=1)
            key = month.strftime('%Y-%m')
            monthly_counts[key] = monthly_counts.get(key, 0) + 1

        customer_registrations = [
            {
                'month': f'{month}-01',
                'count': count
            }
            for month, count in sorted(monthly_counts.items())
        ]

        return Response({
            'customers': Customer.objects.count(),

            'deposits': {
                'count': g('deposit', 'n'),
                'weight': g('deposit', 'weight'),
                'amount': g('deposit', 'amount')
            },

            'withdrawals': {
                'count': g('withdrawal', 'n'),
                'weight': g('withdrawal', 'weight'),
                'amount': g('withdrawal', 'amount')
            },

            'trades': {
                'count': g('trade', 'n'),
                'weight': g('trade', 'weight'),
                'amount': g('trade', 'amount')
            },

            'transfers': {
                'count': g('transfer', 'n'),
                'weight': g('transfer', 'weight'),
                'amount': g('transfer', 'amount')
            },

            'total_balance': (
                g('deposit', 'weight')
                - g('withdrawal', 'weight')
                - g('trade', 'weight')
                - g('transfer', 'weight')
            ),

            'trend': list(trend),
            'customer_registrations': customer_registrations,

            'recent_transactions': TransactionSerializer(
                Transaction.objects
                .select_related('customer')
                .order_by('-created_at')[:8],
                many=True
            ).data
        })


class MeView(APIView):
    def get(self, request):
        return Response({'username': request.user.username, 'role': role(request.user)})

class ChangePasswordView(APIView):
    def post(self, request):
        u, new = request.user, request.data.get('new_password', '')
        if not u.check_password(request.data.get('old_password', '')):
            return Response({'detail': 'رمز فعلی نادرست است.'}, status=400)
        try: validate_password(new, u)
        except DjangoValidationError as e: return Response({'detail': e.messages}, status=400)
        u.set_password(new); u.save()
        return Response({'detail': 'ok'})

# ---- user management (admin panel) ----
from django.contrib.auth import get_user_model
from .serializers import UserSerializer

class UserViewSet(viewsets.ModelViewSet):
    permission_classes = [AdminOnly]
    serializer_class = UserSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']  # deactivate instead of delete
    def get_queryset(self):
        qs = get_user_model().objects.order_by('username')
        return qs if self.request.user.is_superuser else qs.filter(is_superuser=False)

class CurrentGoldPriceView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        gold_price = GoldPrice.objects.order_by('-created_at', '-id').first()

        if not gold_price or not gold_price.is_valid:
            return Response({
                'active': False,
                'price': None
            })

        return Response({
            'active': True,
            'price': GoldPriceSerializer(gold_price).data,
        })


class GoldPriceCreateView(APIView):
    permission_classes = [AdminOnly]

    def post(self, request):
        serializer = GoldPriceCreateSerializer(
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        gold_price = serializer.save()

        return Response(
            GoldPriceSerializer(gold_price).data,
            status=status.HTTP_201_CREATED
        )


class GoldPriceHistoryView(APIView):
    permission_classes = [AdminOnly]

    def get(self, request):
        queryset = (
            GoldPrice.objects
            .select_related('created_by')
            .order_by('-created_at', '-id')[:20]
        )

        return Response(
            GoldPriceSerializer(queryset, many=True).data
        )
