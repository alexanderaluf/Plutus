import { AccountBalanceFill } from "@material-symbols-svg/react-native/rounded/icons/account-balance";
import { AccountBalanceWalletFill } from "@material-symbols-svg/react-native/rounded/icons/account-balance-wallet";
import { BackupFill } from "@material-symbols-svg/react-native/rounded/icons/backup";
import { CameraFill } from "@material-symbols-svg/react-native/rounded/icons/camera";
import { CreditCardFill } from "@material-symbols-svg/react-native/rounded/icons/credit-card";
import { CurrencyExchangeFill } from "@material-symbols-svg/react-native/rounded/icons/currency-exchange";
import { DarkModeFill } from "@material-symbols-svg/react-native/rounded/icons/dark-mode";
import { DirectionsCarFill } from "@material-symbols-svg/react-native/rounded/icons/directions-car";
import { ExperimentFill } from "@material-symbols-svg/react-native/rounded/icons/experiment";
import { FormatPaintFill } from "@material-symbols-svg/react-native/rounded/icons/format-paint";
import { HelpFill } from "@material-symbols-svg/react-native/rounded/icons/help";
import { HomeFill } from "@material-symbols-svg/react-native/rounded/icons/home";
import { LocalCafeFill } from "@material-symbols-svg/react-native/rounded/icons/local-cafe";
import { NotificationsFill } from "@material-symbols-svg/react-native/rounded/icons/notifications";
import { PaymentsFill } from "@material-symbols-svg/react-native/rounded/icons/payments";
import { PersonFill } from "@material-symbols-svg/react-native/rounded/icons/person";
import { PhotoLibraryFill } from "@material-symbols-svg/react-native/rounded/icons/photo-library";
import { RestaurantFill } from "@material-symbols-svg/react-native/rounded/icons/restaurant";
import { SavingsFill } from "@material-symbols-svg/react-native/rounded/icons/savings";
import { ScheduleFill } from "@material-symbols-svg/react-native/rounded/icons/schedule";
import { SellFill } from "@material-symbols-svg/react-native/rounded/icons/sell";
import { ShoppingBagFill } from "@material-symbols-svg/react-native/rounded/icons/shopping-bag";
import { TrendingUpFill } from "@material-symbols-svg/react-native/rounded/icons/trending-up";
import { TrophyFill } from "@material-symbols-svg/react-native/rounded/icons/trophy";
import { VerifiedUserFill } from "@material-symbols-svg/react-native/rounded/icons/verified-user";
import type {
  IconProps,
  MaterialSymbolsComponent,
} from "@material-symbols-svg/react-native";

/**
 * Filled glyphs for icons people picked for their own records (accounts,
 * categories, budgets). The interface itself uses `FilledIcon` (Lucide).
 */
const icons = {
  bank: AccountBalanceFill,
  "credit-card": CreditCardFill,
  cash: PaymentsFill,
  wallet: AccountBalanceWalletFill,
  "piggy-bank": SavingsFill,
  "currency-exchange": CurrencyExchangeFill,
  bell: NotificationsFill,
  clock: ScheduleFill,
  home: HomeFill,
  food: RestaurantFill,
  coffee: LocalCafeFill,
  shopping: ShoppingBagFill,
  car: DirectionsCarFill,
  camera: CameraFill,
  "photo-library": PhotoLibraryFill,
  "format-paint": FormatPaintFill,
  "weather-night": DarkModeFill,
  experiment: ExperimentFill,
  "trending-up": TrendingUpFill,
  "shield-check": VerifiedUserFill,
  trophy: TrophyFill,
  help: HelpFill,
  account: PersonFill,
  backup: BackupFill,
  tag: SellFill,
} as const satisfies Record<string, MaterialSymbolsComponent>;

export type RecordGlyphName = keyof typeof icons;

export function RecordGlyph({
  name,
  ...props
}: IconProps & { name: RecordGlyphName }) {
  const Icon = icons[name];
  return <Icon {...props} />;
}
