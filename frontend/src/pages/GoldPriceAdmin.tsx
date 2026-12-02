
import { useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { api, errText, useGet } from "../api";
import { canEdit, useAuth } from "../auth";
import { fa } from "../format";
import { cx, Err, Loading } from "../ui";

const VALIDITY_OPTIONS = [
  { value: 1, label: "۱ ساعت" },
  { value: 2, label: "۲ ساعت" },
  { value: 4, label: "۴ ساعت" },
  { value: 6, label: "۶ ساعت" },
  { value: 12, label: "۱۲ ساعت" },
  { value: 24, label: "۲۴ ساعت" },
];

type GoldPrice = {
  id: number;
  price_toman: number;
  valid_hours: number;
  created_at: string;
  expires_at: string;
  created_by_username?: string | null;
};

type CurrentPriceResponse = {
  active: boolean;
  price: GoldPrice | null;
};

const dateText = (value?: string) =>
  value
    ? new Date(value).toLocaleString("fa-IR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";

export default function GoldPriceAdmin() {
  const { user } = useAuth();

  const current = useGet<CurrentPriceResponse>("/gold-prices/current/");
  const history = useGet<GoldPrice[]>("/gold-prices/history/");

  const [price, setPrice] = useState("");
  const [validHours, setValidHours] = useState("6");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  if (!canEdit(user)) {
    return <Err m="دسترسی کافی ندارید." />;
  }

  const submit = async () => {
    const value = Number(price);

    if (!price || !Number.isInteger(value) || value <= 0) {
      setError("قیمت را به تومان و به‌صورت عدد صحیح وارد کنید.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api.post("/gold-prices/", {
        price_toman: value,
        valid_hours: Number(validHours),
      });

      setPrice("");
      setMessage("نرخ طلا با موفقیت ثبت شد.");

      current.reload();
      history.reload();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold flex-1 tracking-tight">
          مدیریت نرخ طلا
        </h1>

        <button
          className={cx.btn2}
          onClick={() => {
            current.reload();
            history.reload();
          }}
        >
          <RefreshCw size={16} />
          به‌روزرسانی
        </button>
      </div>

      <Err m={error} />

      {message && (
        <div className="rounded-xl bg-green-50 text-green-800 border border-green-200 p-3 text-xs">
          {message}
        </div>
      )}

      <div className={cx.card}>
        <h2 className="text-sm font-bold mb-3">نرخ جاری طلا</h2>

        {current.loading ? (
          <Loading />
        ) : current.data?.active && current.data.price ? (
          <div className="rounded-xl bg-[#F7F2E3] border border-[#E0D7BE] p-4">
            <div className="text-xs text-[#5B6B61]">
              قیمت هر گرم طلا
            </div>

            <div className="text-2xl font-bold text-[#0b3825] mt-1">
              {fa(current.data.price.price_toman)} تومان
            </div>

            <div className="text-xs text-[#5B6B61] mt-3">
              زمان ثبت: {dateText(current.data.price.created_at)}
            </div>

            <div className="text-xs text-[#5B6B61] mt-1">
              زمان انقضا: {dateText(current.data.price.expires_at)}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 p-3 text-xs">
            در حال حاضر نرخ معتبر ثبت نشده است.
          </div>
        )}
      </div>

      <div className={cx.card}>
        <h2 className="text-sm font-bold mb-3">ثبت نرخ جدید</h2>

        <div className="grid md:grid-cols-2 gap-3">
          <label className={cx.label}>
            قیمت هر گرم طلا (تومان)
            <input
              className={`${cx.input} w-full`}
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              placeholder="مثلاً ۱۵۲۰۰۰۰۰"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>

          <label className={cx.label}>
            مدت اعتبار نرخ
            <select
              className={`${cx.input} w-full`}
              value={validHours}
              onChange={(e) => setValidHours(e.target.value)}
            >
              {VALIDITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          className={`${cx.btn} mt-4`}
          disabled={busy || !price}
          onClick={submit}
        >
          <Plus size={18} />
          {busy ? "در حال ثبت..." : "ثبت نرخ"}
        </button>
      </div>

      <div className={cx.card}>
        <h2 className="text-sm font-bold mb-3">تاریخچه نرخ‌ها</h2>

        <Err m={history.err} />

        <div className="max-h-[65vh] overflow-auto rounded-xl">
          {history.loading ? (
            <Loading />
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  {[
                    "#",
                    "قیمت (تومان)",
                    "مدت اعتبار",
                    "زمان ثبت",
                    "زمان انقضا",
                    "ثبت‌کننده",
                  ].map((heading, index) => (
                    <th key={index} className={cx.th}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {history.data?.length === 0 && (
                  <tr>
                    <td className={cx.td} colSpan={6}>
                      هنوز نرخی ثبت نشده است.
                    </td>
                  </tr>
                )}

                {history.data?.map((item, index) => (
                  <tr key={item.id}>
                    <td className={cx.td}>{fa(index + 1)}</td>

                    <td className={cx.td}>
                      {fa(item.price_toman)} تومان
                    </td>

                    <td className={cx.td}>
                      {fa(item.valid_hours)} ساعت
                    </td>

                    <td className={cx.td}>
                      {dateText(item.created_at)}
                    </td>

                    <td className={cx.td}>
                      {dateText(item.expires_at)}
                    </td>

                    <td className={cx.td}>
                      {item.created_by_username ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
