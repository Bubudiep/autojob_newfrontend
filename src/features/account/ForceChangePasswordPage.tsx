import { useEffect } from "react";
import { useNavigate } from "react-router";

import { useAuth } from "@/auth/AuthProvider";
import { Button, Card } from "@/components/ui";
import { hideSplash } from "@/lib/splash";

import { ChangePasswordForm } from "./ChangePasswordForm";

/** Tài khoản mới tạo / mật khẩu tạm (must_change_password) phải đổi trước khi dùng. */
export default function ForceChangePasswordPage() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  useEffect(hideSplash, []);
  return (
    <div className="grid min-h-screen place-items-center bg-muted p-4">
      <Card className="w-full max-w-sm p-6">
        <h1 className="text-lg font-semibold">Đổi mật khẩu</h1>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">
          Xin chào {me?.full_name || me?.username}, vui lòng đặt mật khẩu mới trước khi tiếp tục.
        </p>
        <ChangePasswordForm requireOld={false} onDone={() => navigate("/", { replace: true })} />
        <Button variant="ghost" className="mt-3 w-full" onClick={() => void logout()}>Đăng xuất</Button>
      </Card>
    </div>
  );
}
