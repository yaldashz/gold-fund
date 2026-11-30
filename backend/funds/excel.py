from io import BytesIO
import jdatetime
from django.conf import settings
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.workbook.protection import WorkbookProtection

LABELS = {'deposit': 'واریز', 'withdrawal': 'برداشت', 'trade': 'معامله طلا', 'transfer': 'انتقال'}
COLS = ['تاریخ', 'نوع', 'مبلغ واریز', 'مبلغ برداشت', 'مبلغ معامله / انتقال', 'قیمت هر گرم', 'وزن طلا (گرم)',
        'موجودی قبلی', 'موجودی جدید', 'توضیحات']
FMT = {3: '#,##0', 4: '#,##0', 5: '#,##0', 6: '#,##0', 7: '0.00', 8: '0.00', 9: '0.00'}

def build_report(c, txs):
    wb = Workbook(); ws = wb.active; ws.title = 'گزارش'; ws.sheet_view.rightToLeft = True
    bold = Font(bold=True)
    ws.merge_cells('A1:J1'); ws['A1'] = 'گزارش تراکنش‌های صندوق طلا'; ws['A1'].font = Font(bold=True, size=14)
    for i, (k, v) in enumerate((('نام و نام خانوادگی', c.full_name), ('شهر', c.city), ('شماره موبایل', c.phone_number)), 3):
        ws.cell(i, 1, k).font = bold; ws.cell(i, 2, v)
    for j, h in enumerate(COLS, 1):
        x = ws.cell(7, j, h); x.font = Font(bold=True, color='FFFFFF'); x.fill = PatternFill('solid', fgColor='0B3825')
        x.alignment = Alignment(horizontal='center', wrap_text=True)
    r, last = 7, None
    for t in txs:
        r += 1; last = t
        col = {'deposit': 3, 'withdrawal': 4, 'trade': 5, 'transfer': 5}[t.transaction_type]
        row = {1: jdatetime.date.fromgregorian(date=t.transaction_date).strftime('%Y/%m/%d'), 2: LABELS[t.transaction_type],
               col: t.amount, 6: t.gold_price, 7: t.gold_weight, 8: t.previous_balance, 9: t.new_balance, 10: t.description}
        for j, v in row.items(): ws.cell(r, j, v)
    tot = r + 2
    ws.cell(tot, 1, 'جمع کل').font = bold
    for j, L in ((3, 'C'), (4, 'D'), (5, 'E')): ws.cell(tot, j, f'=SUM({L}8:{L}{max(r, 8)})')
    ws.cell(tot + 1, 1, 'موجودی نهایی طلا (گرم)').font = bold
    ws.cell(tot + 1, 9, last.new_balance if last else 0)
    for rr in range(8, tot + 2):
        for j, f in FMT.items(): ws.cell(rr, j).number_format = f
    for j in range(1, 11): ws.column_dimensions[chr(64 + j)].width = 40 if j == 10 else 18
    ws.freeze_panes = 'A8'
    ws.protection.sheet = True  # all cells locked: guards against accidental edits only
    if settings.EXCEL_PROTECT_PASSWORD: ws.protection.set_password(settings.EXCEL_PROTECT_PASSWORD)
    wb.security = WorkbookProtection(lockStructure=True)
    buf = BytesIO(); wb.save(buf)
    return buf.getvalue()
