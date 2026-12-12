import ArrowDownLeftIcon from "lucide-react-native/icons/arrow-down-left";
import ArrowLeftIcon from "lucide-react-native/icons/arrow-left";
import ArrowLeftRightIcon from "lucide-react-native/icons/arrow-left-right";
import ArrowRightIcon from "lucide-react-native/icons/arrow-right";
import ArrowUpIcon from "lucide-react-native/icons/arrow-up";
import ArrowUpDownIcon from "lucide-react-native/icons/arrow-up-down";
import ArrowUpRightIcon from "lucide-react-native/icons/arrow-up-right";
import AudioLinesIcon from "lucide-react-native/icons/audio-lines";
import BanknoteIcon from "lucide-react-native/icons/banknote";
import BellIcon from "lucide-react-native/icons/bell";
import BellRingIcon from "lucide-react-native/icons/bell-ring";
import BotIcon from "lucide-react-native/icons/bot";
import BracesIcon from "lucide-react-native/icons/braces";
import CalendarIcon from "lucide-react-native/icons/calendar";
import CalendarSyncIcon from "lucide-react-native/icons/calendar-sync";
import CameraIcon from "lucide-react-native/icons/camera";
import CarIcon from "lucide-react-native/icons/car";
import ChartLineIcon from "lucide-react-native/icons/chart-line";
import ChartPieIcon from "lucide-react-native/icons/chart-pie";
import CheckIcon from "lucide-react-native/icons/check";
import ChevronDownIcon from "lucide-react-native/icons/chevron-down";
import ChevronLeftIcon from "lucide-react-native/icons/chevron-left";
import ChevronRightIcon from "lucide-react-native/icons/chevron-right";
import ChevronUpIcon from "lucide-react-native/icons/chevron-up";
import CircleQuestionMarkIcon from "lucide-react-native/icons/circle-question-mark";
import ClockIcon from "lucide-react-native/icons/clock";
import CoffeeIcon from "lucide-react-native/icons/coffee";
import CopyIcon from "lucide-react-native/icons/copy";
import CreditCardIcon from "lucide-react-native/icons/credit-card";
import DatabaseBackupIcon from "lucide-react-native/icons/database-backup";
import DeleteIcon from "lucide-react-native/icons/delete";
import EllipsisVerticalIcon from "lucide-react-native/icons/ellipsis-vertical";
import EyeIcon from "lucide-react-native/icons/eye";
import EyeOffIcon from "lucide-react-native/icons/eye-off";
import FileSpreadsheetIcon from "lucide-react-native/icons/file-spreadsheet";
import FingerprintPatternIcon from "lucide-react-native/icons/fingerprint-pattern";
import FlaskConicalIcon from "lucide-react-native/icons/flask-conical";
import FolderArchiveIcon from "lucide-react-native/icons/folder-archive";
import GripIcon from "lucide-react-native/icons/grip";
import HistoryIcon from "lucide-react-native/icons/history";
import HouseIcon from "lucide-react-native/icons/house";
import ImagesIcon from "lucide-react-native/icons/images";
import InfoIcon from "lucide-react-native/icons/info";
import LandmarkIcon from "lucide-react-native/icons/landmark";
import LanguagesIcon from "lucide-react-native/icons/languages";
import ListFilterIcon from "lucide-react-native/icons/list-filter";
import LockIcon from "lucide-react-native/icons/lock";
import LockOpenIcon from "lucide-react-native/icons/lock-open";
import MapPinIcon from "lucide-react-native/icons/map-pin";
import MenuIcon from "lucide-react-native/icons/menu";
import MessageCircleIcon from "lucide-react-native/icons/message-circle";
import MicIcon from "lucide-react-native/icons/mic";
import MoonIcon from "lucide-react-native/icons/moon";
import NfcIcon from "lucide-react-native/icons/nfc";
import NotebookPenIcon from "lucide-react-native/icons/notebook-pen";
import PaintbrushIcon from "lucide-react-native/icons/paintbrush";
import PencilIcon from "lucide-react-native/icons/pencil";
import PiggyBankIcon from "lucide-react-native/icons/piggy-bank";
import PinIcon from "lucide-react-native/icons/pin";
import PinOffIcon from "lucide-react-native/icons/pin-off";
import PlusIcon from "lucide-react-native/icons/plus";
import ReceiptTextIcon from "lucide-react-native/icons/receipt-text";
import SaveIcon from "lucide-react-native/icons/save";
import ScanFaceIcon from "lucide-react-native/icons/scan-face";
import SearchIcon from "lucide-react-native/icons/search";
import SearchXIcon from "lucide-react-native/icons/search-x";
import SendHorizontalIcon from "lucide-react-native/icons/send-horizontal";
import SettingsIcon from "lucide-react-native/icons/settings";
import ShieldCheckIcon from "lucide-react-native/icons/shield-check";
import ShoppingBagIcon from "lucide-react-native/icons/shopping-bag";
import SlidersHorizontalIcon from "lucide-react-native/icons/sliders-horizontal";
import SquareIcon from "lucide-react-native/icons/square";
import SquarePenIcon from "lucide-react-native/icons/square-pen";
import TagIcon from "lucide-react-native/icons/tag";
import TextIcon from "lucide-react-native/icons/text";
import Trash2Icon from "lucide-react-native/icons/trash-2";
import TrendingDownIcon from "lucide-react-native/icons/trending-down";
import TrendingUpIcon from "lucide-react-native/icons/trending-up";
import TriangleAlertIcon from "lucide-react-native/icons/triangle-alert";
import TrophyIcon from "lucide-react-native/icons/trophy";
import UserIcon from "lucide-react-native/icons/user";
import UserCogIcon from "lucide-react-native/icons/user-cog";
import UtensilsIcon from "lucide-react-native/icons/utensils";
import WalletIcon from "lucide-react-native/icons/wallet";
import XIcon from "lucide-react-native/icons/x";
import type { StyleProp, ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { useAppLocalization } from "@/localization/localization-provider";
import { useAppThemeColors } from "@/shared/theme/app-theme";

/**
 * Interface icons: Lucide strokes, one import per icon so the bundle carries
 * only these. Records keep the glyph the person picked (`RecordIcon`).
 */
const icons = {
  account: UserIcon,
  "account-cog": UserCogIcon,
  "arrow-bottom-left": ArrowDownLeftIcon,
  "arrow-left": ArrowLeftIcon,
  "arrow-upward": ArrowUpIcon,
  "chat-bubble": MessageCircleIcon,
  "graphic-eq": AudioLinesIcon,
  "mic-bold": MicIcon,
  stop: SquareIcon,
  "arrow-top-right": ArrowUpRightIcon,
  calendar: CalendarIcon,
  bank: LandmarkIcon,
  backup: DatabaseBackupIcon,
  bell: BellIcon,
  camera: CameraIcon,
  car: CarIcon,
  cash: BanknoteIcon,
  "chart-donut-variant": ChartPieIcon,
  check: CheckIcon,
  "chevron-right": ChevronRightIcon,
  "chevron-up": ChevronUpIcon,
  clock: ClockIcon,
  close: XIcon,
  "code-json": BracesIcon,
  coffee: CoffeeIcon,
  copy: CopyIcon,
  cog: SettingsIcon,
  "credit-card": CreditCardIcon,
  "credit-card-chip": CreditCardIcon,
  "credit-card-plus": PlusIcon,
  "currency-exchange": ArrowLeftRightIcon,
  "currency-usd": BanknoteIcon,
  "database-import": DatabaseBackupIcon,
  delete: Trash2Icon,
  experiment: FlaskConicalIcon,
  eye: EyeIcon,
  "eye-off": EyeOffIcon,
  "file-delimited": FileSpreadsheetIcon,
  filter: ListFilterIcon,
  "folder-zip": FolderArchiveIcon,
  food: UtensilsIcon,
  "format-paint": PaintbrushIcon,
  help: CircleQuestionMarkIcon,
  history: HistoryIcon,
  "more-vert": EllipsisVerticalIcon,
  pin: PinIcon,
  "pin-off": PinOffIcon,
  home: HouseIcon,
  "home-variant": HouseIcon,
  magnify: SearchIcon,
  mic: MicIcon,
  "magnify-close": SearchXIcon,
  "map-marker": MapPinIcon,
  menu: MenuIcon,
  notes: TextIcon,
  nfc: NfcIcon,
  "notifications-active": BellRingIcon,
  "new-chat": SquarePenIcon,
  pencil: PencilIcon,
  "photo-library": ImagesIcon,
  "piggy-bank": PiggyBankIcon,
  backspace: DeleteIcon,
  dialpad: GripIcon,
  "edit-note": NotebookPenIcon,
  "event-repeat": CalendarSyncIcon,
  face: ScanFaceIcon,
  fingerprint: FingerprintPatternIcon,
  lock: LockIcon,
  "lock-open": LockOpenIcon,
  "query-stats": ChartLineIcon,
  receipt: ReceiptTextIcon,
  plus: PlusIcon,
  "plus-thick": PlusIcon,
  save: SaveIcon,
  send: SendHorizontalIcon,
  "shield-check": ShieldCheckIcon,
  sort: ArrowUpDownIcon,
  shopping: ShoppingBagIcon,
  "smart-toy": BotIcon,
  "swap-horizontal": ArrowLeftRightIcon,
  tag: TagIcon,
  "trending-down": TrendingDownIcon,
  "trending-up": TrendingUpIcon,
  translate: LanguagesIcon,
  trophy: TrophyIcon,
  tune: SlidersHorizontalIcon,
  wallet: WalletIcon,
  "weather-night": MoonIcon,
  warning: TriangleAlertIcon,
  info: InfoIcon,
  "chevron-left": ChevronLeftIcon,
  "chevron-down": ChevronDownIcon,
  "arrow-right": ArrowRightIcon,
} as const satisfies Record<string, LucideIcon>;

export type FilledIconName = keyof typeof icons;

const rtlIcons: Partial<Record<FilledIconName, LucideIcon>> = {
  "arrow-left": ArrowRightIcon,
  "arrow-right": ArrowLeftIcon,
  "chevron-right": ChevronLeftIcon,
  "chevron-left": ChevronRightIcon,
};

type FilledIconProps = {
  color?: string;
  name: FilledIconName;
  size?: number;
  style?: StyleProp<ViewStyle>;
  tone?:
    | "accent"
    | "accent-foreground"
    | "danger"
    | "foreground"
    | "muted"
    | "success"
    | "warning";
  /** 600 draws a heavier stroke, for icons on solid fills. */
  weight?: 400 | 600;
};

export function FilledIcon({
  color,
  name,
  size = 20,
  style,
  tone = "foreground",
  weight = 400,
}: FilledIconProps) {
  const { isRTL } = useAppLocalization();
  const theme = useAppThemeColors();
  const Icon = (isRTL && rtlIcons[name]) || icons[name];
  const ink =
    color ?? (tone === "accent-foreground" ? theme.accentForeground : theme[tone]);

  return (
    <Icon
      color={ink}
      size={size}
      strokeWidth={weight === 600 ? 2.4 : 1.9}
      style={style}
    />
  );
}
