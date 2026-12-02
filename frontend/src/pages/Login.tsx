import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth";
import { errText } from "../api";
import { cx, Err } from "../ui";
const schema = z.object({
  username: z.string().min(1, "نام کاربری را وارد کنید"),
  password: z.string().min(1, "رمز عبور را وارد کنید"),
});
export default function Login() {
  const { user, login } = useAuth();
  const [err, setErr] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/" replace />;
  const submit = async (v: z.infer<typeof schema>) => {
    try {
      await login(v.username, v.password);
    } catch (e) {
      setErr(
        (e as any).response?.status === 401
          ? "نام کاربری یا رمز عبور اشتباه است."
          : errText(e)
      );
    }
  };
  return (
    <div className="login-bg min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <i className="blob b1" />
      <i className="blob b2" />
      <form
        className="rise relative w-full max-w-sm rounded-3xl bg-white/95 backdrop-blur p-7 shadow-2xl flex flex-col gap-3"
        onSubmit={handleSubmit(submit)}
      >
        <div className="text-center">
          <div className="mx-auto mb-3 h-16 w-16 rounded-2xl bg-[#F7F1E3] flex items-center justify-center p-2">
            <img
              src="/logo.png"
              alt="لوگوی صندوق طلا"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-xl font-bold">ورود به صندوق طلا</h1>
          <p className="text-xs text-[#5B6B61] mt-1">
            لطفاً اطلاعات حساب خود را وارد کنید
          </p>
        </div>
        <Err m={err} />
        <label className={cx.label}>
          نام کاربری
          <input
            className={cx.input}
            autoComplete="username"
            {...register("username")}
          />
          <span className="text-red-700 text-xs">{errors.username?.message}</span>
        </label>
        <label className={cx.label}>
          رمز عبور
          <input
            className={cx.input}
            type="password"
            autoComplete="current-password"
            {...register("password")}
          />
          <span className="text-red-700 text-xs">{errors.password?.message}</span>
        </label>
        <button className={cx.btn} disabled={isSubmitting}>
          ورود
        </button>
      </form>
    </div>
  );
}
