import { useState } from "react";
import { Plus } from "lucide-react";
import { api, errText, useGet } from "../api";
import { canEdit, useAuth } from "../auth";
import { cx, Err, Loading, Modal, Pager, usePaging } from "../ui";
import { fa } from "../format";
const ACTIONS: Record<string, string> = {
  customer_created: "ثبت مشتری",
  transaction_created: "ثبت تراکنش",
  transaction_updated: "ویرایش تراکنش",
  transaction_deleted: "حذف تراکنش",
};
const ROLES: Record<string, string> = {
  super: "مدیر ارشد",
  admin: "مدیر",
  operator: "اپراتور ثبت داده",
  readonly: "فقط مشاهده",
};

export function Audit() {
  const { user } = useAuth();
  const { page, setPage, size, setSize } = usePaging();
  const [sel, setSel] = useState<any>(null);
  const { data, err, loading } = useGet("/audit-logs/", {
    page,
    page_size: size,
  });
  if (!canEdit(user)) return <Err m="دسترسی کافی ندارید." />;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold tracking-tight">گزارش حسابرسی</h1>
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
                    "زمان",
                    "کاربر",
                    "عملیات",
                    "شناسه مشتری",
                    "شناسه تراکنش",
                    "",
                  ].map((h, i) => (
                    <th key={i} className={cx.th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data?.results.map((l: any, i: number) => (
                  <tr key={l.id}>
                    <td className={cx.td}>{fa((page - 1) * size + i + 1)}</td>
                    <td className={cx.td}>
                      {new Date(l.created_at).toLocaleString("fa-IR")}
                    </td>
                    <td className={cx.td}>{l.username ?? "—"}</td>
                    <td className={cx.td}>{ACTIONS[l.action] ?? l.action}</td>
                    <td className={cx.td}>{l.customer ?? "—"}</td>
                    <td className={cx.td}>{l.transaction_id ?? "—"}</td>
                    <td className={cx.td}>
                      <button className="text-[#0b3825] hover:underline" onClick={() => setSel(l)}>
                        جزئیات
                      </button>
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
      {sel && (
        <Modal title="جزئیات (مقادیر قبل و بعد)" onClose={() => setSel(null)}>
          <div dir="ltr" className="grid gap-3 text-xs">
            <div>
              <b>Previous</b>
              <pre className="bg-[#FAF8F2] p-2.5 rounded-xl overflow-auto">
                {JSON.stringify(sel.previous_data, null, 2)}
              </pre>
            </div>
            <div>
              <b>New</b>
              <pre className="bg-[#FAF8F2] p-2.5 rounded-xl overflow-auto">
                {JSON.stringify(sel.new_data, null, 2)}
              </pre>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function UserAdmin() {
  const { user } = useAuth();
  const { page, setPage, size, setSize } = usePaging();
  const { data, err, loading, reload } = useGet("/users/", {
    page,
    page_size: size,
  });
  const [u, setU] = useState<any>(null);
  const [e2, setE2] = useState("");
  if (!canEdit(user)) return <Err m="دسترسی کافی ندارید." />;
  const save = async () => {
    const body: any = {
      first_name: u.first_name,
      last_name: u.last_name,
      is_active: u.is_active,
      role: u.role === "super" ? undefined : u.role,
    };
    if (u.password) body.password = u.password;
    try {
      if (u.id) await api.patch(`/users/${u.id}/`, body);
      else await api.post("/users/", { ...body, username: u.username });
      setU(null);
      setE2("");
      reload();
    } catch (e) {
      setE2(errText(e));
    }
  };
  const set = (k: string) => (e: any) =>
    setU({
      ...u,
      [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <h1 className="text-xl font-bold flex-1 tracking-tight">مدیریت کاربران</h1>
        <button
          className={cx.btn}
          onClick={() => {
            setE2("");
            setU({
              username: "",
              first_name: "",
              last_name: "",
              role: "operator",
              password: "",
              is_active: true,
            });
          }}
        >
          <Plus size={18} />
          کاربر جدید
        </button>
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
                  {["#", "نام کاربری", "نام", "نقش", "وضعیت", ""].map(
                    (h, i) => (
                      <th key={i} className={cx.th}>
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {data?.results.map((x: any, i: number) => (
                  <tr key={x.id}>
                    <td className={cx.td}>{fa((page - 1) * size + i + 1)}</td>
                    <td className={cx.td}>{x.username}</td>
                    <td className={cx.td}>
                      {x.first_name} {x.last_name}
                    </td>
                    <td className={cx.td}>{ROLES[x.role]}</td>
                    <td className={cx.td}>
                      {x.is_active ? "فعال" : "غیرفعال"}
                    </td>
                    <td className={cx.td}>
                       <button
                        className="text-[#0b3825] hover:underline"
                        onClick={() => {
                          setE2("");
                          setU({ ...x, password: "" });
                        }}
                      >
                        ویرایش
                      </button>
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

      {u && (
        <Modal
          title={u.id ? "ویرایش کاربر" : "کاربر جدید"}
          onClose={() => setU(null)}
        >
          <div className="w-full min-w-0 max-w-lg">
            <div className="grid grid-cols-1 gap-4">
              <Err m={e2} />

              <label className={cx.label}>
                نام کاربری
                <input
                  className={`${cx.input} w-full min-w-0`}
                  disabled={!!u.id}
                  value={u.username}
                  onChange={set("username")}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className={cx.label}>
                  نام
                  <input
                    className={`${cx.input} w-full min-w-0`}
                    value={u.first_name}
                    onChange={set("first_name")}
                  />
                </label>

                <label className={cx.label}>
                  نام خانوادگی
                  <input
                    className={`${cx.input} w-full min-w-0`}
                    value={u.last_name}
                    onChange={set("last_name")}
                  />
                </label>
              </div>

              <label className={cx.label}>
                نقش
                <select
                  className={`${cx.input} w-full min-w-0`}
                  disabled={u.role === "super"}
                  value={u.role}
                  onChange={set("role")}
                >
                  {Object.entries(ROLES)
                    .filter(([k]) => k !== "super")
                    .map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                </select>
              </label>

              <label className={cx.label}>
                {u.id ? "رمز جدید (اختیاری)" : "رمز عبور"}
                <input
                  className={`${cx.input} w-full min-w-0`}
                  type="password"
                  autoComplete="new-password"
                  value={u.password}
                  onChange={set("password")}
                />
              </label>

              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  className="accent-[#0b3825]"
                  checked={u.is_active}
                  onChange={set("is_active")}
                />
                حساب فعال باشد
              </label>

              <button
                className={`${cx.btn} w-full justify-center`}
                onClick={save}
              >
                ذخیره
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
