import { Link } from "react-router-dom";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useGet } from "../api";
import { fa, gram, jd, TYPES } from "../format";
import { CountUp, cx, Err, Loading } from "../ui";
export default function Dashboard() {
  const { data: d, err, loading } = useGet("/dashboard/");
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [selectedRegistrationMonth, setSelectedRegistrationMonth] =
    useState("all");
  if (loading) return <Loading />;
  if (!d) return <Err m={err} />;
  const m: Record<string, any> = {};

  d.trend.forEach((r: any) => {
    const key = String(r.m).slice(0, 7);

    const date = new Date(r.m);

    const monthName = new Intl.DateTimeFormat("fa-IR", {
      month: "long",
      year: "numeric",
    }).format(date);

    m[key] = {
      ...(m[key] || { name: monthName }),
      [r.transaction_type]: Number(r.weight),
    };
  });

  const monthlyData = Object.entries(m).map(([month, value]) => ({
    month,
    ...value,
  }));

  monthlyData.sort((a, b) => b.month.localeCompare(a.month));

  const registrationData = (d.customer_registrations ?? []).map((r: any) => {
    const key = String(r.month).slice(0, 7);
    const [year, month] = key.split("-").map(Number);

    const monthName = new Intl.DateTimeFormat("fa-IR", {
      month: "long",
      year: "numeric",
    }).format(new Date(year, month - 1, 15));

    return {
      month: key,
      name: monthName,
      count: Number(r.count),
    };
  });

  const registrationChartData =
    selectedRegistrationMonth === "all"
      ? registrationData
      : registrationData.filter(
          (item: any) => item.month === selectedRegistrationMonth
        );

  const chartData =
    selectedMonth === "all"
      ? monthlyData
      : monthlyData.filter((item) => item.month === selectedMonth);
  const stats: [string, number, (n: number) => string, boolean?][] = [
    ["مشتریان", d.customers, fa],
    ["مجموع واریز", Number(d.deposits.weight), gram],
    ["مجموع برداشت", Number(d.withdrawals.weight), gram],
    ["معاملات طلا", Number(d.trades.weight), gram],
    ["انتقال", Number(d.transfers.weight), gram],
    ["موجودی کل طلا", Number(d.total_balance), gram, true],
  ];
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">داشبورد</h1>
        <p className="text-xs text-[#5B6B61] mt-0.5">
          نمای کلی موجودی و فعالیت‌های صندوق
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map(([title, value, format, highlight]) => (
          <div
            key={title}
            className={
              highlight
                ? "rounded-2xl p-4 bg-gradient-to-br from-[#0b3825] to-[#145238] text-white shadow-card-hover"
                : cx.card
            }
          >
            <div
              className={`text-xs ${
                highlight ? "text-[#CFE0D6]" : "text-[#5B6B61]"
              }`}
            >
              {title}
            </div>

            <div
              className={`font-bold mt-1.5 ${
                highlight ? "text-2xl tracking-tight" : "text-lg"
              }`}
            >
              <CountUp value={value} format={format} />
            </div>
          </div>
        ))}
      </div>

      <div
        className="grid lg:grid-cols-3 gap-3 rise"
        style={{ animationDelay: "400ms" }}
      >
        <div className={`${cx.card} lg:col-span-2 min-w-0`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-sm font-bold">روند ماهانه (گرم)</h2>

            <select
              className={`${cx.input} max-w-[200px]`}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              <option value="all">تمام ماه‌ها</option>

              {monthlyData.map((item) => (
                <option key={item.month} value={item.month}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          {chartData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-xs text-[#5B6B61]">
              در این ماه تراکنشی ثبت نشده است.
            </div>
          ) : (
            <div dir="ltr" style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECE5D3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />

                  <Bar
                    dataKey="deposit"
                    name="واریز"
                    fill="#0b3825"
                    radius={[6, 6, 0, 0]}
                  />

                  <Bar
                    dataKey="withdrawal"
                    name="برداشت"
                    fill="#69231e"
                    radius={[6, 6, 0, 0]}
                  />

                  <Bar
                    dataKey="trade"
                    name="معامله"
                    fill="#CDB98A"
                    radius={[6, 6, 0, 0]}
                  />

                  <Bar
                    dataKey="transfer"
                    name="انتقال"
                    fill="#c2c2c2"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className={`${cx.card} min-w-0`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-sm font-bold">ثبت‌نام مشتریان به تفکیک ماه</h2>

            <select
              className={`${cx.input} max-w-[200px]`}
              value={selectedRegistrationMonth}
              onChange={(e) => setSelectedRegistrationMonth(e.target.value)}
            >
              <option value="all">تمام ماه‌ها</option>

              {registrationData.map((item: any) => (
                <option key={item.month} value={item.month}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          {registrationChartData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-xs text-[#5B6B61]">
              در این ماه ثبت‌نامی انجام نشده است.
            </div>
          ) : (
            <div dir="ltr" className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={registrationChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECE5D3" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10 }}
                    width={35}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="تعداد مشتریان"
                    fill="#0b3825"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className={`${cx.card} rise`} style={{ animationDelay: "550ms" }}>
        <h2 className="text-sm font-bold mb-2">آخرین تراکنش‌ها</h2>
        <div className="max-h-[65vh] overflow-auto rounded-xl">
          <table className="w-full">
            <thead>
              <tr>
                {["#", "تاریخ", "مشتری", "نوع", "وزن", "موجودی جدید"].map(
                  (h) => (
                    <th key={h} className={cx.th}>
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {d.recent_transactions.length === 0 && (
                <tr>
                  <td className={cx.td} colSpan={6}>
                    تراکنشی وجود ندارد.
                  </td>
                </tr>
              )}
              {d.recent_transactions.map((t: any, i: number) => (
                <tr key={t.id} className={`row-${t.transaction_type}`}>
                  <td className={cx.td}>{fa(i + 1)}</td>
                  <td className={cx.td}>{jd(t.transaction_date)}</td>
                  <td className={cx.td}>{t.customer_name}</td>
                  <td className={cx.td}>{TYPES[t.transaction_type]}</td>
                  <td className={cx.td}>{gram(t.gold_weight)}</td>
                  <td className={cx.td}>{gram(t.new_balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
