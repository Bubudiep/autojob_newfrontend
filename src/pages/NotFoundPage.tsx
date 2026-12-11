import { Link } from "react-router";

import { EmptyState } from "@/components/ui";

export default function NotFoundPage() {
  return <EmptyState title="Không tìm thấy trang" action={<Link className="text-primary" to="/">Về trang chủ</Link>} />;
}
