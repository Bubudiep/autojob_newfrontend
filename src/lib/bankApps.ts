/**
 * Mở thẳng app ngân hàng trên điện thoại qua deeplink của VietQR (dl.vietqr.io).
 * Danh sách app lấy từ api.vietqr.io theo hệ điều hành; lỗi mạng thì dùng danh sách dự phòng.
 * Chỉ vài app tự điền người nhận / số tiền (autofill) — app khác chỉ mở lên, nên luôn copy STK trước.
 */
export type BankApp = { appId: string; appName: string; appLogo: string; deeplink: string; autofill?: number };

export type MobileOs = "android" | "ios";

export function mobileOs(): MobileOs | null {
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  // iPadOS 13+ tự xưng là Mac — nhận qua màn cảm ứng.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return null;
}

const FALLBACK: [string, string][] = [
  ["mb", "MB Bank"],
  ["vcb", "VCB Digibank"],
  ["tcb", "Techcombank Mobile"],
  ["icb", "VietinBank iPay"],
  ["bidv", "BIDV SmartBanking"],
  ["vba", "Agribank Plus"],
  ["acb", "ACB ONE"],
  ["vpb", "VPBank NEO"],
  ["tpb", "TPBank Mobile"],
  ["vib-2", "MyVIB"],
  ["shb", "SHB SAHA"],
  ["hdb", "HDBank"],
  ["ocb", "OCB OMNI"],
  ["seab", "SeAMobile"],
  ["lpb", "LPBank"],
  ["cake", "CAKE"],
  ["timo", "Timo"],
  ["eib", "Eximbank EDigi"],
];

const AUTOFILL = new Set(["mb", "icb", "bidv", "ocb", "acb"]);

function fallbackApps(os: MobileOs): BankApp[] {
  return FALLBACK.map(([appId, appName]) => ({
    appId,
    appName,
    appLogo: `https://cdn.vietqr.io/bank-app-icon/${appId}-${os}.webp`,
    deeplink: `https://dl.vietqr.io/pay?app=${appId}`,
    autofill: AUTOFILL.has(appId) ? 1 : 0,
  }));
}

const cache: Partial<Record<MobileOs, Promise<BankApp[]>>> = {};

export function loadBankApps(os: MobileOs): Promise<BankApp[]> {
  cache[os] ??= fetch(`https://api.vietqr.io/v2/${os}-app-deeplinks`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: { apps?: BankApp[] }) => {
      const apps = (d.apps || []).filter((a) => a.appId && a.deeplink?.startsWith("https://dl.vietqr.io/"));
      return apps.length ? apps : fallbackApps(os);
    })
    .catch(() => {
      delete cache[os]; // lần sau thử lại
      return fallbackApps(os);
    });
  return cache[os];
}

/** Mã ngân hàng mà dl.vietqr.io dùng trong `ba` (khác mã nội bộ ở vài ngân hàng). */
const VIETQR_CODE: Record<string, string> = {
  SEA: "seab", PVB: "pvcb", SGB: "sgicb", VBB: "vietbank", DAB: "dob",
  UB: "ubank", SCBVN: "scvn", WRB: "wvn", CITI: "citibank",
};

export function vietQrBankCode(code: string) {
  return VIETQR_CODE[code] ?? code.toLowerCase();
}

/**
 * Link mở app kèm thông tin chuyển khoản. Cần đủ ba/am/tn và `url` (trang quay về) thì
 * dl.vietqr.io mới chạy luồng tự điền; thiếu `url` nó chỉ mở app trống.
 * App tự điền được (theo VietQR): MB, VietinBank, BIDV, OCB, ACB — app khác chỉ mở lên.
 */
export function buildBankAppLink(
  app: BankApp,
  opts: { bankCode: string; accountNumber: string; amount?: number; description?: string; accountName?: string; returnUrl?: string },
): string {
  const params = new URLSearchParams();
  params.set("ba", `${opts.accountNumber.replace(/\s+/g, "")}@${vietQrBankCode(opts.bankCode)}`);
  if (opts.amount) params.set("am", String(Math.round(opts.amount)));
  params.set("tn", opts.description || "Chuyen khoan");
  if (opts.accountName) params.set("bn", opts.accountName);
  params.set("url", opts.returnUrl || window.location.href);
  return `${app.deeplink}${app.deeplink.includes("?") ? "&" : "?"}${params.toString()}`;
}

const LAST_KEY = "autojob.lastBankApp";

export function lastBankApp(): string | null {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}

export function rememberBankApp(appId: string) {
  try {
    localStorage.setItem(LAST_KEY, appId);
  } catch {
    /* chế độ ẩn danh */
  }
}
