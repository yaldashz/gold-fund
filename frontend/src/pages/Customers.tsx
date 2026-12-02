import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Download, Plus } from "lucide-react";
import { api, Cust, download, errText, useGet } from "../api";
import { canCreate, useAuth } from "../auth";
import { fa, fromUnits, gram, latin, units, weightUnits } from "../format";
import { cx, DateField, Err, Loading, NumInput, Pager, usePaging } from "../ui";

export function CustomerList() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [s, setS] = useState("");
  const { page, setPage, size, setSize } = usePaging();
  useEffect(() => {
    const t = setTimeout(() => {
      setS(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const { data, err, loading } = useGet("/customers/", {
    search: s,
    page,
    page_size: size,
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3 items-center">
        <h1 className="text-xl font-bold flex-1 tracking-tight">مشتریان</h1>
        <input
          className={`${cx.input} md:w-72`}
          placeholder="جستجو: نام، موبایل یا شهر"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="جستجو"
        />
        {canCreate(user) && (
          <Link to="/customers/new" className={cx.btn}>
            <Plus size={18} />
            مشتری جدید
          </Link>
        )}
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
                  {["#", "نام", "شهر", "موبایل", "موجودی طلا"].map((h) => (
                    <th key={h} className={cx.th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data?.results.length === 0 && (
                  <tr>
                    <td colSpan={5} className={cx.td}>
                      مشتری‌ای یافت نشد.
                    </td>
                  </tr>
                )}
                {data?.results.map((c: Cust, i: number) => (
                  <tr key={c.id}>
                    <td className={cx.td}>{fa((page - 1) * size + i + 1)}</td>
                    <td className={cx.td}>
                      <Link
                        className="font-semibold text-[#0b3825] hover:underline"
                        to={`/customers/${c.id}`}
                      >
                        {c.full_name}
                      </Link>
                    </td>
                    <td className={cx.td}>{c.city}</td>
                    <td className={cx.td}>{c.phone_number}</td>
                    <td className={`${cx.td} font-bold text-[#0b3825]`}>
                      {gram(c.balance)}
                    </td>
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

const schema = z.object({
  first_name: z.string().trim().min(1, "الزامی است"),
  last_name: z.string().trim().min(1, "الزامی است"),
  city: z.string().trim().min(1, "الزامی است"),
  phone_number: z
    .string()
    .transform(latin)
    .pipe(
      z
        .string()
        .regex(/^09\d{9}$/, "شماره موبایل نامعتبر است (مثال: 09121234567)")
    ),
  withDeposit: z.boolean(),
  amount: z.string().optional(),
  price: z.string().optional(),
});
export function NewCustomer() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [date, setDate] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState<Cust | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: zodResolver(schema),
    defaultValues: { withDeposit: true },
  });
  const [wd, amount, price] = watch(["withDeposit", "amount", "price"]);
  const w = wd ? weightUnits(amount || "", price || "") : null;
  if (!canCreate(user)) return <Err m="دسترسی کافی ندارید." />;
  const submit = async (v: any) => {
    setErr("");
    const body: any = {
      first_name: v.first_name,
      last_name: v.last_name,
      city: v.city,
      phone_number: v.phone_number,
    };
    if (v.withDeposit) {
      if (!date || w == null)
        return setErr(
          "تاریخ، مبلغ و قیمت طلا را به‌درستی وارد کنید یا گزینه واریز اول را بردارید."
        );
      body.first_deposit = {
        transaction_date: date,
        amount: latin(v.amount),
        gold_price: latin(v.price),
      };
    }
    try {
      setDone((await api.post("/customers/", body)).data);
    } catch (e) {
      setErr(errText(e));
    }
  };
  if (done)
    return (
      <div className={`${cx.card} max-w-lg flex flex-col gap-3`}>
        <h1 className="text-lg font-bold">مشتری ثبت شد ✓</h1>
        <p>
          {done.full_name} — موجودی: {gram(done.balance)}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            className={cx.btn}
            onClick={() =>
              download(
                `/customers/${done.id}/export/`,
                `customer-${done.id}.xlsx`
              )
            }
          >
            <Download size={18} />
            دانلود گزارش اکسل
          </button>
          <button
            className={cx.btn2}
            onClick={() => nav(`/customers/${done.id}`)}
          >
            مشاهده مشتری
          </button>
        </div>
      </div>
    );
  const f = (n: string, l: string, extra = {}) => (
    <label className={cx.label}>
      {l}
      <input className={cx.input} {...extra} {...register(n)} />
      <span className="text-red-700">{errors[n]?.message as string}</span>
    </label>
  );
  return (
    <form
      onSubmit={handleSubmit(submit)}
      className={`${cx.card} max-w-2xl flex flex-col gap-3`}
    >
      <h1 className="text-lg font-bold">ثبت مشتری جدید</h1>
      <Err m={err} />
      <div className="grid md:grid-cols-2 gap-4">
        {f("first_name", "نام")}
        {f("last_name", "نام خانوادگی")}
        {f("city", "شهر")}
        {f("phone_number", "شماره موبایل", { inputMode: "numeric" })}
      </div>
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" className="accent-[#0b3825]" {...register("withDeposit")} />
        ثبت واریز اول همراه با مشتری
      </label>
      {wd && (
        <div className="grid md:grid-cols-3 gap-4">
          <label className={cx.label}>
            تاریخ واریز
            <DateField value={date} onChange={setDate} />
          </label>
          <label className={cx.label}>
            مبلغ واریز (تومان)
            <NumInput
              value={amount || ""}
              onChange={(v) => setValue("amount", v)}
            />
          </label>
          <label className={cx.label}>
            قیمت هر گرم طلا (تومان)
            <NumInput
              value={price || ""}
              onChange={(v) => setValue("price", v)}
            />
          </label>
          <div className="md:col-span-3 rounded-xl bg-[#F7F2E3] border border-[#E0D7BE] p-2.5 text-xs">
            وزن طلا (محاسبه خودکار):{" "}
            <b>{w == null ? "—" : gram(fromUnits(w))}</b>
          </div>
        </div>
      )}
      <button className={cx.btn} disabled={isSubmitting}>
        ثبت مشتری
      </button>
    </form>
  );
}
