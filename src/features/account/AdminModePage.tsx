import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { companyKey, revokeAndClear, saveTokens } from "@/auth/session";
import { ErrorBox } from "@/components/ui";
import { FullPageSpinner } from "@/components/ui/Spinner";
import { API_URL } from "@/lib/config";
import { hideSplash } from "@/lib/splash";

/**
 * /quan-tri-nen-tang#code=... — app admin/ mở trang này để quản trị nền tảng vào công ty ở chế độ quản trị.
 * Đổi mã dùng một lần lấy token ngắn hạn (chỉ dùng cho công ty đó), rồi vào trang chủ.
 */
export default function AdminModePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false); // StrictMode gọi effect 2 lần → mã chỉ đổi được 1 lần

  useEffect(hideSplash, []);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const code = new URLSearchParams(window.location.hash.slice(1)).get("code");
    window.history.replaceState(null, "", window.location.pathname); // xoá mã khỏi thanh địa chỉ
    if (!code) {
      setError("Thiếu mã vào công ty. Hãy mở lại từ trang quản trị nền tảng.");
      return;
    }
    (async () => {
      await revokeAndClear(); // bỏ phiên cũ của tab này (nếu có)
      qc.clear();
      const res = await fetch(`${API_URL}/api/public/admin-access/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.code ?? "Không vào được công ty.");
      saveTokens(data);
      companyKey.set(data.company_key);
      navigate("/", { replace: true });
    })().catch((e: Error) => setError(e.message));
  }, [navigate, qc]);

  if (!error) return <FullPageSpinner />;
  return (
    <div className="mx-auto mt-20 max-w-sm space-y-3 p-4">
      <ErrorBox error={error} />
      <Link to="/login" className="text-sm text-primary">Về trang đăng nhập</Link>
    </div>
  );
}
