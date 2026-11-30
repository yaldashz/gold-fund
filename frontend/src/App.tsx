import { useState } from 'react'
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowLeftRight, LayoutDashboard, LogOut, Menu, ScrollText, ShieldCheck, Users } from 'lucide-react'
import { canEdit, useAuth } from './auth'
import { Loading } from './ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import { CustomerList, NewCustomer } from './pages/Customers'
import CustomerDetail from './pages/CustomerDetail'
import Transactions from './pages/Transactions'
import { Audit, UserAdmin } from './pages/Admin'

function Layout() {
  const { user, loading, logout } = useAuth(); const [open, setOpen] = useState(false); const loc = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  const items: [string, string, any][] = [['/', 'داشبورد', LayoutDashboard], ['/customers', 'مشتریان', Users], ['/transactions', 'تراکنش‌ها', ArrowLeftRight],
    ...(canEdit(user) ? [['/audit', 'گزارش حسابرسی', ScrollText], ['/users', 'مدیریت کاربران', ShieldCheck]] as [string, string, any][] : [])]
  return <div className="min-h-screen md:flex">
    <div className="md:hidden flex items-center justify-between bg-[#0b3825] p-3 text-white">
      <button onClick={() => setOpen(!open)} aria-label="منو" className="p-2"><Menu /></button><b className="text-[#F7F1E3]">صندوق طلا</b></div>
    <aside className={`${open ? 'block' : 'hidden'} md:block md:w-60 bg-gradient-to-b from-[#0b3825] to-[#072a1b] p-4 md:min-h-screen shrink-0 md:sticky md:top-0 md:h-screen`}>
      <div className="hidden md:block font-bold text-xl text-[#F7F1E3] px-3 pb-6">صندوق طلا</div>
      <nav className="flex flex-col gap-1">{items.map(([to, label, Icon]) =>
        <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 px-3 h-11 rounded-xl text-sm transition-all duration-200 ${isActive ? 'bg-[#F7F1E3] text-[#0b3825] font-semibold shadow-md' : 'text-[#CFE0D6] hover:bg-white/10 hover:-translate-x-1'}`}><Icon size={18} />{label}</NavLink>)}
        <button onClick={logout} className="flex items-center gap-3 px-3 h-11 rounded-xl text-sm text-[#CFE0D6] mt-4 transition hover:bg-white/10"><LogOut size={18} />خروج ({user.username})</button></nav>
    </aside>
    <main className="flex-1 p-4 md:p-8 min-w-0"><div key={loc.pathname} className="page-enter"><Outlet /></div></main></div>
}
export default function App() {
  return <Routes>
    <Route path="/login" element={<Login />} />
    <Route element={<Layout />}>
      <Route index element={<Dashboard />} /><Route path="customers" element={<CustomerList />} /><Route path="customers/new" element={<NewCustomer />} />
      <Route path="customers/:id" element={<CustomerDetail />} /><Route path="transactions" element={<Transactions />} />
      <Route path="audit" element={<Audit />} /><Route path="users" element={<UserAdmin />} /></Route>
    <Route path="*" element={<Navigate to="/" />} /></Routes>
}
