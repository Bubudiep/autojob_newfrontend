import type { IconType } from "react-icons";
import {
  LuBadgeCheck,
  LuBell,
  LuBookOpen,
  LuBriefcase,
  LuBuilding2,
  LuCalendar,
  LuCalendarCheck,
  LuChartBar,
  LuChartPie,
  LuCircleUser,
  LuClipboardCheck,
  LuClipboardList,
  LuClock,
  LuFactory,
  LuFileText,
  LuFolderOpen,
  LuGauge,
  LuHandCoins,
  LuHeadset,
  LuHistory,
  LuLayoutDashboard,
  LuLayoutGrid,
  LuListTodo,
  LuMail,
  LuMap,
  LuMegaphone,
  LuMessageSquare,
  LuMessageSquareWarning,
  LuNotebookPen,
  LuPackage,
  LuPiggyBank,
  LuQrCode,
  LuReceipt,
  LuScrollText,
  LuSettings,
  LuShieldCheck,
  LuSquare,
  LuTruck,
  LuUserCog,
  LuUserPlus,
  LuUsers,
  LuWallet,
} from "react-icons/lu";

/**
 * Icon chọn được cho app (admin lưu tên, vd "LuUsers"). Danh sách giống admin/src/lib/appIcons.ts —
 * thêm icon thì thêm ở cả hai nơi. Tên lạ → ô vuông.
 */
export const APP_ICONS: Record<string, IconType> = {
  LuBadgeCheck, LuBell, LuBookOpen, LuBriefcase, LuBuilding2, LuCalendar, LuCalendarCheck, LuChartBar, LuChartPie,
  LuCircleUser, LuClipboardCheck, LuClipboardList, LuClock, LuFactory, LuFileText, LuFolderOpen, LuGauge, LuHandCoins,
  LuHeadset, LuHistory, LuLayoutDashboard, LuLayoutGrid, LuListTodo, LuMail, LuMap, LuMegaphone, LuMessageSquare,
  LuMessageSquareWarning, LuNotebookPen, LuPackage, LuPiggyBank, LuQrCode, LuReceipt, LuScrollText, LuSettings,
  LuShieldCheck, LuTruck, LuUserCog, LuUserPlus, LuUsers, LuWallet,
};

export const appIcon = (name: string | null | undefined): IconType => (name && APP_ICONS[name]) || LuSquare;
