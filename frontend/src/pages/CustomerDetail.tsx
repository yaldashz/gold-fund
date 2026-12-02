import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Download, Pencil, Trash2 } from "lucide-react";
import { api, Cust, download, errText, Tx, useGet } from "../api";
import { canCreate, canEdit, useAuth } from "../auth";
import {
  amountOf,
  fa,
  fromUnits,
  gram,
  jd,
  latin,
  money,
  round2,
  TYPES,
  units,
  weightUnits,
} from "../format";
import {
  cx,
  DateField,
  Err,
  Loading,
  Modal,
  NumInput,
  Pager,
  TypeLegend,
  usePaging,
} from "../ui";

const today = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};
const S = 100000000n;

export function TxForm({
  cid,
  balance,
  tx,
  onDone,
}: {
  cid: number;
  balance: string;
  tx?: Tx;
  onDone: (t: Tx) => void;
}) {
  const [type, setType] = useState(tx?.transaction_type ?? "deposit");
  const [manualFields, setManualFields] = useState<string[]>([]);

  // مقادیر دیتابیس ریال هستند؛ ورودی فرم تومان است.
  const rialToToman = (v: number) => String(Math.trunc(v / 10));
  const tomanToRial = (v: string) =>
    latin(v) ? (BigInt(latin(v)) * 10n).toString() : "0";

  const [f, setF] = useState({
    date: tx?.transaction_date ?? today(),
    amount: tx ? rialToToman(tx.amount) : "",
    weight: tx?.gold_weight ?? "",
    price: tx && tx.gold_price ? rialToToman(tx.gold_price) : "",
    note: tx?.description ?? "",
  });

  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [priceNotice, setPriceNotice] = useState("");
  const [priceNoticeType, setPriceNoticeType] = useState<
    "success" | "warning" | "error"
  >("warning");

  useEffect(() => {
    // هنگام ویرایش، نرخ ذخیره‌شده تراکنش باید حفظ شود.
    if (tx) return;

    let cancelled = false;

    const loadCurrentGoldPrice = async () => {
      try {
        const response = await api.get("/gold-prices/current/");

        if (cancelled) return;

        if (response.data.active && response.data.price?.price_toman != null) {
          const currentPrice = String(response.data.price.price_toman);

          setF((old) => ({
            ...old,
            price: old.price || currentPrice,
          }));

          setPriceNotice(
            "آخرین نرخ معتبر به‌صورت خودکار وارد شد. امکان تغییر آن وجود دارد."
          );
          setPriceNoticeType("success");
        } else {
          setF((old) => ({
            ...old,
            price: "",
          }));

          setPriceNotice(
            "در حال حاضر نرخ معتبر ثبت نشده یا نرخ قبلی منقضی شده است. قیمت را دستی وارد کنید."
          );
          setPriceNoticeType("warning");
        }
      } catch {
        if (cancelled) return;

        setPriceNotice(
          "دریافت نرخ روز با مشکل مواجه شد. قیمت را به‌صورت دستی وارد کنید."
        );
        setPriceNoticeType("error");
      }
    };

    loadCurrentGoldPrice();

    return () => {
      cancelled = true;
    };
  }, [tx?.id]);

  const trade = type === "trade" || type === "transfer";
  const withdrawal = type === "withdrawal";

  const validNumber = (v: string) => /^\d+(\.\d+)?$/.test(latin(v));
  const validPositive = (v: string) => validNumber(v) && Number(latin(v)) > 0;

  const set = (k: string) => (e: any) => {
    setF((old) => ({ ...old, [k]: e.target.value }));
  };

  // محاسبه فیلد سوم بر اساس دو فیلد دیگر
  const changeWithdrawal = (key: string, value: string) => {
    const keys = [...manualFields.filter((k) => k !== key), key].slice(-2);

    setManualFields(keys);

    setF((old) => {
      const next = { ...old, [key]: value };

      if (keys.length !== 2) return next;

      const remaining = ["amount", "weight", "price"].find(
        (k) => !keys.includes(k)
      );

      if (!remaining) return next;

      const a = latin(next.amount);
      const w = latin(next.weight);
      const p = latin(next.price);

      try {
        if (remaining === "amount") {
          if (w && p && BigInt(p) > 0n) {
            const result = amountOf(w, p);
            next.amount = result !== null ? result.toString() : "";
          } else {
            next.amount = "";
          }
        }

        if (remaining === "weight") {
          if (a && p && BigInt(a) > 0n && BigInt(p) > 0n) {
            const result = weightUnits(a, p);
            next.weight = result !== null ? fromUnits(result) : "";
          } else {
            next.weight = "";
          }
        }

        if (remaining === "price") {
          if (a && w && BigInt(a) > 0n) {
            const weight = round2(units(w));

            if (weight > 0n) {
              const result = (BigInt(a) * S + weight / 2n) / weight;
              next.price = result.toString();
            } else {
              next.price = "";
            }
          } else {
            next.price = "";
          }
        }
      } catch {
        next[remaining as "amount" | "weight" | "price"] = "";
      }

      return next;
    });
  };

  const handleChange = (key: string) => (e: any) => {
    const value = e.target.value;

    if (withdrawal && ["amount", "weight", "price"].includes(key)) {
      changeWithdrawal(key, value);
    } else {
      set(key)(e);
    }
  };

  const validW = validPositive(f.weight);

  const w = trade
    ? validW
      ? round2(units(f.weight))
      : null
    : withdrawal
    ? validW
      ? round2(units(f.weight))
      : null
    : weightUnits(f.amount, f.price);

  const amt = trade && validW ? amountOf(f.weight, f.price) : null;

  const cur = units(tx ? tx.previous_balance : balance);
  const next = w == null ? null : cur + (type === "deposit" ? w : -w);
  const short = next != null && next < 0n;

  const withdrawalValid =
    validPositive(f.amount) &&
    validPositive(f.weight) &&
    validPositive(f.price);

  const ok =
    f.date &&
    (withdrawal
      ? withdrawalValid
      : trade
      ? validW
      : f.price && validPositive(f.amount)) &&
    w != null &&
    !short;

  const submit = async () => {
    setBusy(true);
    setErr("");

    const body: any = {
      transaction_date: f.date,
      gold_price: tomanToRial(f.price),
      description: f.note,
    };

    if (trade) {
      body.gold_weight = latin(f.weight);
    } else if (withdrawal) {
      body.amount = tomanToRial(f.amount);
      body.gold_weight = latin(f.weight);
    } else {
      body.amount = tomanToRial(f.amount);
    }

    try {
      const r = tx
        ? await api.patch(`/transactions/${tx.id}/`, body)
        : await api.post(`/customers/${cid}/transactions/`, {
            ...body,
            transaction_type: type,
          });

      onDone(r.data);
    } catch (e: any) {
      console.log("Transaction Error:", e.response?.data);
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1 bg-[#F2EDDF] p-1 rounded-xl w-fit">
        {Object.entries(TYPES).map(([k, l]) => (
          <button
            key={k}
            type="button"
            disabled={!!tx}
            onClick={() => setType(k)}
            className={`px-3 h-9 rounded-lg text-xs transition ${
              type === k
                ? "bg-white font-semibold text-[#0b3825] shadow-sm"
                : "text-[#5B6B61] hover:text-[#0b3825]"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <label className={cx.label}>
          تاریخ تراکنش
          <DateField value={f.date} onChange={(v) => setF({ ...f, date: v })} />
        </label>

        {trade ? (
          <label className={cx.label}>
            وزن طلا (گرم)
            <input
              className={cx.input}
              inputMode="decimal"
              value={f.weight}
              onChange={handleChange("weight")}
            />
          </label>
        ) : withdrawal ? (
          <>
            <label className={cx.label}>
              مبلغ برداشت (تومان)
              <NumInput
                value={f.amount}
                onChange={(v) => changeWithdrawal("amount", v)}
              />
            </label>

            <label className={cx.label}>
              وزن طلا (گرم)
              <input
                className={cx.input}
                inputMode="decimal"
                value={f.weight}
                onChange={(e) => changeWithdrawal("weight", e.target.value)}
              />
            </label>
          </>
        ) : (
          <label className={cx.label}>
            مبلغ واریز (تومان)
            <NumInput
              value={f.amount}
              onChange={(v) => setF({ ...f, amount: v })}
            />
          </label>
        )}

        <label className={cx.label}>
          قیمت هر گرم طلا (تومان)
          {trade ? " — اختیاری" : ""}
          <NumInput
            value={f.price}
            onChange={(v) =>
              withdrawal
                ? changeWithdrawal("price", v)
                : setF({ ...f, price: v })
            }
          />
        </label>

        <label className={cx.label}>
          توضیحات (اختیاری)
          <input className={cx.input} value={f.note} onChange={set("note")} />
        </label>
      </div>

      {priceNotice && (
        <div
          className={`rounded-xl border p-2.5 text-xs ${
            priceNoticeType === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : priceNoticeType === "warning"
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {priceNotice}
        </div>
      )}

      {withdrawal && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5 text-xs text-blue-900">
          برای برداشت، دو مورد از مبلغ، وزن و نرخ را وارد کن؛ مورد سوم به‌صورت
          خودکار محاسبه می‌شود.
        </div>
      )}

      <div className="rounded-xl bg-[#F7F2E3] border border-[#E0D7BE] p-2.5 grid sm:grid-cols-3 gap-3 text-xs">
        <div>
          <div className="text-[#5B6B61]">
            {trade ? "مبلغ معامله (تومان)" : "وزن طلا"}
          </div>
          <b>
            {trade
              ? amt == null || amt === 0n
                ? "—"
                : fa(amt.toString())
              : w == null
              ? "—"
              : gram(fromUnits(w))}
          </b>
        </div>

        <div>
          <div className="text-[#5B6B61]">موجودی فعلی</div>
          <b>{gram(fromUnits(cur))}</b>
        </div>

        <div>
          <div className="text-[#5B6B61]">موجودی جدید</div>
          <b>{next == null ? "—" : gram(fromUnits(next))}</b>
        </div>
      </div>

      {short && <Err m="موجودی طلا برای این تراکنش کافی نیست." />}
      <Err m={err} />

      <button className={cx.btn} disabled={!ok || busy} onClick={submit}>
        {tx ? "ذخیره تغییرات" : `ثبت ${TYPES[type]}`}
      </button>
    </div>
  );
}

export default function CustomerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { page, setPage, size, setSize } = usePaging(10);
  const c = useGet<Cust>(`/customers/${id}/`);
  const t = useGet<Tx[]>(`/customers/${id}/transactions/`);
  const [edit, setEdit] = useState<Tx | null>(null);
  const [del, setDel] = useState<Tx | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const reload = () => {
    c.reload();
    t.reload();
  };
  if (c.loading && !c.data) return <Loading />;
  if (!c.data) return <Err m={c.err} />;
  const d = c.data,
    tot = d.totals!;
  const total = t.data?.length ?? 0,
    cur = Math.min(page, Math.max(1, Math.ceil(total / size)));
  const remove = async () => {
    try {
      await api.delete(`/transactions/${del!.id}/`);
      setDel(null);
      setMsg("تراکنش حذف و موجودی بازمحاسبه شد.");
      reload();
    } catch (e) {
      setDel(null);
      setErr(errText(e));
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold flex-1 tracking-tight">
          {d.full_name}
        </h1>
        <button
          className={cx.btn2}
          onClick={() =>
            download(`/customers/${d.id}/export/`, `${d.full_name}.xlsx`)
          }
        >
          <Download size={18} />
          گزارش اکسل
        </button>
      </div>
      {msg && (
        <div className="pop rounded-xl bg-green-50 text-green-900 border border-green-200 p-2.5 text-xs">
          {msg}
        </div>
      )}
      <Err m={err} />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="col-span-2 lg:col-span-1 rounded-2xl p-4 bg-gradient-to-br from-[#0b3825] to-[#145238] text-white shadow-card-hover">
          <div className="text-xs text-[#CFE0D6]">موجودی فعلی</div>
          <div className="text-2xl font-bold mt-1.5 tracking-tight">
            {gram(d.balance)}
          </div>
        </div>
        {(["deposit", "withdrawal", "trade", "transfer"] as const).map((k) => (
          <div key={k} className={cx.card}>
            <div className="text-xs text-[#5B6B61]">مجموع {TYPES[k]}</div>
            <div className="text-base font-bold mt-1.5">
              {gram(tot[k].weight)}
            </div>
          </div>
        ))}
      </div>
      <div className={`${cx.card} text-xs flex flex-wrap gap-x-8 gap-y-2`}>
        <span>
          شهر: <b>{d.city}</b>
        </span>
        <span>
          موبایل: <b>{d.phone_number}</b>
        </span>
      </div>
      {canCreate(user) && (
        <div className={cx.card}>
          <h2 className="text-sm font-bold mb-2">ثبت تراکنش جدید</h2>
          <TxForm
            key={t.data?.length}
            cid={d.id}
            balance={d.balance}
            onDone={() => {
              setMsg("تراکنش ثبت شد. می‌توانید گزارش اکسل را دانلود کنید.");
              reload();
            }}
          />
        </div>
      )}
      <div className={cx.card}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 className="text-sm font-bold">تاریخچه تراکنش‌ها</h2>
        </div>
        <div className="max-h-[65vh] overflow-auto rounded-xl">
          <table className="w-full">
            <thead>
              <tr>
                {[
                  "#",
                  "تاریخ",
                  "نوع",
                  "مبلغ (تومان)",
                  "قیمت هر گرم",
                  "وزن",
                  "موجودی قبلی",
                  "موجودی جدید",
                  "",
                ].map((h, i) => (
                  <th key={i} className={cx.th}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.data?.length === 0 && (
                <tr>
                  <td className={cx.td} colSpan={9}>
                    هنوز تراکنشی ثبت نشده است.
                  </td>
                </tr>
              )}
              {t.data?.slice((cur - 1) * size, cur * size).map((x, i) => (
                <tr key={x.id} className={`row-${x.transaction_type}`}>
                  <td className={cx.td}>{fa((cur - 1) * size + i + 1)}</td>
                  <td className={cx.td}>{jd(x.transaction_date)}</td>
                  <td className={cx.td}>{TYPES[x.transaction_type]}</td>
                  <td className={cx.td}>{x.amount ? money(x.amount) : "—"}</td>
                  <td className={cx.td}>
                    {x.gold_price ? money(x.gold_price) : "—"}
                  </td>
                  <td className={cx.td}>{gram(x.gold_weight)}</td>
                  <td className={cx.td}>{gram(x.previous_balance)}</td>
                  <td className={cx.td}>{gram(x.new_balance)}</td>
                  <td className={cx.td}>
                    {canEdit(user) && (
                      <span className="flex gap-1">
                        <button
                          aria-label="ویرایش"
                          onClick={() => setEdit(x)}
                          className="p-1.5 rounded-lg text-[#0b3825] hover:bg-[#F7F1E3] transition"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          aria-label="حذف"
                          onClick={() => setDel(x)}
                          className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 transition"
                        >
                          <Trash2 size={15} />
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {t.data && (
          <Pager
            count={total}
            page={cur}
            setPage={setPage}
            size={size}
            setSize={setSize}
          />
        )}
      </div>
      {edit && (
        <Modal title="ویرایش تراکنش" onClose={() => setEdit(null)}>
          <TxForm
            cid={d.id}
            balance={d.balance}
            tx={edit}
            onDone={() => {
              setEdit(null);
              setMsg("تراکنش ویرایش و موجودی‌ها بازمحاسبه شد.");
              reload();
            }}
          />
        </Modal>
      )}
      {del && (
        <Modal title="حذف تراکنش" onClose={() => setDel(null)}>
          <p className="text-xs leading-6">
            آیا از حذف {TYPES[del.transaction_type]} به وزن{" "}
            {gram(del.gold_weight)} در تاریخ {jd(del.transaction_date)} مطمئن
            هستید؟
            <br />
            <b>موجودی مشتری و تمام تراکنش‌های بعدی بازمحاسبه می‌شود.</b> این
            عملیات در گزارش حسابرسی ثبت می‌شود.
          </p>
          <div className="flex gap-3 mt-4">
            <button
              className={`${cx.btn} bg-red-700! hover:bg-red-800!`}
              onClick={remove}
            >
              حذف
            </button>
            <button className={cx.btn2} onClick={() => setDel(null)}>
              انصراف
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
