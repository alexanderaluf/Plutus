import {
  BottomSheetScrollView,
  BottomSheet,
} from "@/shared/ui/app-bottom-sheet";
import { haptics } from "@/shared/lib/haptics";
import { listOrderSignature } from "@/shared/lib/list-order";
import { useRouter } from "expo-router";
import { useThemeColor } from "heroui-native";
import { Button } from "@/shared/ui/clerk/button";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Platform,
  I18nManager,
  Image,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useBottomSheetSpringConfigs } from "@gorhom/bottom-sheet";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  deleteAttachment,
  getAttachmentFile,
} from "@/data/attachments/attachment-store";
import { useLocalData } from "@/data/local-data-provider";
import { deleteTransaction } from "@/data/model/transaction-record";
import { selectAccounts } from "@/data/selectors/document-selectors";
import { selectRecurringTransactionSnapshot } from "@/data/selectors/recurring-selectors";
import { selectTransactionEntry } from "@/data/selectors/transaction-selectors";
import { useProfiles } from "@/features/profile/profile-provider";
import type { Transaction } from "@/features/home/types";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppDate } from "@/shared/lib/use-app-date";
import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { AppBottomSheetPortal } from "@/shared/ui/app-bottom-sheet-portal";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { ClerkShellCard, Keycap, RecordTile } from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";
import { RecordIcon } from "@/shared/ui/record-icon";
import {
  useBottomSheetInitialPositionFix,
  type SheetPositionHandle,
} from "@/shared/ui/use-bottom-sheet-initial-position-fix";
import {
  RecurringPaymentSnapshot,
  type SheetDirection,
} from "./recurring-payment-snapshot";

const TABULAR = { fontVariant: ["tabular-nums" as const] };
const CONTINUOUS = { borderCurve: "continuous" as const };
/** Edits within this window of creation are the same save, not an edit. */
const EDIT_THRESHOLD_MS = 60_000;

/**
 * The sheet renders in a portal that does not inherit the app's direction, so
 * rows and text mirror explicitly from the active language — exactly once,
 * whatever the native layout direction is.
 */
/** Details ⇄ delete confirmation (≈0.77 s each way; see switchContent). */
// The resize carries the whole transition; the old content fades out during
// its first half and the new content fades in during its landing.
const CONTENT_FADE_OUT_MS = 280;
const SHEET_RESIZE_MS = 700;
const CONTENT_FADE_IN_MS = 150;
/**
 * Android resizes the sheet with the same motion iOS uses for sheet detents:
 * a critically damped spring (no overshoot) that starts briskly and glides to
 * rest. `duration` is perceptual; the full settle takes about 1.5× as long,
 * which matches SHEET_RESIZE_MS. iOS animates its native sheet itself. The
 * new content starts fading in during that glide, CONTENT_OVERLAP_MS before
 * the resize ends, so it arrives as the sheet settles.
 */
const SHEET_RESIZE_SPRING = {
  duration: 450,
  dampingRatio: 1,
  overshootClamping: true,
} as const;
const CONTENT_OVERLAP_MS = 400;
/**
 * The resize starts one frame after the fade-out: iOS must first offer both
 * detents before it can animate from one to the other.
 */
const SHEET_RESIZE_DELAY_MS = 16;

const IS_ANDROID = Platform.OS === "android";
const DELETE_INDEX = 0;
const DETAILS_INDEX = 1;
/** Gorhom's drag handle above the content. */
const SHEET_HANDLE_HEIGHT = 28;
/** Short (delete confirmation) and tall (details) sizes, ascending. */
const SHEET_SNAP_POINTS = ["38%", "85%"];

type GorhomSheet = SheetPositionHandle & {
  snapToIndex: (index: number, animationConfigs?: object) => void;
};

/**
 * Snap points for the two contents without ever changing the sheet's own
 * height mid-transition:
 * - Android (Gorhom) sizes its container to the largest snap point, so
 *   swapping "85%" for "38%" shrank the container at once while it was still
 *   positioned high: an empty sheet floated mid-screen, then slid down. Both
 *   sizes therefore stay registered and the sheet slides between them.
 * - iOS (SwiftUI detents) only animates a change of the selected detent, not
 *   a replaced detent set. Both detents are offered during the transition and
 *   the selection moves; otherwise only the current one, so the user cannot
 *   drag between sizes.
 */
function sheetSize(fitsDelete: boolean, transitioning: boolean) {
  if (IS_ANDROID) return { snapPoints: SHEET_SNAP_POINTS, index: DETAILS_INDEX };
  if (transitioning)
    return {
      snapPoints: SHEET_SNAP_POINTS,
      index: fitsDelete ? DELETE_INDEX : DETAILS_INDEX,
    };
  return {
    snapPoints: [SHEET_SNAP_POINTS[fitsDelete ? DELETE_INDEX : DETAILS_INDEX]],
    index: 0,
  };
}

