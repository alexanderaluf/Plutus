import { Switch as HeroSwitch } from "heroui-native";
import { useState, type PropsWithChildren, type ReactNode, type Ref } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from "react-native";

import { useAppLocalization } from "@/localization/localization-provider";

import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { fontFamily } from "@/shared/theme/typography";
import { Text } from "@/shared/ui/app-text";
import { AccentDot } from "@/shared/ui/clerk/controls";
import { ClerkCard, Keycap } from "@/shared/ui/clerk/surfaces";
import type { FilledIconName } from "@/shared/ui/filled-icon";

// One visual system for every editor: Clerk cards, quiet medium labels, and
// hairline fields that take the accent while focused.
export const CONTINUOUS = { borderCurve: "continuous" as const };
export const TABULAR = { fontVariant: ["tabular-nums" as const] };

/** The form's text field: one height, one radius, one type size everywhere. */
export function FieldInput({
  ref,
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const theme = useAppThemeColors();
  const { direction, language } = useAppLocalization();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={theme.fieldPlaceholder}
      selectionColor={theme.accent}
      {...props}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[
        styles.field,
        {
          backgroundColor: theme.fieldBackground,
          borderColor: focused ? theme.accent : theme.fieldBorder,
          color: theme.foreground,
          fontFamily: fontFamily(400, language === "he"),
          direction,
          textAlign: direction === "rtl" ? "right" : "left",
          writingDirection: direction,
        },
        style,
      ]}
    />
  );
}

export function FormCard({
  children,
  title,
  icon,
}: PropsWithChildren<{ title?: string; icon?: FilledIconName }>) {
  return (
    <ClerkCard className="gap-4 p-4">
      {title ? (
        <View className="flex-row items-center gap-3">
          {icon ? <Keycap icon={icon} size={34} /> : null}
          <Text
            accessibilityRole="header"
            className="min-w-0 flex-1"
            variant="heading"
          >
            {title}
          </Text>
        </View>
      ) : null}
      {children}
    </ClerkCard>
  );
}

export function FormLabel({ children }: PropsWithChildren) {
  return (
    <Text className="font-manrope-medium text-[13px] leading-[18px] text-foreground">
      {children}
    </Text>
  );
}

export function FormHelp({ children }: PropsWithChildren) {
  return (
    <Text className="font-sans text-[12.5px] leading-[17px] text-foreground-secondary">
      {children}
    </Text>
  );
}

export function FormField({
  label,
  help,
  children,
}: PropsWithChildren<{ label: string; help?: ReactNode }>) {
  return (
    <View className="gap-2">
      <FormLabel>{label}</FormLabel>
      {children}
      {help ? <FormHelp>{help}</FormHelp> : null}
    </View>
  );
}

export function FormDivider() {
  const theme = useAppThemeColors();
  return (
    <View
      style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border }}
    />
  );
}

/** A large, single-tap choice; selection is a raised key with an accent ring. */
export function ChoicePill({
  selected,
  onPress,
  accessibilityLabel,
  children,
  minWidth = 48,
}: PropsWithChildren<{
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  minWidth?: number;
}>) {
  const theme = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className="h-11 flex-row items-center justify-center gap-2 rounded-xl px-3"
      style={({ pressed }) => [
        {
          minWidth,
          backgroundColor: selected
            ? theme.isDark
              ? "#2a2a33"
              : "#ffffff"
            : theme.surfaceSecondary,
          borderWidth: 1.5,
          borderColor: selected ? theme.accentSolid : theme.border,
          opacity: pressed ? 0.72 : 1,
          ...CONTINUOUS,
        },
        selected ? elevation("thumb", theme.isDark) : undefined,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** Two or three exclusive choices; the chosen one is a raised thumb. */
export function FormTabs<Value extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
}: {
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  accessibilityLabel?: string;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className="flex-row rounded-xl p-[3px]"
      style={{
        backgroundColor: theme.isDark ? "#17171c" : "#eeeef1",
        borderColor: theme.border,
        borderWidth: 1,
        ...CONTINUOUS,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className="min-h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-[9px] px-2"
            style={({ pressed }) => [
              {
                backgroundColor: selected
                  ? theme.isDark
                    ? "#2a2a33"
                    : "#ffffff"
                  : "transparent",
                opacity: pressed ? 0.72 : 1,
                ...CONTINUOUS,
              },
              selected ? elevation("thumb", theme.isDark) : undefined,
            ]}
          >
            {selected ? <AccentDot /> : null}
            <Text
              numberOfLines={1}
              className={`shrink font-manrope-medium text-[13.5px] ${
                selected ? "text-foreground" : "text-foreground-secondary"
              }`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SwitchRow({
  icon,
  tone = "accent",
  title,
  description,
  value,
  disabled,
  onChange,
}: {
  icon: FilledIconName;
  tone?: "accent" | "danger";
  title: string;
  description: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const theme = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      className="flex-row items-center gap-3.5"
      style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
    >
      <Keycap icon={icon} size={36} tone={tone === "danger" ? theme.danger : undefined} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="bodyMedium">
          {title}
        </Text>
        <Text
          className="font-sans text-[12.5px] leading-[17px] text-foreground-secondary"
        >
          {description}
        </Text>
      </View>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="shrink-0"
      >
        {Platform.OS === "android" ? (
          <HeroSwitch
            isSelected={value}
            isDisabled={disabled}
          />
        ) : (
          <Switch
            value={value}
            disabled={disabled}
            trackColor={{ false: theme.surfaceTertiary, true: theme.primary }}
            thumbColor="#ffffff"
          />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    borderCurve: "continuous",
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 15.5,
    height: 48,
    paddingHorizontal: 14,
  },
});
