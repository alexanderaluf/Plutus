import { Text } from "@/shared/ui/app-text";
import {
  ClerkEmptyState,
  MetricBar,
  SplitBar,
} from "@/shared/ui/clerk/controls";
import {
  ClerkShellCard,
  CodePill,
  InsetTile,
  Keycap,
} from "@/shared/ui/clerk/surfaces";
import type { FilledIconName } from "@/shared/ui/filled-icon";
import type { PropsWithChildren, ReactNode } from "react";
import { View } from "react-native";

// These mirror the Home overview and Accounts net-worth cards so every tab
// reads as one system: Clerk trays, ceramic keys, tabular figures.
export const TABULAR = { fontVariant: ["tabular-nums" as const] };

export function ReportCard({
  children,
  footer,
}: PropsWithChildren<{ footer?: ReactNode }>) {
  return (
    <ClerkShellCard footer={footer} innerClassName="gap-4 p-4">
      {children}
    </ClerkShellCard>
  );
}

export function ReportPill({ label }: { label: string }) {
  return <CodePill>{label}</CodePill>;
}

export function ReportCardHeader({
  icon,
  title,
  trailing,
}: {
  icon: FilledIconName;
  title: string;
  trailing?: ReactNode;
}) {
  return (
    <View className="flex-row items-center gap-3">
      <Keycap icon={icon} />
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        className="min-w-0 flex-1"
        variant="cardTitle"
      >
        {title}
      </Text>
      {trailing}
    </View>
  );
}

/** Two-part bar: the green share against the red share of the same total. */
export function RatioBar({
  primary,
  secondary,
}: {
  primary: number;
  secondary: number;
}) {
  return <SplitBar primary={primary} secondary={secondary} />;
}

export function FigureTile({
  dotColor,
  label,
  value,
  toneClass = "text-foreground",
}: {
  dotColor?: string;
  label: string;
  value: string;
  toneClass?: string;
}) {
  return (
    <InsetTile>
      <View className="flex-row items-center gap-1.5">
        {dotColor ? (
          <View
            style={{
              backgroundColor: dotColor,
              borderRadius: 999,
              height: 6,
              width: 6,
            }}
          />
        ) : null}
        <Text
          numberOfLines={1}
          className="min-w-0 flex-1 font-manrope-medium text-[12px] leading-[16px] text-foreground-secondary"
        >
          {label}
        </Text>
      </View>
      <Text
        adjustsFontSizeToFit
        minimumFontScale={0.72}
        numberOfLines={1}
        selectable
        className={`font-manrope-semibold text-[17px] leading-[22px] tracking-[-0.3px] ${toneClass}`}
        style={TABULAR}
      >
        {value}
      </Text>
    </InsetTile>
  );
}

/** A thin share-of-total bar that starts from the reading direction's edge. */
export function ShareBar({ share, color }: { share: number; color: string }) {
  return <MetricBar color={color} height={6} value={share / 100} />;
}

export function ReportEmptyState({
  icon,
  message,
}: {
  icon: FilledIconName;
  message: string;
}) {
  return <ClerkEmptyState description={message} icon={icon} />;
}
