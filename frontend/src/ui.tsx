import { InputHTMLAttributes, ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { latin } from "./format";
import { X } from "lucide-react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import gregorian from "react-date-object/calendars/gregorian";
import gregorian_en from "react-date-object/locales/gregorian_en";
export const cx = {
  card: "bg-white border border-[#ECE5D3] rounded-2xl p-4 shadow-card transition-shadow duration-300 hover:shadow-card-hover",
  input:
    "h-10 w-full border border-[#E0D7BE] rounded-xl px-3 bg-white text-sm transition focus:outline-none focus:border-[#0b3825] focus:ring-4 focus:ring-[#0b3825]/10 placeholder:text-[#9AA79E]",
  btn: "h-10 px-4 rounded-xl bg-[#0b3825] text-[#F7F1E3] text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-all duration-200 hover:bg-[#145238] hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 active:scale-95",
  btn2: "h-10 px-4 rounded-xl border border-[#E0D7BE] bg-white text-[#0b3825] text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-all duration-200 hover:bg-[#F7F1E3] hover:border-[#0b3825]/40 active:scale-95",
  th: "sticky top-0 z-10 bg-[#0b3825] px-3 py-2 text-right text-[11px] text-white font-semibold whitespace-nowrap",
  td: "px-3 py-2 text-xs border-b border-[#F2EDDF] whitespace-nowrap",
  label: "flex flex-col gap-1.5 text-xs font-medium text-[#1F3B2E]",
};

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-[#061e14]/60 backdrop-blur-sm p-3 sm:p-5"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100dvh",
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        dir="rtl"
        className="relative flex flex-col w-full max-w-lg max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-40px)] bg-white rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between shrink-0 px-5 py-3 border-b border-[#ECE5D3]">
          <h2 className="text-base font-bold text-[#0b3825]">{title}</h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#5B6B61] hover:bg-[#F7F1E3] hover:text-[#0b3825] transition"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function DateField({
  value,
  onChange,
  placeholder = "انتخاب تاریخ",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const v = value
    ? new DateObject({
        date: value,
        format: "YYYY-MM-DD",
        calendar: gregorian,
      }).convert(persian, persian_fa)
    : "";

  return (
    <DatePicker
      calendar={persian}
      locale={persian_fa}
      value={v}
      placeholder={placeholder}
      inputClass={`${cx.input} w-full min-w-0`}
      containerStyle={{ width: "100%", display: "block" }}
      style={{ width: "100%", boxSizing: "border-box" }}
      portal
      onChange={(d: any) =>
        onChange(
          d ? d.convert(gregorian, gregorian_en).format("YYYY-MM-DD") : ""
        )
      }
    />
  );
}
export const PAGE_SIZES = [10, 20, 50, 100];
export function usePaging(initial = 20) {
  const [page, setPage] = useState(1);
  const [size, setSz] = useState(initial);
  return {
    page,
    setPage,
    size,
    setSize: (s: number) => {
      setSz(s);
      setPage(1);
    },
  };
}
export function Pager({
  count,
  page,
  setPage,
  size,
  setSize,
}: {
  count: number;
  page: number;
  setPage: (n: number) => void;
  size: number;
  setSize: (n: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(count / size));
  const n = (x: number) => x.toLocaleString("fa-IR");
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === pages || Math.abs(p - page) <= 1
  );
  const items: (number | "…")[] = [];
  nums.forEach((p, i) => {
    if (i && p - nums[i - 1] > 1) items.push("…");
    items.push(p);
  });
  const b = "min-w-8 h-8 px-2 rounded-lg text-xs transition";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-xs">
      <div className="flex items-center gap-3">
        <span className="text-[#5B6B61]">
          نمایش {n(count ? (page - 1) * size + 1 : 0)} تا{" "}
          {n(Math.min(count, page * size))} از {n(count)}
        </span>
        <select
          aria-label="تعداد در صفحه"
          className="h-8 rounded-lg border border-[#E0D7BE] bg-white px-2 text-xs"
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
        >
          {PAGE_SIZES.map((s) => (
            <option key={s} value={s}>
              {n(s)} ردیف
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1">
        <button
          className={`${b} border border-[#E0D7BE] disabled:opacity-40`}
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
          aria-label="صفحه قبل"
        >
          ›
        </button>
        {items.map((p, i) =>
          p === "…" ? (
            <span key={"e" + i} className="px-1">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => setPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={`${b} ${
                p === page
                  ? "bg-[#0b3825] text-[#F7F1E3] font-semibold"
                  : "hover:bg-[#F7F1E3]"
              }`}
            >
              {n(p)}
            </button>
          )
        )}
        <button
          className={`${b} border border-[#E0D7BE] disabled:opacity-40`}
          disabled={page >= pages}
          onClick={() => setPage(page + 1)}
          aria-label="صفحه بعد"
        >
          ‹
        </button>
      </div>
    </div>
  );
}
export const TypeLegend = () => (
  <div className="flex flex-wrap gap-1.5 text-[11px]">
    {[
      ["deposit", "واریز"],
      ["withdrawal", "برداشت"],
      ["trade", "نوسان گیری"],
      ["transfer", "انتقال"],
    ].map(([k, l]) => (
      <span
        key={k}
        className={`row-${k} rounded-full px-2.5 py-1 border border-black/5`}
      >
        {l}
      </span>
    ))}
  </div>
);
export function NumInput({
  value,
  onChange,
  ...p
}: { value: string; onChange: (v: string) => void } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
>) {
  const raw = latin(value).replace(/\D/g, "");
  return (
    <input
      {...p}
      className={cx.input}
      inputMode="numeric"
      dir="ltr"
      style={{ textAlign: "right" }}
      value={raw.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
      onChange={(e) => onChange(latin(e.target.value).replace(/\D/g, ""))}
    />
  );
}
export const Err = ({ m }: { m: string }) =>
  m ? (
    <div
      role="alert"
      className="pop rounded-xl bg-red-50 text-red-800 border border-red-200 p-2.5 text-xs"
    >
      {m}
    </div>
  ) : null;
export const Loading = () => (
  <div
    className="p-3 flex flex-col gap-2"
    role="status"
    aria-label="در حال بارگذاری"
  >
    {[0, 1, 2, 3].map((i) => (
      <div
        key={i}
        className="shimmer h-9 rounded-xl"
        style={{ opacity: 1 - i * 0.18 }}
      />
    ))}
  </div>
);
export function CountUp({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 900);
      setN(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(n)}</>;
}
