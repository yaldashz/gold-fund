import { useState } from "react";
import { Link } from "react-router-dom";
import { Tx, useGet } from "../api";
import { fa, gram, jd, money, TYPES } from "../format";
import {
  cx,
  DateField,
  Err,
  Loading,
  Pager,
  TypeLegend,
  usePaging,
} from "../ui";
export default function Transactions() {
  const [f, setF] = useState({
    search: "",
    type: "",
    date_from: "",
    date_to: "",
    ordering: "",
  });
  const { page, setPage, size, setSize } = usePaging();
  const up = (k: string, v: string) => {
    setF({ ...f, [k]: v });
    setPage(1);
  };
  const { data, err, loading } = useGet("/transactions/", {
    ...f,
    page,
    page_size: size,
  });
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold tracking-tight">تراکنش‌ها</h1>
      <div className={`${cx.card} grid md:grid-cols-5 gap-2.5`}>
        <input
          className={cx.input}
          placeholder="نام یا موبایل مشتری"
          aria-label="جستجو"
          value={f.search}
          onChange={(e) => up("search", e.target.value)}
        />
        <select
          className={cx.input}
          aria-label="نوع"
          value={f.type}
          onChange={(e) => up("type", e.target.value)}
        >
          <option value="">همه انواع</option>
          {Object.entries(TYPES).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <DateField
          value={f.date_from}
          onChange={(v) => up("date_from", v)}
          placeholder="از تاریخ"
        />

        <DateField
          value={f.date_to}
          onChange={(v) => up("date_to", v)}
          placeholder="تا تاریخ"
        />
        <select
          className={cx.input}
          aria-label="مرتب‌سازی"
          value={f.ordering}
          onChange={(e) => up("ordering", e.target.value)}
        >
          <option value="">جدیدترین</option>
          <option value="date">قدیمی‌ترین</option>
        </select>
      </div>
      <Err m={err} />
      <div className={cx.card}>
        <div className="max-h-[65vh] overflow-auto rounded-xl">
          {loading ? (
            <Loading />
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  {[
                    "#",
                    "تاریخ",
                    "مشتری",
                    "نوع",
                    "مبلغ (تومان)",
                    "وزن",
                    "موجودی جدید",
                  ].map((h) => (
                    <th key={h} className={cx.th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data?.results.length === 0 && (
                  <tr>
                    <td className={cx.td} colSpan={7}>
                      تراکنشی یافت نشد.
                    </td>
                  </tr>
                )}
                {data?.results.map((t: Tx, i: number) => (
                  <tr key={t.id} className={`row-${t.transaction_type}`}>
                    <td className={cx.td}>
                      {money(String((page - 1) * size + i + 1) + "0")}
                    </td>
                    <td className={cx.td}>{jd(t.transaction_date)}</td>
                    <td className={cx.td}>
                      <Link
                        className="text-[#0b3825] hover:underline"
                        to={`/customers/${t.customer}`}
                      >
                        {t.customer_name}
                      </Link>
                    </td>
                    <td className={cx.td}>{TYPES[t.transaction_type]}</td>
                    <td className={cx.td}>
                      {t.amount ? money(t.amount) : "—"}
                    </td>
                    <td className={cx.td}>{gram(t.gold_weight)}</td>
                    <td className={cx.td}>{gram(t.new_balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data && (
          <Pager
            count={data.count}
            page={page}
            setPage={setPage}
            size={size}
            setSize={setSize}
          />
        )}
      </div>
    </div>
  );
}
