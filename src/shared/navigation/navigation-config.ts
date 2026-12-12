import type { TabId, TabItem } from "./types";

export const navigationItems: TabItem[] = [
  { id: "home", href: "/", icon: "home-variant" },
  {
    id: "accounts",
    href: "/accounts",
    icon: "credit-card-chip",
  },
  {
    id: "reports",
    href: "/reports",
    icon: "chart-donut-variant",
  },
  { id: "search", href: "/search", icon: "magnify" },
];

export function getTabFromPathname(pathname: string): TabId {
  if (pathname.startsWith("/accounts")) return "accounts";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/search")) return "search";
  return "home";
}

/** Route name of a tab inside the tabs layout (its file name). */
export function tabRouteName(tabId: TabId) {
  return tabId === "home" ? "index" : tabId;
}

/** Position of a tab in the bottom navigation, from start to end. */
export function tabIndex(tabId: TabId) {
  return navigationItems.findIndex((item) => item.id === tabId);
}
