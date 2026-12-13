/**
 * VietQR chuyển khoản (port từ newJob src/lib/vn-banks.ts + advances.tsx).
 * Ảnh QR do img.vietqr.io sinh — trình duyệt gửi STK, số tiền, nội dung sang dịch vụ đó.
 */
export type VnBank = { code: string; name: string; bin: string; qrName?: string };

export const VN_BANKS: VnBank[] = [
  { code: "VCB", name: "Vietcombank - NH TMCP Ngoại thương Việt Nam", bin: "970436" },
  { code: "ICB", name: "VietinBank - NH TMCP Công thương Việt Nam", bin: "970415" },
  { code: "BIDV", name: "BIDV - NH TMCP Đầu tư và Phát triển Việt Nam", bin: "970418" },
  { code: "VBA", name: "Agribank - NH Nông nghiệp và PT Nông thôn", bin: "970405" },
  { code: "TCB", name: "Techcombank - NH TMCP Kỹ thương Việt Nam", bin: "970407" },
  { code: "MB", name: "MB Bank - NH TMCP Quân đội", bin: "970422" },
  { code: "ACB", name: "ACB - NH TMCP Á Châu", bin: "970416" },
  { code: "VPB", name: "VPBank - NH TMCP Việt Nam Thịnh Vượng", bin: "970432" },
  { code: "STB", name: "Sacombank - NH TMCP Sài Gòn Thương Tín", bin: "970403" },
  { code: "TPB", name: "TPBank - NH TMCP Tiên Phong", bin: "970423" },
  { code: "SHB", name: "SHB - NH TMCP Sài Gòn - Hà Nội", bin: "970443" },
  { code: "HDB", name: "HDBank - NH TMCP Phát triển TP.HCM", bin: "970437" },
  { code: "VIB", name: "VIB - NH TMCP Quốc tế Việt Nam", bin: "970441" },
  { code: "MSB", name: "MSB - NH TMCP Hàng Hải Việt Nam", bin: "970426" },
  { code: "OCB", name: "OCB - NH TMCP Phương Đông", bin: "970448" },
  { code: "SEA", name: "SeABank - NH TMCP Đông Nam Á", bin: "970440" },
  { code: "LPB", name: "LPBank - NH TMCP Lộc Phát (LienVietPostBank)", bin: "970449" },
  { code: "EIB", name: "Eximbank - NH TMCP Xuất nhập khẩu Việt Nam", bin: "970431" },
  { code: "NAB", name: "NamABank - NH TMCP Nam Á", bin: "970428" },
  { code: "BAB", name: "BacABank - NH TMCP Bắc Á", bin: "970409" },
  { code: "ABB", name: "ABBank - NH TMCP An Bình", bin: "970425" },
  { code: "PVB", name: "PVcomBank - NH TMCP Đại Chúng Việt Nam", bin: "970412" },
  { code: "SGB", name: "Saigonbank - NH TMCP Sài Gòn Công Thương", bin: "970400" },
  { code: "KLB", name: "KienLongBank - NH TMCP Kiên Long", bin: "970452" },
  { code: "VAB", name: "VietABank - NH TMCP Việt Á", bin: "970427" },
  { code: "VBB", name: "Vietbank - NH TMCP Việt Nam Thương Tín", bin: "970433" },
  { code: "BVB", name: "BaoVietBank - NH TMCP Bảo Việt", bin: "970438" },
  { code: "NCB", name: "NCB - NH TMCP Quốc Dân", bin: "970419" },
  { code: "SCB", name: "SCB - NH TMCP Sài Gòn", bin: "970429" },
  { code: "DAB", name: "DongABank - NH TMCP Đông Á", bin: "970406" },
  { code: "PGB", name: "PGBank - NH TMCP Xăng dầu Petrolimex", bin: "970430" },
  { code: "VCCB", name: "VietCapitalBank - NH Bản Việt", bin: "970454" },
  { code: "CAKE", name: "Cake by VPBank", bin: "546034" },
  { code: "TIMO", name: "Timo", bin: "963388" },
  { code: "UB", name: "Ubank by VPBank", bin: "546035" },
  { code: "SCBVN", name: "Standard Chartered Việt Nam", bin: "970410" },
  { code: "HSBC", name: "HSBC Việt Nam", bin: "458761" },
  { code: "SHBVN", name: "Shinhan Bank Việt Nam", bin: "970424" },
  { code: "WRB", name: "Woori Bank Việt Nam", bin: "970457" },
  { code: "UOB", name: "UOB Việt Nam", bin: "970458" },
  { code: "PBVN", name: "Public Bank Việt Nam", bin: "970439" },
  { code: "CITI", name: "Citibank Việt Nam", bin: "533948" },
  { code: "IVB", name: "Indovina Bank", bin: "970434" },
  { code: "VRB", name: "Vietnam-Russia Joint Venture Bank (VRB)", bin: "970421" },
];

const normalizeBankKey = (value: string) =>
  removeVietnameseTone(value).toLowerCase().replace(/[^a-z0-9]/g, "");

/** Khớp mã ("VCB"), tên đầy đủ, hoặc tên ngắn trước dấu " - " ("Vietcombank"). */
export function findBank(input: string): VnBank | undefined {
  const key = normalizeBankKey(input);
  if (!key) return undefined;
  return (
    VN_BANKS.find((bank) => normalizeBankKey(bank.code) === key) ||
    VN_BANKS.find((bank) => normalizeBankKey(bank.name) === key) ||
    VN_BANKS.find((bank) => normalizeBankKey(bank.name.split(" - ")[0]) === key)
  );
}

export function getBankBin(bankName: string): string | undefined {
  return findBank(bankName)?.bin;
}

export function buildVietQrUrl(opts: {
  bankName: string;
  accountNumber: string;
  accountName?: string;
  amount?: number;
  description?: string;
}): string | null {
  const bin = getBankBin(opts.bankName);
  const account = opts.accountNumber.replace(/\s+/g, "");
  if (!bin || !account) return null;
  const params = new URLSearchParams();
  if (opts.amount) params.set("amount", String(Math.round(opts.amount)));
  if (opts.description) params.set("addInfo", opts.description);
  if (opts.accountName) params.set("accountName", opts.accountName);
  return `https://img.vietqr.io/image/${bin}-${encodeURIComponent(account)}-compact2.png?${params.toString()}`;
}

export const DEFAULT_TRANSFER_DESCRIPTION_TEMPLATE = "Giải ngân ứng + tên";

export function removeVietnameseTone(value: string) {
  return value
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** "Giải ngân ứng + tên" → "Giai ngan ung Nguyen Van A" (không dấu, như bản cũ). */
export function buildTransferDescription(template: string, fullName?: string) {
  const name = fullName?.trim() || "";
  const withName = template.replace(/\+\s*(?:tên|ten)/gi, name);
  const normalized = removeVietnameseTone(withName).replace(/\s+/g, " ").trim();
  return normalized || "Giai ngan ung";
}

/** Tên đầy đủ để gợi ý ô Ngân hàng (bản gốc lưu tên đầy đủ, resolveBankName). */
export const BANK_NAMES = VN_BANKS.map((b) => b.name);