/**
 * Button labels stay on one line at every screen size and language: the text
 * scales down (to 70%) instead of wrapping under its icon.
 */
const ONE_LINE_LABEL = {
  numberOfLines: 1,
  adjustsFontSizeToFit: true,
  minimumFontScale: 0.7,
} as const;

function useSheetDirection() {
  const { i18n } = useTranslation();
  const isRTL = i18n.dir(i18n.resolvedLanguage ?? i18n.language) === "rtl";
  const flip = isRTL !== I18nManager.isRTL;

  return {
    nativeDirection: I18nManager.isRTL ? ("rtl" as const) : ("ltr" as const),
    writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    row: (flip ? "row-reverse" : "row") as "row" | "row-reverse",
    start: (flip ? "right" : "left") as "left" | "right",
    end: (flip ? "left" : "right") as "left" | "right",
  };
}

function textTime(value: unknown) {
  const time = typeof value === "string" ? new Date(value).getTime() : NaN;
  return Number.isFinite(time) ? time : null;
}

/** A titled group: a quiet label above a rounded card. */
function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { start, writingDirection } = useSheetDirection();
  return (
    <View className="gap-2">
      <Text
        accessibilityRole="header"
        className="px-1"
        style={{ textAlign: start, writingDirection }}
        tone="secondary"
        variant="overline"
      >
        {title}
      </Text>
      <View
        className="gap-3 rounded-2xl border border-border bg-surface p-3.5"
        style={CONTINUOUS}
      >
        {children}
      </View>
    </View>
  );
}

/** Tinted icon square used by every row of the sheet. */
function RowIcon({
  icon,
  color,
  record,
}: {
  icon?: FilledIconName;
  color: string;
  record?: { name: string; pathData: string | null };
}) {
  return record ? (
    <RecordTile color={color} size={38}>
      <RecordIcon
        color={color}
        name={record.name}
        pathData={record.pathData}
        size={18}
      />
    </RecordTile>
  ) : (
    <Keycap icon={icon ?? "receipt"} size={38} />
  );
}

