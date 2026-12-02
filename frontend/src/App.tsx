import { useEffect, useState } from "react";
import {
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  ArrowLeftRight,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  Users,
  Coins,
} from "lucide-react";
import { canEdit, useAuth } from "./auth";
import { Loading } from "./ui";
import { api } from "./api";
import { money, fa } from "./format";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import { CustomerList, NewCustomer } from "./pages/Customers";
import CustomerDetail from "./pages/CustomerDetail";
import Transactions from "./pages/Transactions";
import { Audit, UserAdmin } from "./pages/Admin";
import GoldPriceAdmin from "./pages/GoldPriceAdmin";

function Layout() {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [goldRate, setGoldRate] = useState<any>(null);
  const [rateError, setRateError] = useState(false);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const loadGoldRate = async () => {
      try {
        const response = await api.get("/gold-prices/current/");

        if (!cancelled) {
          setGoldRate(response.data);
          setRateError(false);
        }
      } catch {
        if (!cancelled) setRateError(true);
      }
    };

    loadGoldRate();

    const timer = window.setInterval(loadGoldRate, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [user]);

  const loc = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  const items: [string, string, any][] = [
    ["/", "داشبورد", LayoutDashboard],
    ["/customers", "مشتریان", Users],
    ["/transactions", "تراکنش‌ها", ArrowLeftRight],

    ...(canEdit(user)
      ? ([
          ["/audit", "گزارش حسابرسی", ScrollText],
          ["/gold-prices", "مدیریت نرخ طلا", Coins],
          ["/users", "مدیریت کاربران", ShieldCheck],
        ] as [string, string, any][])
      : []),
  ];
  const pageTitle = items.find(([to]) => to === loc.pathname)?.[1] ?? "داشبورد";
  return (
    <div className="min-h-screen md:flex bg-[#FAF8F2]">
      <div className="md:hidden fixed top-0 inset-x-0 z-50 flex items-center justify-between bg-[#0b3825] px-4 py-3 text-white shadow-md">
        <button
          onClick={() => setOpen(!open)}
          aria-label="منو"
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <Menu size={20} />
        </button>

        <b className="text-[#F7F1E3]">صندوق طلا</b>

        <div className="text-left">
          <div className="text-[10px] text-[#CFE0D6]">نرخ هر گرم طلا</div>
          <div className="text-xs font-bold text-[#F7F1E3]">
            {rateError
              ? "خطا در دریافت"
              : goldRate?.active
              ? `${fa(goldRate.price.price_toman)} تومان`
              : "نرخ فعالی ثبت نشده"}
          </div>
        </div>
      </div>
      <aside
        className={`
    ${open ? "fixed top-[52px] right-0 bottom-0 z-40 block w-64" : "hidden"}
    md:sticky md:top-0 md:z-auto md:block md:w-56 md:h-screen
    bg-[#0b3825] border-l border-white/5 p-3
    shrink-0 flex flex-col
  `}
      >
        <div className="hidden md:flex items-center gap-2.5 px-2 pb-5 pt-2">
          <img
            src="/logo.png"
            alt=""
            className="w-9 h-9 rounded-xl bg-white/90 p-1.5 object-contain"
          />
          <div className="leading-tight">
            <div className="font-bold text-base text-[#F7F1E3]">صندوق طلا</div>
            <div className="text-[10px] text-[#8DB39D]">سامانه مدیریت مالی</div>
          </div>
        </div>
        <nav className="flex flex-col gap-1 flex-1">
          {items.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 h-10 rounded-xl text-sm transition-all duration-200 ${
                  isActive
                    ? "bg-[#F7F1E3] text-[#0b3825] font-semibold shadow-sm"
                    : "text-[#CFE0D6] hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
          <button
            onClick={logout}
            className="flex items-center gap-3 px-3 h-10 rounded-xl text-sm text-[#CFE0D6] mt-auto transition hover:bg-white/10 hover:text-white"
          >
            <LogOut size={17} />
            خروج ({user.username})
          </button>
        </nav>
      </aside>
      <main className="flex-1 min-w-0">
        <div className="hidden md:flex fixed top-0 right-56 left-0 z-50 items-center justify-between h-14 px-6 bg-[#FAF8F2]/95 backdrop-blur border-b border-[#ECE5D3]">
          <h2 className="text-sm font-semibold text-[#5B6B61]">{pageTitle}</h2>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 rounded-xl bg-[#F0EBDD] px-4 py-2">
              <Coins size={17} className="text-[#A17B32]" />
              <span className="text-xs text-[#5B6B61]">نرخ هر گرم طلا:</span>
              <b className="text-sm text-[#0b3825]">
                {rateError
                  ? "خطا در دریافت"
                  : goldRate?.active
                  ? `${fa(goldRate.price.price_toman)} تومان`
                  : "نرخ فعالی ثبت نشده"}
              </b>
            </div>

            <span className="text-xs text-[#5B6B61]">پنل صندوق طلا</span>
          </div>
        </div>
        <div className="pt-[76px] px-3 pb-6 sm:px-4 md:pt-20 md:px-6 md:pb-6">
          <div key={loc.pathname} className="page-enter">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<CustomerList />} />
        <Route path="customers/new" element={<NewCustomer />} />
        <Route path="customers/:id" element={<CustomerDetail />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="gold-prices" element={<GoldPriceAdmin />} />
        <Route path="audit" element={<Audit />} />
        <Route path="users" element={<UserAdmin />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
