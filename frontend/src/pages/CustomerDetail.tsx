import { useState } from "react";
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
  const [f, setF] = useState({
    date: tx?.transaction_date ?? "",
    amount: tx ? String(tx.amount) : "",
    weight: tx?.gold_weight ?? "",
    price: tx && tx.gold_price ? String(tx.gold_price) : "",
    note: tx?.description ?? "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const trade = type === "trade" || type === "transfer"; // weight-based types
  const validW = /^\d*\.?\d+$/.test(latin(f.weight));
  const w = trade
    ? validW
      ? round2(units(f.weight))
      : null
    : weightUnits(f.amount, f.price);
  const amt = trade && validW ? amountOf(f.weight, f.price) : null;
  const cur = units(tx ? tx.previous_balance : balance);
  const next = w == null ? null : cur + (type === "deposit" ? w : -w);
  const short = next != null && next < 0n;
  const ok =
    f.date &&
    (type === "transfer" || type === "trade" || f.price) &&
    w != null &&
    !short;
  const submit = async () => {
    setBusy(true);
    setErr("");
    const body: any = {
      transaction_date: f.date,
      gold_price: latin(f.price) || 0,
      description: f.note,
    };
    if (trade) body.gold_weight = latin(f.weight);
    else body.amount = latin(f.amount);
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
    <div className="flex flex-col gap-4">
      <div className="flex gap-1 bg-[#F2EDDF] p-1 rounded-xl w-fit">
        {Object.entries(TYPES).map(([k, l]) => (
          <button
            key={k}
            type="button"
            disabled={!!tx}
            onClick={() => setType(k)}
            className={`px-4 h-10 rounded-lg text-sm ${
              type === k
                ? "bg-[#FFFFFF] font-semibold shadow-sm"
                : "text-[#5B6B61]"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-4">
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
              onChange={set("weight")}
            />
          </label>
        ) : (
          <label className={cx.label}>
            {type === "deposit" ? "مبلغ واریز" : "مبلغ برداشت"} (تومان)
            <NumInput
              value={f.amount}
              onChange={(v) => setF({ ...f, amount: v })}
            />
          </label>
        )}
        <label className={cx.label}>
          قیمت هر گرم طلا (تومان)
          {type === "transfer" || type === "trade" ? " — اختیاری" : ""}
          <NumInput
            value={f.price}
            onChange={(v) => setF({ ...f, price: v })}
          />
        </label>
        <label className={cx.label}>
          توضیحات (اختیاری)
          <input className={cx.input} value={f.note} onChange={set("note")} />
        </label>
      </div>
      <div className="rounded-xl bg-[#F7F2E3] border border-[#E0D7BE] p-3 grid sm:grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-[#5B6B61]">
            {trade ? "مبلغ معامله (تومان)" : "وزن طلا (خودکار)"}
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold flex-1">{d.full_name}</h1>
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
        <div className="pop rounded-xl bg-green-50 text-green-900 border border-green-200 p-3 text-sm">
          {msg}
        </div>
      )}
      <Err m={err} />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="col-span-2 lg:col-span-1 rounded-2xl p-5 bg-gradient-to-br from-[#0b3825] to-[#145238] text-white shadow-lg ring-1 ring-[#0b3825]">
          <div className="text-sm text-[#CFE0D6]">موجودی فعلی</div>
          <div className="text-3xl font-bold mt-2 tracking-tight">
            {gram(d.balance)}
          </div>
        </div>
        {(["deposit", "withdrawal", "trade", "transfer"] as const).map((k) => (
          <div key={k} className={cx.card}>
            <div className="text-sm text-[#5B6B61]">مجموع {TYPES[k]}</div>
            <div className="text-lg font-bold mt-2">{gram(tot[k].weight)}</div>
          </div>
        ))}
      </div>
      <div className={`${cx.card} text-sm flex flex-wrap gap-x-8 gap-y-2`}>
        <span>
          شهر: <b>{d.city}</b>
        </span>
        <span>
          موبایل: <b>{d.phone_number}</b>
        </span>
      </div>
      {canCreate(user) && (
        <div className={cx.card}>
          <h2 className="font-bold mb-3">ثبت تراکنش جدید</h2>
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
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-bold">تاریخچه تراکنش‌ها</h2>
          <TypeLegend />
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
                  <td className={cx.td}>
                    {fa(String((cur - 1) * size + i + 1) + "0")}
                  </td>
                  <td className={cx.td}>{jd(x.transaction_date)}</td>
                  <td className={cx.td}>{TYPES[x.transaction_type]}</td>
                  <td className={cx.td}>{x.amount ? money(x.amount) : "—"}</td>
                  <td className={cx.td}>
                    {x.gold_price ? fa(x.gold_price) : "—"}
                  </td>
                  <td className={cx.td}>{gram(x.gold_weight)}</td>
                  <td className={cx.td}>{gram(x.previous_balance)}</td>
                  <td className={cx.td}>{gram(x.new_balance)}</td>
                  <td className={cx.td}>
                    {canEdit(user) && (
                      <span className="flex gap-2">
                        <button aria-label="ویرایش" onClick={() => setEdit(x)}>
                          <Pencil size={16} />
                        </button>
                        <button aria-label="حذف" onClick={() => setDel(x)}>
                          <Trash2 size={16} />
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
          <p className="text-sm leading-7">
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
