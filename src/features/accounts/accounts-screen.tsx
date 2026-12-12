import { useLocalData } from "@/data/local-data-provider";
import {
  selectAccountTotalsByCurrency,
  selectAccounts,
} from "@/data/selectors/document-selectors";
import { useProfiles } from "@/features/profile/profile-provider";
import { useLocalDayClock } from "@/shared/lib/use-local-day-clock";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Animated as NativeAnimated, Pressable, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/shared/ui/app-text";
import {
  CollapsingHeader,
  CollapsingHeaderSpacer,
  useCollapsingHeader,
} from "@/shared/ui/collapsing-header";
import { HeaderDots } from "@/shared/ui/clerk/backgrounds";
import { ClerkEmptyState } from "@/shared/ui/clerk/controls";
import { CodePill, Keycap, SectionLabel } from "@/shared/ui/clerk/surfaces";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { TAB_HEADER_HEIGHT, TabHeader } from "@/shared/navigation/tab-header";
import { useTabEntryKey } from "@/shared/navigation/tab-entry";
import {
  entranceAnimation,
  listEntranceDelay,
} from "@/shared/ui/entrance-motion";
import {
  AccountFeatureCard,
  AccountLedgerCard,
} from "./components/account-list-card";
import { AccountsOverview } from "./components/accounts-overview";
import type { Account } from "./types";

type AccountGroup = "everyday" | "cards" | "savings";
type Section = {
  key: AccountGroup;
  accounts: Account[];
  /** Entrance position of the section's first card (and its title). */
  firstEntranceIndex: number;
};

const GROUP_ORDER: AccountGroup[] = ["everyday", "cards", "savings"];

function groupOf(account: Account): AccountGroup {
  if (account.kind === "credit") return "cards";
  if (account.kind === "savings") return "savings";
  return "everyday";
}

export function AccountsScreen() {
  const { t } = useTranslation();
  const { document, paymentError, reconcileCardPayments } = useLocalData();
  const router = useRouter();
  const theme = useAppThemeColors();
  const openAccount = (account: Account) =>
    router.push({ pathname: "/accounts/[id]", params: { id: account.id } });
  const insets = useSafeAreaInsets();
  const now = useLocalDayClock();
  const accounts = selectAccounts(document, now);
  const { activeProfile } = useProfiles();
  const included = accounts.filter((account) => !account.isExcluded);
  // The profile currency leads; other currencies are listed, never converted.
  const totals = selectAccountTotalsByCurrency(included).sort(
    (a, b) =>
      Number(b.currencyCode === activeProfile.currencyCode) -
      Number(a.currencyCode === activeProfile.currencyCode),
  );
  // Cards enter top to bottom across all sections, one after another.
  const sections: Section[] = [];
  let entranceIndex = 0;
  for (const group of GROUP_ORDER) {
    const members = accounts.filter((account) => groupOf(account) === group);
    if (!members.length) continue;
    sections.push({
      key: group,
      accounts: members,
      firstEntranceIndex: entranceIndex,
    });
    // Everyday accounts share one card; every other account has its own.
    entranceIndex += group === "everyday" ? 1 : members.length;
  }
  const { headerHidden, onScroll, scrollY } = useCollapsingHeader();
  // Tabs stay mounted; keying the animated views on each entrance replay
  // remounts them, so the entrance plays again (see TabEntryRegistry).
  const entryKey = useTabEntryKey("accounts");

  return (
    <View style={{ flex: 1 }}>
      <HeaderDots />
      <NativeAnimated.FlatList
        data={sections}
        keyExtractor={(item) => item.key}
        extraData={entryKey}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 112 + insets.bottom,
          gap: 22,
        }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <CollapsingHeaderSpacer height={TAB_HEADER_HEIGHT} />
            <View className="h-1" />
            {!!paymentError && (
              <Animated.View
                key={`error:${entryKey}`}
                entering={entranceAnimation()}
                className="mb-3 flex-row items-center gap-3 clerk-card p-4"
                style={{ borderCurve: "continuous" }}
              >
                <Keycap icon="help" tone={theme.danger} />
                <View className="min-w-0 flex-1 gap-2">
                  <Text
                    accessibilityRole="alert"
                    className="font-sans text-[13px] leading-[18px] text-danger"
                  >
                    {paymentError}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      void reconcileCardPayments();
                    }}
                    className="clerk-key h-9 justify-center self-start px-3"
                    style={({ pressed }) => ({ opacity: pressed ? 0.68 : 1 })}
                  >
                    <Text className="font-manrope-medium text-[12.5px] leading-[16px] text-foreground">
                      {t("accounts.list.retryCardPayments")}
                    </Text>
                  </Pressable>
                </View>
              </Animated.View>
            )}
            {accounts.length > 0 && (
              <Animated.View
                key={`overview:${entryKey}`}
                entering={entranceAnimation()}
              >
                <AccountsOverview
                  totals={totals}
                  excludedCount={accounts.length - included.length}
                />
              </Animated.View>
            )}
          </View>
        }
        renderItem={({ item }) =>
          item.key === "everyday" ? (
            <Animated.View
              key={`ledger:${entryKey}`}
              entering={entranceAnimation(
                listEntranceDelay(item.firstEntranceIndex),
              )}
            >
              <AccountLedgerCard
                title={t(`accounts.list.groups.${item.key}`)}
                accounts={item.accounts}
                onAccountPress={openAccount}
              />
            </Animated.View>
          ) : (
            <View className="gap-3">
              <Animated.View
                key={`title:${entryKey}`}
                entering={entranceAnimation(
                  listEntranceDelay(item.firstEntranceIndex),
                )}
              >
                <SectionLabel
                  trailing={<CodePill>{item.accounts.length}</CodePill>}
                >
                  {t(`accounts.list.groups.${item.key}`)}
                </SectionLabel>
              </Animated.View>
              {item.accounts.map((account, index) => (
                <Animated.View
                  key={`${account.id}:${entryKey}`}
                  entering={entranceAnimation(
                    listEntranceDelay(item.firstEntranceIndex + index),
                  )}
                >
                  <AccountFeatureCard
                    account={account}
                    onPress={() => openAccount(account)}
                  />
                </Animated.View>
              ))}
            </View>
          )
        }
        ListEmptyComponent={
          <Animated.View
            key={`empty:${entryKey}`}
            entering={entranceAnimation(listEntranceDelay(0))}
          >
            <ClerkEmptyState
              description={t("accounts.common.empty")}
              icon="wallet"
            />
          </Animated.View>
        }
      />
      <CollapsingHeader
        height={TAB_HEADER_HEIGHT}
        horizontalInset={20}
        headerHidden={headerHidden}
        scrollY={scrollY}
      >
        <TabHeader />
      </CollapsingHeader>
    </View>
  );
}
