/**
 * Mở thẳng app ngân hàng trên điện thoại qua deeplink của VietQR (dl.vietqr.io).
 * Danh sách app lấy từ api.vietqr.io theo hệ điều hành; lỗi mạng thì dùng danh sách dự phòng.
 * Lưu ý: nhiều app chỉ mở lên chứ không tự điền người nhận — nên luôn copy STK trước khi mở.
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

function fallbackApps(os: MobileOs): BankApp[] {
  return FALLBACK.map(([appId, appName]) => ({
    appId,
    appName,
    appLogo: `https://cdn.vietqr.io/bank-app-icon/${appId}-${os}.webp`,
    deeplink: `https://dl.vietqr.io/pay?app=${appId}`,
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

/** Link mở app kèm thông tin chuyển khoản (app nào hỗ trợ sẽ tự điền). */
export function buildBankAppLink(
  app: BankApp,
  opts: { bin: string; accountNumber: string; amount?: number; description?: string },
): string {
  const params = new URLSearchParams();
  params.set("ba", `${opts.accountNumber.replace(/\s+/g, "")}@${opts.bin}`);
  if (opts.amount) params.set("am", String(Math.round(opts.amount)));
  if (opts.description) params.set("tn", opts.description);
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
