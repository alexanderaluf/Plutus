import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Text } from "@/shared/ui/app-text";
import { CodePill } from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

type HomeSectionHeaderProps = {
  title: string;
  count: number;
  subtitle?: string;
  actionLabel: string;
  actionIcon?: FilledIconName;
  onActionPress: () => void;
};

export function HomeSectionHeader({
  title,
  count,
  subtitle,
  actionLabel,
  actionIcon,
  onActionPress,
}: HomeSectionHeaderProps) {
  const { i18n } = useTranslation();

  return (
    <View className="mb-3 flex-row items-center justify-between gap-3">
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text
            numberOfLines={1}
            className="min-w-0 shrink font-manrope-bold text-[20px] leading-[26px] tracking-[-0.6px] text-foreground"
          >
            {title}
          </Text>
          <CodePill>{count.toLocaleString(i18n.resolvedLanguage)}</CodePill>
        </View>
        {subtitle ? (
          <Text
            numberOfLines={1}
            className="font-sans text-[13px] leading-[18px] text-foreground-secondary"
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        hitSlop={6}
        onPress={onActionPress}
        className="clerk-key h-9 shrink-0 flex-row items-center gap-1 px-3"
        style={({ pressed }) => ({ opacity: pressed ? 0.68 : 1 })}
      >
        {actionIcon ? (
          <FilledIcon name={actionIcon} size={14} tone="accent" />
        ) : null}
        <Text className="font-manrope-medium text-[12.5px] leading-[16px] text-foreground">
          {actionLabel}
        </Text>
        <FilledIcon name="chevron-right" size={14} tone="muted" />
      </Pressable>
    </View>
  );
}

/**
 * The only control above the categories, budgets and recurring lists: a
 * labelled link to the full management screen, aligned to the reading end.
 */
export function HomeSectionAction({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      className="clerk-key mb-3 h-9 flex-row items-center gap-1 self-end px-3"
      style={({ pressed }) => ({ opacity: pressed ? 0.68 : 1 })}
    >
      <Text className="font-manrope-medium text-[12.5px] leading-[16px] text-foreground">
        {label}
      </Text>
      <FilledIcon name="chevron-right" size={14} tone="muted" />
    </Pressable>
  );
}
