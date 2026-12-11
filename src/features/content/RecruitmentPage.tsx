import { LuMapPin, LuPhone } from "react-icons/lu";
import { useState } from "react";

import { api, useList, type Recruitment } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { ResourcePage } from "@/components/resource/ResourcePage";
import { Badge, Button, Card, EmptyState, Modal, PageHeader, Spinner } from "@/components/ui";

const LABELS: Record<string, string> = {
  official: "Chính thức", temporary: "Thời vụ", both: "Cả hai", production: "Sản xuất", qc: "QC",
  sitting: "Ngồi", standing: "Đứng", clean_room: "Phòng sạch", normal_room: "Phòng thường", male: "Nam", female: "Nữ",
};

function Rich({ html }: { html: string }) {
  // Nội dung do admin công ty nhập (editor) → hiển thị dạng text an toàn, giữ xuống dòng
  const text = html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "").trim();
  return text ? <p className="whitespace-pre-wrap text-sm text-foreground">{text}</p> : null;
}

function RecruitmentDetail({ r, onClose }: { r: Recruitment; onClose: () => void }) {
  const section = (title: string, html: string) =>
    html ? (
      <div>
        <h3 className="mb-1 text-sm font-semibold text-foreground">{title}</h3>
        <Rich html={html} />
      </div>
    ) : null;
  return (
    <Modal open onClose={onClose} title={r.company_name || "Tin tuyển dụng"} size="lg">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {r.employment_type && <Badge tone="indigo">{LABELS[r.employment_type]}</Badge>}
          {r.genders.map((g) => <Badge key={g}>{LABELS[g] ?? g}</Badge>)}
          {r.work_posture && <Badge>Tư thế: {LABELS[r.work_posture]}</Badge>}
          {r.environment && <Badge>Môi trường: {LABELS[r.environment]}</Badge>}
          {r.production_qc && <Badge>{LABELS[r.production_qc]}</Badge>}
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Lương cơ bản</dt><dd className="font-medium">{r.salary_base || "—"}</dd></div>
          <div><dt className="text-muted-foreground">Phụ cấp</dt><dd>{r.allowance || "—"}</dd></div>
          <div><dt className="text-muted-foreground">Phỏng vấn</dt><dd>{r.interview_time || "—"}</dd></div>
          <div><dt className="text-muted-foreground">Hạn tuyển</dt><dd>{r.recruitment_deadline || "—"}</dd></div>
        </dl>
        {section("Giới thiệu", r.introduction)}
        {section("Lương ngắn hạn", r.short_term_salary)}
        {section("Thưởng khác", r.bonus_other)}
        {section("Giấy tờ cần mang", r.documents)}
        {section("Lưu ý", r.notes)}
        <div className="flex flex-wrap gap-2">
          {r.admin_phone && <a href={`tel:${r.admin_phone}`}><Button variant="secondary" icon={<LuPhone className="size-4" />}>{r.admin_phone}</Button></a>}
          {r.map_url && <a href={r.map_url} target="_blank" rel="noreferrer"><Button variant="secondary" icon={<LuMapPin className="size-4" />}>Bản đồ</Button></a>}
        </div>
      </div>
    </Modal>
  );
}

export default function RecruitmentPage() {
  const { isAdmin } = useAuth();
  const [manage, setManage] = useState(false);
  const [open, setOpen] = useState<Recruitment | null>(null);
  const list = useList(api.recruitments, { is_active: true, page_size: 100 });

  if (manage && isAdmin) {
    return (
      <ResourcePage<Recruitment>
        title="Quản lý tin tuyển dụng"
        resource={api.recruitments}
        headerActions={<Button variant="secondary" onClick={() => setManage(false)}>Xem dạng bảng tin</Button>}
        columns={[
          { key: "company_name", header: "Công ty", render: (r) => <span className="font-medium">{r.company_name}</span> },
          { key: "area", header: "Khu vực" },
          { key: "salary_base", header: "Lương" },
          { key: "is_active", header: "Hiển thị", render: (r) => (r.is_active ? <Badge tone="green">Đang tuyển</Badge> : <Badge>Ẩn</Badge>) },
        ]}
        fields={[
          { name: "company_name", label: "Công ty / nhà máy", required: true },
          { name: "area", label: "Khu vực" },
          { name: "salary_base", label: "Lương cơ bản" },
          { name: "allowance", label: "Phụ cấp" },
          { name: "interview_time", label: "Thời gian phỏng vấn" },
          { name: "recruitment_deadline", label: "Hạn tuyển" },
          { name: "admin_phone", label: "SĐT liên hệ" },
          { name: "map_url", label: "Link bản đồ" },
          { name: "employment_type", label: "Loại hình", type: "select", options: [{ value: "official", label: "Chính thức" }, { value: "temporary", label: "Thời vụ" }] },
          { name: "is_active", label: "Đang tuyển", type: "checkbox" },
          { name: "introduction", label: "Giới thiệu", type: "textarea" },
          { name: "documents", label: "Giấy tờ cần mang", type: "textarea" },
          { name: "notes", label: "Lưu ý", type: "textarea" },
        ]}
        createDefaults={{ is_active: true }}
        canCreate canEdit canDelete
        createLabel="Đăng tin"
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Tin tuyển dụng"
        description="Các vị trí đang tuyển"
        actions={isAdmin && <Button variant="secondary" onClick={() => setManage(true)}>Quản lý tin</Button>}
      />
      {list.isLoading && <Spinner />}
      {list.data?.results.length === 0 && <EmptyState title="Chưa có tin tuyển dụng" />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.data?.results.map((r) => (
          <Card key={r.id} className="cursor-pointer p-4 transition hover:border-primary/50" >
            <button className="w-full text-left" onClick={() => setOpen(r)}>
              <p className="font-semibold text-foreground">{r.company_name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{r.area}</p>
              <p className="mt-3 text-sm"><span className="text-muted-foreground">Lương:</span> <span className="font-medium">{r.salary_base || "Thoả thuận"}</span></p>
              <div className="mt-3 flex flex-wrap gap-1">
                {r.employment_type && <Badge tone="indigo">{LABELS[r.employment_type]}</Badge>}
                {r.genders.map((g) => <Badge key={g}>{LABELS[g] ?? g}</Badge>)}
              </div>
            </button>
          </Card>
        ))}
      </div>
      {open && <RecruitmentDetail r={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
