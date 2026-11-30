// All money/gold math here uses BigInt (no floating point). The server remains authoritative.
export const latin = (s: string) =>
  s
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[٬,\s]/g, "");
// نمایش اعداد معمولی و شماره ردیف
export const fa = (n: any) =>
  new Intl.NumberFormat("fa-IR").format(Number(n) || 0);

// نمایش مبلغ ریالی به تومان
export const money = (n: any) =>
  new Intl.NumberFormat("fa-IR").format(Math.round((Number(n) || 0) / 10));
export const gram = (s: string | number) =>
  Number(s).toLocaleString("fa-IR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " گرم";
export const jd = (iso: string) =>
  new Date(iso).toLocaleDateString("fa-IR-u-ca-persian", { timeZone: "UTC" });
export const TYPES: Record<string, string> = {
  deposit: "واریز",
  withdrawal: "برداشت",
  trade: "نوسان گیری",
  transfer: "انتقال",
};
const S = 100000000n;

export const units = (s: string) => {
  const value = latin(String(s)).trim();

  // Support scientific notation such as 0E-8
  const match = value.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);

  if (!match) {
    throw new Error(`Invalid decimal value: ${s}`);
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const integer = match[2] || "0";
  const fraction = match[3] || "";
  const exponent = Number(match[4] || 0);

  const digits = (integer + fraction).replace(/^0+(?=\d)/, "");
  const decimalPlaces = fraction.length - exponent;

  let result: bigint;

  if (decimalPlaces <= 8) {
    result = BigInt(digits || "0") * 10n ** BigInt(8 - decimalPlaces);
  } else {
    const divisor = 10n ** BigInt(decimalPlaces - 8);
    result = BigInt(digits || "0") / divisor;
  }

  return sign * result;
};

export const fromUnits = (u: bigint) => {
  const n = u < 0n;
  const a = (n ? -u : u).toString().padStart(9, "0");
  return (n ? "-" : "") + a.slice(0, -8) + "." + a.slice(-8);
};
// weight is rounded half-up to 2 decimals (units are 1e-8, so one hundredth = 1_000_000 units)
export const round2 = (u: bigint) => ((u + 500000n) / 1000000n) * 1000000n;
export const weightUnits = (amount: string, price: string) => {
  try {
    const a = BigInt(latin(amount)),
      p = BigInt(latin(price));
    return p > 0n && a > 0n ? ((a * 200n + p) / (2n * p)) * 1000000n : null;
  } catch {
    return null;
  }
};
export const amountOf = (w: string, price: string) => {
  try {
    return (round2(units(w)) * BigInt(latin(price)) * 2n + S) / (2n * S);
  } catch {
    return null;
  }
};
