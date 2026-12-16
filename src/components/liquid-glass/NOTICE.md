# Liquid Glass (bên ngoài, chép nguyên văn)

Nguồn: registry shadcn `https://liquidglass.onemorethink.dev/r/liquid-glass.json` ("Liquid Glass (everything)"),
mã gốc https://github.com/bilalgursen/liquid-glass — giấy phép MIT (ghi ở đầu từng file).
Cần `@ui-sdk/core` + `@ui-sdk/react` 0.1.0-beta.13 (Apache-2.0, vercel-labs/ui), đã ghim đúng bản trong package.json.

Không sửa các file ở đây: tác giả yêu cầu giữ nguyên shader / hằng số. Tuỳ biến qua props và class.
Thư mục bị loại khỏi ESLint. Dùng ở giao diện `glass` (gói Cao cấp / Siêu cấp): `Stat`, `Tabs` trong
`src/components/ui/index.tsx`, tải lười nên công ty dùng giao diện thường không phải tải.
Cập nhật: tải lại file JSON trên, giải nén mục `files` đè vào thư mục này.