/** Label above value; a row that leads somewhere ends with a chevron. */
function InfoRow({
  leading,
  label,
  value,
  onPress,
  openLabel,
}: {
  leading: ReactNode;
  label: string;
  value: string;
  onPress?: () => void;
  openLabel?: string;
}) {
  const { row, start, writingDirection } = useSheetDirection();
  const content = (
    <>
      {leading}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          numberOfLines={1}
          className="font-sans text-[12.5px] leading-[17px] text-foreground-secondary"
          style={{ textAlign: start, writingDirection }}
        >
          {label}
        </Text>
        <Text
          numberOfLines={2}
          className="font-manrope-medium text-[14.5px] leading-[20px] text-foreground"
          style={{ textAlign: start, writingDirection }}
        >
          {value}
        </Text>
      </View>
      {onPress ? (
        <FilledIcon name="chevron-right" size={16} tone="muted" />
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={openLabel}
      onPress={onPress}
      className="items-center gap-3"
      style={({ pressed }) => ({
        flexDirection: row,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {content}
    </Pressable>
  ) : (
    <View className="items-center gap-3" style={{ flexDirection: row }}>
      {content}
    </View>
  );
}

/** Hairline between rows, inset past the icon on the reading-start side. */
function RowDivider() {
  const theme = useAppThemeColors();
  const { start } = useSheetDirection();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: theme.border,
        [start === "left" ? "marginLeft" : "marginRight"]: 50,
      }}
    />
  );
}

function Rows({ children }: { children: ReactNode[] }) {
  const rows = children.filter(Boolean);
  return (
    <>
      {rows.map((child, index) => (
        <Fragment key={index}>
          {index > 0 ? <RowDivider /> : null}
          {child}
        </Fragment>
      ))}
    </>
  );
}

export function TransactionDetailSheet({
  transaction,
  onDismiss,
}: {
  transaction: Transaction;
  onDismiss: () => void;
}) {
  const { amountsHidden, formatCurrency } = useCurrencyFormat();
  const { formatDate, formatDateTime } = useAppDate();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const direction = useSheetDirection();
  const { nativeDirection, writingDirection, row, start } = direction;
  const insets = useSafeAreaInsets();
  const theme = useAppThemeColors();
  const dangerForeground = useThemeColor("danger-foreground");
  const { document, updateDocument } = useLocalData();
  const { activeProfile } = useProfiles();
  const [isOpen, setIsOpen] = useState(Platform.OS === "ios");
  // Android (Gorhom) keeps both sizes as snap points for the sheet's whole
  // life and opens at the tall one; see SHEET_SNAP_POINTS.
  const { bindSheet, ...initialPositionFix } =
    useBottomSheetInitialPositionFix(isOpen, IS_ANDROID ? DETAILS_INDEX : 0);
  const sheetRef = useRef<GorhomSheet | null>(null);
  const { height: windowHeight } = useWindowDimensions();
  // Visible height at the short snap point, below the drag handle.
  const deleteVisibleHeight = Math.round(
    windowHeight * (Number.parseFloat(SHEET_SNAP_POINTS[DELETE_INDEX]) / 100) -
      SHEET_HANDLE_HEIGHT,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Which content is mounted, and which size the sheet has. They change at
  // different moments of the details ⇄ delete transition (see switchContent).
  const [deleteConfirmationVisible, setDeleteConfirmationVisible] =
    useState(false);
  const [sheetFitsDelete, setSheetFitsDelete] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const transitioning = useRef(false);
  const pendingFadeIn = useRef(false);
  const transitionTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const reduceMotion = useReducedMotion();
  const contentOpacity = useSharedValue(1);
  // Keeps the confirmation still on screen while the sheet grows on Cancel.
  // Android: Gorhom's live sheet position, and where it was when Cancel was
  // pressed (-1: not pinned); the content is moved by the difference.
  const sheetPosition = useSharedValue(0);
  const deleteAnchor = useSharedValue(-1);
  const pinDeleteStyle = useAnimatedStyle(() => {
    const anchor = deleteAnchor.get();
    return {
      transform: [
        { translateY: IS_ANDROID && anchor >= 0 ? anchor - sheetPosition.get() : 0 },
      ],
    };
  });
  // iOS: the sheet grows from its top while its bottom stays put, so the
  // confirmation is anchored to the bottom at the height it had when resting.
  const [deleteAreaHeight, setDeleteAreaHeight] = useState<number | null>(null);
  const freezeDeleteArea = useRef(false);
  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.get(),
  }));
  const resizeAnimation = useBottomSheetSpringConfigs(
    reduceMotion
      ? { ...SHEET_RESIZE_SPRING, duration: 120 }
      : SHEET_RESIZE_SPRING,
  );
  const opened = useRef(Platform.OS === "ios");
  const openingFrame = useRef<number | null>(null);
  const receiptUri = (() => {
    if (!transaction.receiptPath) return null;
    try {
      return getAttachmentFile(transaction.receiptPath).uri;
    } catch {
      return null;
    }
  })();

  const isExpense = transaction.type === 0;
  const isIncome = transaction.type === 1;
  const isTransfer = transaction.type === 2;
  const typeLabel = isExpense
    ? t("transactions.common.types.expense")
    : isIncome
      ? t("transactions.common.types.income")
      : t("transactions.common.types.transfer");
  // Same tones as the transaction lists: only income and transfers are tinted.
  const typeColor = isExpense
    ? theme.danger
    : isIncome
      ? theme.success
      : theme.accent;
  const amountColor = isExpense
    ? theme.foreground
    : isIncome
      ? theme.success
      : theme.accent;
  const sign = amountsHidden ? "" : isIncome ? "+" : isExpense ? "−" : "";

  const occurredAt = new Date(transaction.occurredAtIso);
  const occurredTime = Number.isFinite(occurredAt.getTime())
    ? occurredAt.getTime()
    : null;
  const dateLabel =
    occurredTime === null
      ? t("transactions.common.unknownDate")
      : `${occurredAt.toLocaleDateString(i18n.resolvedLanguage, {
          weekday: "long",
        })}, ${formatDateTime(occurredAt)}`;

  const hasCurrencyConversion =
    transaction.exchangeRate !== null &&
    transaction.currencyCode !== transaction.accountCurrencyCode;
  const rateTimestamp = new Date(
    transaction.exchangeRateFetchedAt ?? transaction.exchangeRateDate ?? "",
  );
  const rateDateLabel = Number.isFinite(rateTimestamp.getTime())
    ? transaction.exchangeRateFetchedAt
      ? formatDateTime(rateTimestamp)
      : formatDate(rateTimestamp)
    : (transaction.exchangeRateDate ?? "");
  const displayedExchangeRate = transaction.exchangeRate?.toFixed(2) ?? "";

  const recurringSnapshot = selectRecurringTransactionSnapshot(
    document,
    transaction.id,
  );
  // The stored record supplies its own history and schedule link.
  const record = selectTransactionEntry(document, transaction.id)?.record;
  const recurringId =
    typeof record?.recurring === "string" ? record.recurring : null;
  const scheduleRecord = recurringId
    ? (document.recurrings ?? []).find(
        (item) => String(item.uuid ?? item.id ?? "") === recurringId,
      )
    : undefined;
  const schedule = scheduleRecord
    ? {
        name: typeof scheduleRecord.name === "string" ? scheduleRecord.name : "",
        period:
          typeof scheduleRecord.period === "string"
            ? scheduleRecord.period
            : "",
      }
    : null;
  const createdTime = textTime(record?.createdAt);
  const updatedTime = textTime(record?.updatedAt);
  const history = [
    occurredTime !== null
      ? { key: "happened", label: t("transactions.details.happened"), time: occurredTime }
      : null,
    createdTime !== null
      ? { key: "recorded", label: t("transactions.details.recorded"), time: createdTime }
      : null,
    updatedTime !== null &&
    (createdTime === null || updatedTime - createdTime > EDIT_THRESHOLD_MS)
      ? { key: "edited", label: t("transactions.details.edited"), time: updatedTime }
      : null,
  ]
    .filter((item) => item !== null)
    .sort((a, b) => a.time - b.time);
  // Editing the date can swap these entries; remount instead of moving.
  const historyOrder = listOrderSignature(history.map((item) => item.key));

  const accounts = selectAccounts(document);
  const accountFor = (id: string) =>
    id ? accounts.find((account) => account.id === id) : undefined;
  const source = accountFor(transaction.accountId);
  const destination = accountFor(transaction.destinationAccountId);

  const extras = (
    [
      ["wallet", t("transactions.common.fields.budget"), transaction.budgetName],
      ["tag", t("transactions.common.fields.label"), transaction.labelName],
      ["map-marker", t("transactions.common.fields.place"), transaction.placeName],
      ["account", t("transactions.common.fields.payee"), transaction.personName],
      ["credit-card", t("transactions.common.fields.loan"), transaction.loanName],
    ] as const
  ).filter(([, , value]) => !!value);

  useEffect(() => {
    return () => {
      if (openingFrame.current !== null)
        cancelAnimationFrame(openingFrame.current);
    };
  }, []);

  function openAfterLayout() {
    if (opened.current || openingFrame.current !== null) return;
    openingFrame.current = requestAnimationFrame(() => {
      openingFrame.current = null;
      opened.current = true;
      setIsOpen(true);
    });
  }

  function close() {
    if (busy) return;
    setIsOpen(false);
    onDismiss();
  }

  /** Leaves the sheet for another screen. */
  function open(route: Parameters<typeof router.push>[0]) {
    if (busy) return;
    onDismiss();
    router.push(route);
  }

  function edit() {
    open({
      pathname: "/transactions/[id]/edit",
      params: { id: transaction.id },
    });
  }

  function copy() {
    open({
      pathname: "/transactions/create",
      params: { copyId: transaction.id },
    });
  }

  function later(task: () => void, ms: number) {
    transitionTimers.current.push(setTimeout(task, ms));
  }

  useEffect(() => {
    const timers = transitionTimers.current;
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);

  /**
   * Details ⇄ delete confirmation:
   * 1. the sheet starts resizing to the other content's size (eased in and
   *    out) and, at the same time, the current content fades out over the
   *    first half of the resize;
   * 2. CONTENT_OVERLAP_MS before the resize ends, the other content mounts
   *    (invisible) and fades in while the sheet lands.
   * Under one second each way; taps are ignored until it has finished.
   */
  function switchContent(toDelete: boolean) {
    if (transitioning.current || busy) return;
    if (toDelete === deleteConfirmationVisible) return;
    transitioning.current = true;
    setIsTransitioning(true);
    setError("");
    if (toDelete) {
      freezeDeleteArea.current = false;
      deleteAnchor.set(-1);
    } else {
      // Cancel: pin the confirmation where it is for the rest of its fade.
      freezeDeleteArea.current = true;
      if (IS_ANDROID) deleteAnchor.set(sheetPosition.get());
    }
    contentOpacity.set(
      withTiming(0, {
        duration: reduceMotion ? 0 : CONTENT_FADE_OUT_MS,
        easing: Easing.out(Easing.quad),
      }),
    );
    later(() => {
      setSheetFitsDelete(toDelete);
      // Android: slide the (full-height) sheet to the other snap point with
      // the iOS sheet spring. iOS: the selected detent changes via `index`
      // and the system animates it.
      if (IS_ANDROID)
        sheetRef.current?.snapToIndex(
          toDelete ? DELETE_INDEX : DETAILS_INDEX,
          resizeAnimation,
        );
      later(
        () => {
          pendingFadeIn.current = true;
          // The confirmation is invisible by now; release the pin.
          if (!toDelete) deleteAnchor.set(-1);
          setDeleteConfirmationVisible(toDelete);
        },
        reduceMotion
          ? 120
          : Math.max(CONTENT_FADE_OUT_MS, SHEET_RESIZE_MS - CONTENT_OVERLAP_MS),
      );
    }, SHEET_RESIZE_DELAY_MS);
  }

  // Step 3: once the new content has committed, fade it in.
  useEffect(() => {
    if (!pendingFadeIn.current) return;
    pendingFadeIn.current = false;
    const fadeIn = reduceMotion ? 0 : CONTENT_FADE_IN_MS;
    const frame = requestAnimationFrame(() => {
      contentOpacity.set(
        withTiming(1, { duration: fadeIn, easing: Easing.out(Easing.cubic) }),
      );
      later(() => {
        transitioning.current = false;
        setIsTransitioning(false);
      }, fadeIn);
    });
    return () => cancelAnimationFrame(frame);
    // Runs when the mounted content changes; the rest is read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteConfirmationVisible]);

  function requestDelete() {
    switchContent(true);
  }

  function cancelDelete() {
    if (busy) return;
    switchContent(false);
  }

  function transactionDeleteError(reason: unknown) {
    if (!(reason instanceof Error))
      return t("transactions.details.deleteError");
    switch (reason.message) {
      case "This transaction no longer exists.":
        return t("transactions.form.validation.missing");
      case "This transaction belongs to another profile.":
        return t("transactions.form.validation.wrongProfile");
      case "This transaction has an invalid amount.":
        return t("transactions.form.validation.invalidAmount");
      case "This account has an invalid balance.":
        return t("transactions.details.invalidAccountBalance");
      default:
        return reason.message;
    }
  }

  async function confirmDelete() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await updateDocument((current) =>
        deleteTransaction(
          current,
          transaction.id,
          activeProfile.id,
          new Date().toISOString(),
        ),
      );
      haptics.destructive();
      if (transaction.receiptPath) {
        try {
          deleteAttachment(transaction.receiptPath);
        } catch {}
      }
      setIsOpen(false);
      onDismiss();
    } catch (reason) {
      setError(transactionDeleteError(reason));
    } finally {
      setBusy(false);
    }
  }

  const heroColor =
    isTransfer && !transaction.categoryId ? theme.accent : transaction.color;

  const accountRow = (
    key: string,
    label: string,
    name: string,
    account: ReturnType<typeof accountFor>,
  ) => (
    <InfoRow
      key={key}
      leading={
        account ? (
          <RowIcon
            color={account.color}
            record={{
              name: account.icon,
              pathData: account.iconPath,
            }}
          />
        ) : (
          <RowIcon icon="wallet" color={theme.accent} />
        )
      }
      label={label}
      value={name}
      openLabel={t("transactions.details.openAccessibility", { name })}
      onPress={
        account
          ? () =>
              open({
                pathname: "/accounts/[id]",
                params: { id: account.id },
              })
          : undefined
      }
    />
  );

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(isNowOpen) => {
        if (!isNowOpen && opened.current && isOpen && !busy) close();
      }}
    >
      <AppBottomSheetPortal
        isOpen={isOpen}
        unstable_accessibilityContainerViewIsModal
      >
        <BottomSheet.Overlay isCloseOnPress={!busy} />
        <BottomSheet.Content
          ref={(instance: GorhomSheet | null) => {
            sheetRef.current = instance;
            bindSheet(instance);
          }}
          containerStyle={initialPositionFix.containerStyle}
          onChange={(index: number) => {
            initialPositionFix.onChange(index);
            // Android has both sizes as snap points: a drag must not leave the
            // details at the short size or the confirmation at the tall one.
            if (!IS_ANDROID || transitioning.current || index < 0) return;
            if (!deleteConfirmationVisible && index === DELETE_INDEX) close();
            else if (deleteConfirmationVisible && index === DETAILS_INDEX)
              sheetRef.current?.snapToIndex(DELETE_INDEX);
          }}
          {...sheetSize(sheetFitsDelete, isTransitioning)}
          animatedPosition={sheetPosition}
          enableDynamicSizing={false}
          enableOverDrag={false}
          enablePanDownToClose={!busy}
          enableHandlePanningGesture={!busy}
          enableContentPanningGesture={!busy}
          topInset={insets.top}
          contentContainerClassName="h-full px-0 pb-0 pt-1"
          contentContainerProps={{ style: { direction: nativeDirection } }}
          backgroundClassName="rounded-t-[22px] bg-overlay"
          handleIndicatorClassName="h-1 w-9 bg-muted/40"
        >
          <View
            onLayout={openAfterLayout}
            style={[styles.fill, { direction: nativeDirection }]}
          >
            <Animated.View
              collapsable={false}
              pointerEvents={isTransitioning ? "none" : "auto"}
              style={[styles.fill, contentStyle]}
            >
            {deleteConfirmationVisible ? (
              <View
                collapsable={false}
                style={[
                  styles.fill,
                  // iOS: anchored to the sheet's bottom edge (see below).
                  { justifyContent: IS_ANDROID ? "flex-start" : "flex-end" },
                ]}
                onLayout={(event) => {
                  if (IS_ANDROID || freezeDeleteArea.current) return;
                  const { height } = event.nativeEvent.layout;
                  setDeleteAreaHeight((current) =>
                    current === height ? current : height,
                  );
                }}
              >
              <Animated.View
                className="justify-center gap-5 px-5"
                style={[
                  // Android keeps the tall container and shows only its top
                  // part at the short snap point, so the content takes exactly
                  // that visible height. iOS resizes the sheet itself; the
                  // content keeps its resting height at the bottom, so it does
                  // not ride up while the sheet grows on Cancel.
                  IS_ANDROID
                    ? { height: deleteVisibleHeight }
                    : deleteAreaHeight !== null
                      ? { height: deleteAreaHeight }
                      : styles.fill,
                  { paddingBottom: Math.max(insets.bottom, 16) + 12 },
                  pinDeleteStyle,
                ]}
              >
                <View className="items-center gap-2">
                  <BottomSheet.Title
                    className="text-center text-danger"
                    style={{ textAlign: "center", writingDirection }}
                  >
                    {t("transactions.details.deleteTitle")}
                  </BottomSheet.Title>
                  <BottomSheet.Description
                    numberOfLines={2}
                    className="px-3 text-center font-sans text-sm leading-5"
                    style={{ textAlign: "center", writingDirection }}
                  >
                    {t("transactions.details.deleteDescription", {
                      name: transaction.merchant,
                    })}
                  </BottomSheet.Description>
                </View>

                {!!error && (
                  <Text
                    accessibilityRole="alert"
                    className="text-center font-sans text-sm text-danger"
                    style={{ textAlign: "center", writingDirection }}
                  >
                    {error}
                  </Text>
                )}

                <View className="gap-3" style={{ flexDirection: row }}>
                  <Button
                    variant="tertiary"
                    className="flex-1"
                    style={{ flexDirection: row }}
                    isDisabled={busy}
                    onPress={cancelDelete}
                  >
                    <Button.Label
                      {...ONE_LINE_LABEL}
                      style={[styles.buttonLabel, { writingDirection }]}
                    >
                      {t("transactions.details.cancel")}
                    </Button.Label>
                  </Button>
                  <Button
                    variant="danger"
                    className="flex-1"
                    style={{ flexDirection: row }}
                    isDisabled={busy}
                    accessibilityState={{ busy }}
                    onPress={confirmDelete}
                  >
                    <FilledIcon
                      color={dangerForeground}
                      name="delete"
                      size={16}
                    />
                    <Button.Label
                      {...ONE_LINE_LABEL}
                      style={[styles.buttonLabel, { writingDirection }]}
                    >
                      {busy
                        ? t("transactions.details.deleting")
                        : t("transactions.details.delete")}
                    </Button.Label>
                  </Button>
                </View>
              </Animated.View>
              </View>
            ) : (
              <>
                <BottomSheetScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.scrollContent,
                    { direction: nativeDirection },
                  ]}
                >
                  {/* Hero: what it was, how much, and when. */}
                  <ClerkShellCard
                    background={<TopGlow color={heroColor} />}
                    footer={
                      <View
                        className="min-h-7 items-center justify-between gap-2"
                        style={{ flexDirection: row }}
                      >
                        <View
                          className="items-center gap-2"
                          style={{ flexDirection: row }}
                        >
                          {/* Drawn here, not with StatusBadge: the sheet's own
                              direction differs from the app's in its portal. */}
                          <View
                            className="rounded-full border px-2.5 py-0.5"
                            style={{
                              backgroundColor: colorWithAlpha(typeColor, 0.1),
                              borderColor: colorWithAlpha(typeColor, 0.26),
                            }}
                          >
                            <Text
                              className="font-manrope-medium text-[11.5px] leading-[16px]"
                              style={{
                                color: typeColor,
                                textAlign: "center",
                                writingDirection,
                              }}
                            >
                              {typeLabel}
                            </Text>
                          </View>
                          {transaction.receiptPath ? (
                            <FilledIcon name="receipt" size={14} tone="muted" />
                          ) : null}
                        </View>
                        <Text
                          className="shrink font-manrope-medium text-[12.5px] leading-[17px] text-foreground-secondary"
                          style={{ textAlign: "center", writingDirection }}
                        >
                          {dateLabel}
                        </Text>
                      </View>
                    }
                    innerClassName="items-center px-4 pb-4 pt-5"
                  >
                    <RecordTile color={heroColor} size={52}>
                      {isTransfer && !transaction.categoryId ? (
                        <FilledIcon
                          color={heroColor}
                          name="swap-horizontal"
                          size={24}
                        />
                      ) : (
                        <RecordIcon
                          color={transaction.color}
                          name={transaction.icon}
                          pathData={transaction.iconPath}
                          size={24}
                        />
                      )}
                    </RecordTile>
                    {/* Plain Text with explicit metrics: the sheet Title adds
                        its own font size and line height, so its measured box
                        could be shorter than the two lines it draws and the
                        name would overlap the amount below. */}
                    <Text
                      accessibilityRole="header"
                      numberOfLines={2}
                      className="font-manrope-semibold text-foreground"
                      style={[
                        styles.heroName,
                        { textAlign: "center", writingDirection },
                      ]}
                    >
                      {transaction.merchant}
                    </Text>
                    <Text
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}
                      numberOfLines={1}
                      selectable={!amountsHidden}
                      className="font-manrope-bold"
                      style={[
                        styles.heroAmount,
                        TABULAR,
                        {
                          color: amountColor,
                          textAlign: "center",
                          writingDirection: "ltr",
                        },
                      ]}
                    >
                      {sign}
                      {formatCurrency(
                        transaction.absoluteAmount,
                        transaction.currencyCode,
                      )}
                    </Text>
                  </ClerkShellCard>

                  {/* Where the money moved. */}
                  <Section
                    title={
                      isTransfer
                        ? t("transactions.details.transferRoute")
                        : isIncome
                          ? t("transactions.details.receivedInto")
                          : t("transactions.details.paidFrom")
                    }
                  >
                    {isTransfer ? (
                      <Rows>
                        {[
                          accountRow(
                            "from",
                            t("transactions.details.from"),
                            transaction.accountName,
                            source,
                          ),
                          transaction.destinationAccountName
                            ? accountRow(
                                "to",
                                t("transactions.details.to"),
                                transaction.destinationAccountName,
                                destination,
                              )
                            : null,
                        ]}
                      </Rows>
                    ) : (
                      accountRow(
                        "account",
                        t("transactions.common.fields.account"),
                        transaction.accountName,
                        source,
                      )
                    )}
                    {hasCurrencyConversion ? (
                      <View className="gap-3 pt-1">
                        <RowDivider />
                        <View
                          className="items-center gap-2"
                          style={{ flexDirection: row }}
                        >
                          <FilledIcon
                            name="currency-exchange"
                            size={15}
                            tone="muted"
                          />
                          <Text
                            className="min-w-0 flex-1 font-manrope-medium text-[13px] leading-[18px] text-foreground"
                            style={{ textAlign: start, writingDirection }}
                          >
                            {t("transactions.details.conversionTitle")}
                          </Text>
                        </View>
                        <View className="gap-2" style={{ flexDirection: row }}>
                          {[
                            {
                              key: "original",
                              label: t("transactions.details.originalAmount", {
                                type: typeLabel,
                              }),
                              value: formatCurrency(
                                transaction.absoluteAmount,
                                transaction.currencyCode,
                              ),
                            },
                            {
                              key: "account",
                              label: t("transactions.details.accountAmount", {
                                currency: transaction.accountCurrencyCode,
                              }),
                              value: formatCurrency(
                                transaction.accountAmount,
                                transaction.accountCurrencyCode,
                              ),
                            },
                          ].map((tile) => (
                            <View
                              key={tile.key}
                              className="min-w-0 flex-1 gap-1 rounded-xl border border-border bg-surface-secondary px-3 py-2.5"
                              style={CONTINUOUS}
                            >
                              <Text
                                numberOfLines={1}
                                className="font-sans text-[12px] leading-[16px] text-foreground-secondary"
                                style={{ textAlign: start, writingDirection }}
                              >
                                {tile.label}
                              </Text>
                              <Text
                                adjustsFontSizeToFit
                                minimumFontScale={0.72}
                                numberOfLines={1}
                                className="font-manrope-semibold text-[16px] leading-[21px] text-foreground"
                                style={{
                                  ...TABULAR,
                                  textAlign: start,
                                  writingDirection: "ltr",
                                }}
                              >
                                {tile.value}
                              </Text>
                            </View>
                          ))}
                        </View>
                        <View
                          className="flex-wrap items-center gap-x-2 gap-y-1"
                          style={{ flexDirection: row }}
                        >
                          <Text
                            className="font-manrope-medium text-[12px] leading-[16px] text-foreground"
                            style={{
                              ...TABULAR,
                              textAlign: start,
                              writingDirection: "ltr",
                            }}
                          >
                            {t("transactions.details.exchangeRateValue", {
                              from: transaction.currencyCode,
                              rate: displayedExchangeRate,
                              to: transaction.accountCurrencyCode,
                            })}
                          </Text>
                          <Text
                            className="font-sans text-[12.5px] leading-[17px] text-foreground-secondary"
                            style={{ textAlign: start, writingDirection }}
                          >
                            {t("transactions.details.rateCaptured", {
                              date: rateDateLabel,
                            })}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </Section>

                  {/* What it belongs to. */}
                  {transaction.categoryId || extras.length > 0 ? (
                    <Section title={t("transactions.details.detailsTitle")}>
                      <Rows>
                        {[
                          transaction.categoryId ? (
                            <InfoRow
                              key="category"
                              leading={
                                <RowIcon
                                  color={transaction.color}
                                  record={{
                                    name: transaction.icon,
                                    pathData: transaction.iconPath,
                                  }}
                                />
                              }
                              label={t("transactions.common.fields.category")}
                              value={transaction.category}
                              openLabel={t(
                                "transactions.details.openAccessibility",
                                { name: transaction.category },
                              )}
                              onPress={() =>
                                open({
                                  pathname: "/categories/[id]",
                                  params: { id: transaction.categoryId },
                                })
                              }
                            />
                          ) : null,
                          ...extras.map(([icon, label, value]) => (
                            <InfoRow
                              key={label}
                              leading={
                                <RowIcon icon={icon} color={theme.accent} />
                              }
                              label={label}
                              value={value}
                            />
                          )),
                        ]}
                      </Rows>
                    </Section>
                  ) : null}

                  {transaction.description ? (
                    <Section title={t("transactions.details.notes")}>
                      <Text
                        selectable
                        className="font-sans text-[15px] leading-[22px] text-foreground"
                        style={{ textAlign: start, writingDirection }}
                      >
                        {transaction.description}
                      </Text>
                    </Section>
                  ) : null}

                  {receiptUri ? (
                    <Section title={t("transactions.details.receipt")}>
                      <Image
                        accessibilityLabel={t(
                          "transactions.details.receiptAccessibility",
                          { name: transaction.merchant },
                        )}
                        resizeMode="cover"
                        source={{ uri: receiptUri }}
                        className="-m-1 h-56 rounded-xl"
                      />
                    </Section>
                  ) : null}

                  {recurringSnapshot ? (
                    <Section title={t("recurring.snapshot.heading")}>
                      <RecurringPaymentSnapshot
                        snapshot={recurringSnapshot}
                        direction={direction as SheetDirection}
                        schedule={schedule}
                        onOpenSchedule={
                          scheduleRecord && recurringId
                            ? () =>
                                open({
                                  pathname: "/recurring/[id]",
                                  params: { id: recurringId },
                                })
                            : undefined
                        }
                      />
                    </Section>
                  ) : null}

                  {/* Oldest first: when it happened, was added, was edited. */}
                  {history.length > 0 ? (
                    <Section title={t("transactions.details.history")}>
                      {history.map((item, index) => (
                        <View
                          key={`${historyOrder}:${item.key}`}
                          className="gap-3"
                          style={{ flexDirection: row }}
                        >
                          <View className="w-3 items-center">
                            <View
                              className="mt-1.5 size-2 rounded-full"
                              style={{
                                backgroundColor:
                                  item.key === "happened"
                                    ? theme.accentSolid
                                    : theme.fieldBorder,
                              }}
                            />
                            {index < history.length - 1 ? (
                              <View
                                className="mt-1 w-px flex-1"
                                style={{
                                  backgroundColor: theme.border,
                                  marginBottom: -12,
                                }}
                              />
                            ) : null}
                          </View>
                          <View className="min-w-0 flex-1 gap-0.5">
                            <Text
                              className="font-sans text-[12.5px] leading-[17px] text-foreground-secondary"
                              style={{ textAlign: start, writingDirection }}
                            >
                              {item.label}
                            </Text>
                            <Text
                              className="font-manrope-medium text-[14px] leading-[20px] text-foreground"
                              style={{ textAlign: start, writingDirection }}
                            >
                              {formatDateTime(new Date(item.time))}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </Section>
                  ) : null}
                </BottomSheetScrollView>

                {/* Edit is the likely next step, so it leads. */}
                <View
                  className="gap-2 border-t border-border px-4 pt-3"
                  style={{
                    flexDirection: row,
                    paddingBottom: Math.max(insets.bottom, 12),
                  }}
                >
                  <Button
                    variant="danger-soft"
                    className="flex-1 px-3"
                    style={{ flexDirection: row }}
                    isDisabled={busy}
                    onPress={requestDelete}
                  >
                    <FilledIcon name="delete" size={16} tone="danger" />
                    <Button.Label
                      {...ONE_LINE_LABEL}
                      style={[styles.buttonLabel, { writingDirection }]}
                    >
                      {t("transactions.details.delete")}
                    </Button.Label>
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1 px-3"
                    style={{ flexDirection: row }}
                    isDisabled={busy}
                    onPress={copy}
                  >
                    <FilledIcon name="copy" size={16} />
                    <Button.Label
                      {...ONE_LINE_LABEL}
                      style={[styles.buttonLabel, { writingDirection }]}
                    >
                      {t("transactions.details.copy")}
                    </Button.Label>
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1 px-3"
                    style={{ flexDirection: row }}
                    isDisabled={busy}
                    onPress={edit}
                  >
                    <FilledIcon
                      color="#ffffff"
                      name="pencil"
                      size={16}
                    />
                    <Button.Label
                      {...ONE_LINE_LABEL}
                      style={[styles.buttonLabel, { writingDirection }]}
                    >
                      {t("transactions.details.edit")}
                    </Button.Label>
                  </Button>
                </View>
              </>
            )}
            </Animated.View>
          </View>
        </BottomSheet.Content>
      </AppBottomSheetPortal>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Lets the label shrink beside its icon instead of pushing it out.
  buttonLabel: { flexShrink: 1 },
  heroName: {
    alignSelf: "stretch",
    marginTop: 12,
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  // A roomy line box: tall digits never reach the name above.
  heroAmount: {
    alignSelf: "stretch",
    marginTop: 4,
    fontSize: 34,
    lineHeight: 46,
    letterSpacing: -1.1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 18,
  },
});
