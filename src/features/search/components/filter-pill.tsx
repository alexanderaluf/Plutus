import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@/shared/ui/app-text";
import { Chip } from "@/shared/ui/clerk/controls";
import { FilledIcon } from "@/shared/ui/filled-icon";

type FilterPillProps = {
  label: string;
  selected?: boolean;
  leading?: ReactNode;
  trailingCount?: number;
  removable?: boolean;
  /** Tighter height and padding; text and icon sizes are unchanged. */
  compact?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
};

/** One pill style for quick filters, sheet options and removable active filters. */
export function FilterPill({
  label,
  selected = false,
  leading,
  trailingCount,
  removable = false,
  compact = false,
  accessibilityLabel,
  onPress,
}: FilterPillProps) {
  return (
    <Chip
      accessibilityLabel={accessibilityLabel}
      compact={compact}
      label={label}
      leading={leading}
      onPress={onPress}
      selected={selected}
      trailing={
        <>
          {trailingCount !== undefined ? (
            <Text tone="secondary" variant="monoSm">
              {trailingCount}
            </Text>
          ) : null}
          {removable ? (
            <View className="-me-1">
              <FilledIcon name="close" size={14} tone="muted" />
            </View>
          ) : null}
        </>
      }
    />
  );
}
