/** Giới hạn khớp backend (MAX_UPLOAD_MB / MAX_IMAGE_UPLOAD_MB / IMAGE_MAX_SIDE) — server vẫn kiểm tra lại. */
export const MAX_UPLOAD_MB = 20;
export const MAX_IMAGE_UPLOAD_MB = 15;
export const IMAGE_MAX_SIDE = 2048;

const BLOCKED_EXT = /\.(html?|xhtml|svgz?|js|mjs|php|exe|msi|bat|cmd|ps1|sh|jar|vbs|hta|apk|scr|dll)$/i;

/** Thu nhỏ ảnh chụp trước khi tải lên (như compressImage bản gốc): cạnh dài tối đa `maxSide`, JPEG.
 *  Giữ nguyên GIF, ảnh trong suốt (PNG/WEBP) và ảnh đã đủ nhỏ. Đỡ tốn 4G của NLĐ, tải lên nhanh hơn. */
export async function compressImage(file: File, maxSide = IMAGE_MAX_SIDE, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    if (file.type !== "image/jpeg" && hasTransparency(ctx, canvas.width, canvas.height)) {
      if (scale === 1) return file;
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      return png && png.size < file.size ? new File([png], file.name.replace(/\.\w+$/, "") + ".png", { type: "image/png" }) : file;
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || (blob.size >= file.size && scale === 1)) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function hasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const data = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < data.length; i += 4 * 16) if (data[i] < 255) return true;
  return false;
}

/** Kiểm tra nhanh trước khi gửi (đuôi nguy hiểm, dung lượng) → báo lỗi ngay, khỏi chờ tải lên. */
export function checkUpload(file: File) {
  if (BLOCKED_EXT.test(file.name)) throw new Error(`Không cho tải lên file ${file.name.split(".").pop()}.`);
  const image = file.type.startsWith("image/");
  const limit = image ? MAX_IMAGE_UPLOAD_MB : MAX_UPLOAD_MB;
  if (file.size > limit * 1024 * 1024) throw new Error(`${image ? "Ảnh" : "File"} "${file.name}" vượt quá ${limit} MB.`);
}

/** checkUpload + nén nếu là ảnh — dùng trước mọi lần gửi file lên server. */
export async function prepareUpload(file: File, maxSide = IMAGE_MAX_SIDE): Promise<File> {
  checkUpload(file);
  return compressImage(file, maxSide);
}
