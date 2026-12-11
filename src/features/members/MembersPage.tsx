import { api, type Member } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Badge } from "@/components/ui";
import { ROLE_LABEL, RoleBadge } from "@/components/ui/status";
import { dateTime } from "@/lib/format";

const ROLES = (["admin", "staff", "worker"] as const).map((r) => ({ value: r, label: ROLE_LABEL[r] }));

/** Tài khoản nhân viên trong công ty. Username chỉ cần duy nhất trong công ty. Xoá = khoá tài khoản. */
export default function MembersPage() {
  const { me, isAdmin } = useAuth();
  return (
    <ResourcePage<Member>
      title="Tài khoản"
      description={`Đăng nhập bằng mã công ty "${me?.company?.code}" + tên đăng nhập`}
      resource={api.members}
      defaultOrdering="username"
      searchPlaceholder="Tìm tên đăng nhập, họ tên, SĐT…"
      filters={[
        { name: "role", label: "Vai trò", options: ROLES },
        { name: "is_active", label: "Trạng thái", options: [{ value: "true", label: "Đang hoạt động" }, { value: "false", label: "Đã khoá" }] },
      ]}
      columns={[
        { key: "username", header: "Tên đăng nhập", sortable: true, render: (m) => <span className="font-mono font-medium">{m.username}</span> },
        { key: "full_name", header: "Họ tên", sortable: true },
        { key: "phone", header: "SĐT" },
        { key: "role", header: "Vai trò", render: (m) => <RoleBadge role={m.role} /> },
        { key: "is_active", header: "Trạng thái", render: (m) => (
          <div className="flex gap-1">
            {m.is_active ? <Badge tone="green">Hoạt động</Badge> : <Badge tone="red">Đã khoá</Badge>}
            {m.must_change_password && <Badge tone="amber">Chờ đổi MK</Badge>}
          </div>
        ) },
        { key: "last_login", header: "Đăng nhập gần nhất", sortable: true, render: (m) => dateTime(m.last_login) },
      ]}
      fields={[
        { name: "username", label: "Tên đăng nhập", required: true, only: "create", hint: "Chữ thường, số, . _ -" },
        { name: "password", label: "Mật khẩu", type: "password", required: true, only: "create" },
        { name: "full_name", label: "Họ tên" },
        { name: "role", label: "Vai trò", type: "select", options: ROLES, required: true },
        { name: "phone", label: "Số điện thoại" },
        { name: "email", label: "Email", type: "email" },
        { name: "is_active", label: "Đang hoạt động", type: "checkbox" },
        { name: "must_change_password", label: "Bắt đổi mật khẩu khi đăng nhập", type: "checkbox" },
      ]}
      createDefaults={{ role: "staff", is_active: true, must_change_password: true }}
      canCreate={isAdmin}
      canEdit={(m) => isAdmin && m.role !== "owner"}
      canDelete={(m) => isAdmin && m.role !== "owner" && m.id !== me?.id && m.is_active}
      createLabel="Thêm tài khoản"
    />
  );
}
