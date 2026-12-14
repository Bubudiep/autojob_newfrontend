import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { LuBuilding2, LuEye, LuEyeOff, LuLockKeyhole, LuLogIn, LuShieldCheck, LuUser } from "react-icons/lu";
import { Navigate, useNavigate, useSearchParams } from "react-router";

import { hasSession, passwordLogin, remembered } from "@/auth/session";
import { Button, ErrorBox, Field, Input } from "@/components/ui";
import { applyBranding, type CompanyBranding } from "@/lib/branding";
import { API_URL } from "@/lib/config";
import { hideSplash } from "@/lib/splash";

type Branding = CompanyBranding & { code: string; primary_color: string };

const LAST_CODE = "autojob.last_company";
const ERRORS: Record<string, string> = {
  "no-company": "Tài khoản này không thuộc công ty nào (tài khoản quản trị nền tảng dùng trang admin).",
};

/**
 * Đăng nhập app công ty ngay trên trang này (không chuyển sang trang của backend) — bố cục như trang đăng nhập admin.
 * Gõ mã công ty → hiện tên, logo và màu của công ty (API công khai, không lộ company key).
 */
export default function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const saved = remembered();
  const [code, setCode] = useState(() => params.get("company") ?? saved?.company ?? localStorage.getItem(LAST_CODE) ?? "");
  const [username, setUsername] = useState(saved?.username ?? "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(!!saved);
  const [showPassword, setShowPassword] = useState(false);
  const [brand, setBrand] = useState<Branding | null>(null);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const error = params.get("error");

  useEffect(() => {
    const c = code.trim().toLowerCase();
    const apply = (b: Branding | null) => {
      setBrand(b);
      applyBranding(b);
    };
    if (c.length < 2) return apply(null);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`${API_URL}/api/public/companies/${encodeURIComponent(c)}/`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then(apply)
        .catch(() => undefined);
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [code]);

  // Màu của công ty ngay từ trang đăng nhập (theme đầy đủ áp sau khi đăng nhập, qua /api/workspace/)
  useEffect(() => {
    if (brand?.primary_color && /^#[0-9a-f]{6}$/i.test(brand.primary_color))
      document.documentElement.style.setProperty("--brand", brand.primary_color);
  }, [brand]);

  const redirecting = hasSession() && !error;
  useEffect(() => {
    if (!redirecting) hideSplash();
  }, [redirecting]);

  if (redirecting) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const c = code.trim().toLowerCase();
    setLoading(true);
    setFormError(null);
    try {
      await passwordLogin(c, username.trim(), password, remember);
      localStorage.setItem(LAST_CODE, c);
      await qc.invalidateQueries({ queryKey: ["me"] });
      navigate("/", { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  }

  const name = brand?.short_name || brand?.name || "AutoJob";
  const icon = "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400";

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-50 via-brand-50/40 to-slate-100 text-slate-900">
      <header className="flex h-16 w-full items-center bg-white px-4 shadow">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-600 text-white shadow-sm">
            {brand?.logo_url ? <img src={brand.logo_url} alt="" className="logo-fit bg-white p-1" /> : <LuBuilding2 size={18} />}
          </span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-base font-bold tracking-tight">{name}</div>
            <div className="truncate text-xs text-slate-500">{brand?.slogan || "Quản lý lao động, chấm công và tiền lương"}</div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-8">
        <div className="grid w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/60 md:grid-cols-12">
          <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 p-8 text-white md:col-span-5 md:flex">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                <LuBuilding2 size={13} /> {brand ? brand.name : "Cổng công ty"}
              </div>
              <h1 className="mt-5 text-2xl font-bold leading-snug">{brand?.slogan || "Không gian làm việc của công ty"}</h1>
              <p className="mt-3 line-clamp-6 whitespace-pre-line text-sm leading-relaxed text-white/85">
                {brand?.about || "Hồ sơ lao động, chấm công, bảng lương, tạm ứng và trao đổi với người lao động — ở một nơi."}
              </p>
            </div>
            <div className="space-y-2.5 rounded-2xl bg-white/10 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <LuShieldCheck size={14} /> Tài khoản do quản trị công ty cấp
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <LuLockKeyhole size={14} /> Nhập sai nhiều lần, tài khoản bị khoá tạm
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center p-7 sm:p-10 md:col-span-7">
            <div className="mx-auto w-full max-w-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-brand-600">Đăng nhập</div>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight">Chào mừng trở lại</h2>
              <p className="mt-1.5 text-sm text-slate-500">Nhập mã công ty và tài khoản được cấp để tiếp tục.</p>
              <form onSubmit={submit} className="mt-6 space-y-3.5">
                {(formError || error) && <ErrorBox error={formError ?? ERRORS[error!] ?? error} />}
                <Field label="Mã công ty" hint={brand ? `Công ty: ${brand.name}` : "Hỏi quản trị công ty nếu chưa biết mã"}>
                  <div className="relative">
                    <LuBuilding2 className={icon} />
                    <Input
                      className="h-10 pl-9 text-base"
                      name="company"
                      autoComplete="organization"
                      autoCapitalize="none"
                      autoFocus={!code}
                      required
                      placeholder="vd: hoang-long"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Tên đăng nhập">
                  <div className="relative">
                    <LuUser className={icon} />
                    <Input
                      className="h-10 pl-9 text-base"
                      name="username"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoFocus={!!code && !username}
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Mật khẩu">
                  <div className="relative">
                    <LuLockKeyhole className={icon} />
                    <Input
                      className="h-10 px-9 text-base"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      autoFocus={!!code && !!username}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? <LuEyeOff className="size-4" /> : <LuEye className="size-4" />}
                    </button>
                  </div>
                </Field>
                <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="size-4 rounded border-slate-300 accent-brand-600"
                  />
                  Ghi nhớ đăng nhập trên máy này
                </label>
                <Button type="submit" className="!mt-5 h-10 w-full text-base" icon={<LuLogIn />} loading={loading}>
                  Đăng nhập
                </Button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
