import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useGet } from '../api'
import { fa, gram, jd, TYPES } from '../format'
import { CountUp, cx, Err, Loading } from '../ui'
export default function Dashboard() {
  const { data: d, err, loading } = useGet('/dashboard/')
  if (loading) return <Loading />
  if (!d) return <Err m={err} />
  const m: Record<string, any> = {}
  d.trend.forEach((r: any) => { m[r.m] = { ...(m[r.m] || { name: jd(r.m) }), [r.transaction_type]: Number(r.weight) } })
  const stats: [string, number, (n: number) => string, boolean?][] = [['مشتریان', d.customers, fa], ['مجموع واریز', Number(d.deposits.weight), gram],
    ['مجموع برداشت', Number(d.withdrawals.weight), gram], ['معاملات طلا', Number(d.trades.weight), gram], ['انتقال', Number(d.transfers.weight), gram], ['موجودی کل طلا', Number(d.total_balance), gram, true]]
  return <div className="flex flex-col gap-5"><h1 className="text-2xl font-bold">داشبورد</h1>
    <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">{stats.map(([l, v, fmt, dark], i) =>
      <div key={l} className={`${cx.card} lift rise ${dark ? 'col-span-2 lg:col-span-1 bg-gradient-to-br from-[#0b3825] to-[#145238] text-[#F7F1E3] border-[#0b3825]' : ''}`} style={{ animationDelay: `${i * 80}ms` }}>
        <div className={`text-sm ${dark ? 'text-[#CFE0D6]' : 'text-[#5B6B61]'}`}>{l}</div><div className={`font-bold mt-2 ${dark ? 'text-2xl text-white' : 'text-xl'}`}><CountUp value={v} format={fmt} /></div></div>)}</div>
    <div className="grid lg:grid-cols-3 gap-4 rise" style={{ animationDelay: '400ms' }}>
      <div className={`${cx.card} lg:col-span-2`}><h2 className="font-bold mb-3">روند ماهانه (گرم)</h2>
        <div dir="ltr" style={{ height: 260 }}><ResponsiveContainer><BarChart data={Object.values(m)}><CartesianGrid strokeDasharray="3 3" stroke="#ECE5D3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Legend />
          <Bar dataKey="deposit" name="واریز" fill="#0b3825" radius={[6, 6, 0, 0]} /><Bar dataKey="withdrawal" name="برداشت" fill="#8DB39D" radius={[6, 6, 0, 0]} /><Bar dataKey="trade" name="معامله" fill="#CDB98A" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
      <div className={cx.card}><h2 className="font-bold mb-3">مشتریان تازه</h2>{d.recent_customers.length === 0 && <p className="text-sm">هنوز مشتری‌ای ثبت نشده است.</p>}
        {d.recent_customers.map((c: any) => <Link key={c.id} to={`/customers/${c.id}`} className="flex justify-between py-2 px-2 -mx-2 rounded-lg text-sm transition hover:bg-[#F7F1E3]"><span>{c.full_name}</span><span className="text-[#5B6B61]">{c.city}</span></Link>)}</div></div>
    <div className={`${cx.card} rise`} style={{ animationDelay: '550ms' }}><h2 className="font-bold mb-3">آخرین تراکنش‌ها</h2><div className="overflow-x-auto"><table className="w-full"><thead><tr>{['#', 'تاریخ', 'مشتری', 'نوع', 'وزن', 'موجودی جدید'].map(h => <th key={h} className={cx.th}>{h}</th>)}</tr></thead>
      <tbody>{d.recent_transactions.length === 0 && <tr><td className={cx.td} colSpan={6}>تراکنشی وجود ندارد.</td></tr>}
        {d.recent_transactions.map((t: any, i: number) => <tr key={t.id} className={`row-${t.transaction_type}`}><td className={cx.td}>{fa(i + 1)}</td><td className={cx.td}>{jd(t.transaction_date)}</td><td className={cx.td}>{t.customer_name}</td><td className={cx.td}>{TYPES[t.transaction_type]}</td><td className={cx.td}>{gram(t.gold_weight)}</td><td className={cx.td}>{gram(t.new_balance)}</td></tr>)}</tbody></table></div></div></div>
}
