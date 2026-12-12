# Android mount-crash safety: saving must never crash the app

**Mandatory reading** before you change any screen that creates, edits or
deletes records, any list, any sort or ranking that a screen renders, any
`View` whose props depend on state (saving, busy, selected, first/last row,
excluded, …), or the versions of `react-native` / `react-native-reanimated`.

This is the companion of [`database-safety.md`](database-safety.md). That
document keeps **SQLite** writes safe. This one keeps the **screen** alive
while the saved data is shown. Both failures look the same to a user ("the
app crashed when I saved"), so check both.

If a task seems to require breaking a rule below, stop and ask the
maintainer. A working debug build, Metro, iOS or a quick tap-through proves
nothing: every crash described here appeared only in Android **release**
builds, and only for some data.

---

## 1. What went wrong (November 2026)

Users of the Google Play build reported: "I press **Add transaction**, the
transaction is created, and then the app crashes." It happened only
sometimes.

It was reproduced on a Samsung A54 (Android 17) with the installed release
APK, using `adb logcat -b crash`:

```
FATAL EXCEPTION: main
java.lang.IllegalStateException: addViewAt: failed to insert view [2478] into parent [2588] at index 6
  at com.facebook.react.fabric.mounting.SurfaceMountingManager.addViewAt(SurfaceMountingManager.kt:372)
  ...
Caused by: java.lang.IllegalStateException: The specified child already has a parent.
  You must call removeView() on the child's parent first.
  at com.facebook.react.views.view.ReactClippingViewManager.addView(ReactClippingViewManager.kt:36)
```

The record **was** saved. The crash happened about 0.4 s later, while React
Native was drawing the new data on screens that were still mounted.

**Cause.** The transaction editor shows categories "most used first"
(`rankRootCategories`). Saving a transaction raises its category's usage
count. When that changed the category's **rank**, the editor, which was still
on screen, re-sorted its category chips. React turned that re-sort into a
*move* of an existing native view inside the same parent: *remove* plus
*insert*. On Android, with Fabric (new architecture) and Reanimated 4's
layout-animation layer between React and the native views, the *remove* half
can be lost when the parent was flattened. The *insert* then finds the view
still attached and the app is killed.

That is why it was "sometimes":

| Test on the device                          | Category rank changes? | Result                 |
|---------------------------------------------|------------------------|------------------------|
| Save into the #1 category ("Project Aurora")| No                     | Saved, no crash        |
| Save into a low category ("Shopping", 0 uses)| Yes, it jumps up      | Saved, **then crash**  |

The same APK also showed `database is locked`. That was the separate
SQLite incident from `database-safety.md`: the device had a build from
before that fix.

### The same crash family, found by auditing every write

The incident fix was followed by an audit of all 24 places that write data
(section 6). It found two more ways to cause the identical crash:

1. **Reorders of mounted rows** in any list sorted by a value a save can
   change: Home (edited dates, budgets by % spent), Budgets and Categories
   (by amount or name), Recurring (by next due date), Reports (categories
   by amount), Search (results, quick-filter chips by count), account,
   budget and category details, transaction history in the detail sheet,
   credit holds (by end date), per-currency activity totals (by volume)
   and AI chat history (by last message).
2. **Flattening flips**: a plain `View` whose only visual property is
   conditional, so it switches between "flattened away" and "real native
   view" when state changes. Fabric then re-parents **all** of its children
   at once. Examples that existed: `pointerEvents={busy ? "none" : "auto"}`
   in the budget editor, `opacity` only when an account is excluded from
   totals (toggled by **account edit**), a border only on non-last rows, and
   a background only on the active chat.

---

## 2. How React Native decides whether a View exists natively

Fabric **flattens** a `View` (removes it from the native tree and gives its
children to the nearest real ancestor) unless it has at least one of these
(from `ViewShadowNode::initialize` in React Native 0.88):

- `collapsable={false}`
- `pointerEvents="none"` or `"box-only"` (not `"auto"` or `"box-none"`)
- `nativeID`, `testID`, `accessible`, `accessibilityElementsHidden`,
  `accessibilityViewIsModal`, `importantForAccessibility` other than `"auto"`
- `opacity` other than 1, any `transform`, a positioned `zIndex`,
  `display: "none"`, `overflow: "hidden"`
- a meaningful `backgroundColor`, any border width, a shadow, `boxShadow`,
  `filter`, `mixBlendMode`, `isolation`, outline, background image
- **any event listener**: `onLayout`, touch and responder handlers (so every
  `Pressable` is always a real view)
- Android: `elevation`, `focusable`, a ripple (`nativeBackground`)

Tailwind/Uniwind classes count as the styles they produce: `bg-*`,
`border*`, `opacity-*`, `shadow*`, `overflow-hidden`, `hidden`, `z-*`,
`translate/rotate/scale-*`.

`Animated.View` (React Native) and `Animated.View` (Reanimated) always set
`collapsable={false}`, so they are never flattened. **Only plain `View`s can
flip.**

---

## 3. Hard rules: never do these

1. **Never re-sort rows that are already on screen without changing their
   keys.** If a list's order comes from data a save can change (usage
   counts, amounts, percentages, balances, dates, names, "last used"), a
   reorder must **remount** the rows, not move them. Use one of the patterns
   in section 4. Inserts and deletes are safe: adding a row at the top of a
   date-sorted list is fine. Changing the **relative order** of rows that
   stay is not.
2. **Never re-rank a picker while the user is on it.** "Most used first"
   rankings (`rankRootCategories`, `budgetCategoryOptions`) are taken once
   when the screen opens (and when its type changes) and then frozen with
   `useStableOrder`. The user's own save, "Save & add another", a processed
   recurring payment or an AI change must not move the chips. It also stops
   chips jumping under the user's finger.
3. **Never let a plain `View` switch between flattened and real with
   state.** If any flattening-relevant prop or class is conditional
   (`busy`, `isSaving`, `selected`, `isExcluded`, `index > 0`, `isLast`,
   `activeId`, …), either give the View `collapsable={false}` or make it
   always real (e.g. a static `bg-*`). `pointerEvents={x ? "none" : "auto"}`
   is the most common case.
4. **Never "fix" this crash with `removeClippedSubviews`, try/catch around
   rendering, delays, or `key={Math.random()}`.** The crash happens in
   native mounting code, which JavaScript can't catch. Random keys remount
   on every render and destroy performance and input focus.
5. **Never key reorderable rows by array index alone.** It hides the problem
   in one place and creates wrong-row state bugs elsewhere. Keep the stable
   record id and **add** the order token (section 4).
6. **Never report success before the write resolves, and never leave a
   write's rejection unhandled.** Every `updateDocument`, `upsertRecord`,
   `removeRecord` and `replaceDocument` is awaited inside `try/catch` (or
   returned to a caller that catches it) and shows an error. Navigation
   happens only after the awaited commit. (This one is also in AGENTS.md.)

---

## 4. Required patterns

Helpers live in `src/shared/lib/list-order.ts` (pure, unit tested) and
`src/shared/lib/use-list-order.ts` (hooks).

### Long or virtualized lists: `useReorderKey`

Returns a token that changes **only** when surviving ids change relative
order. Put it in every row key. A reorder remounts the rows; a normal insert
or delete changes nothing.

```tsx
import { useReorderKey } from "@/shared/lib/use-list-order";

const rowOrderKey = useReorderKey(
  useMemo(() => rows.map((row) => `${row.kind}:${row.id}`), [rows]),
);
const keyExtractor = useCallback(
  (row: Row) => `${rowOrderKey}:${row.kind}:${row.id}`,
  [rowOrderKey],
);

<FlatList data={rows} keyExtractor={keyExtractor} … />
```

If the list also registers rows by key elsewhere (e.g. `VisibleFadeRow`
`rowKey`), use the **same** `keyExtractor(item)` there.

Call the hook before any early `return` (rules of hooks).

### Short lists (a handful of rows), no hooks: `listOrderSignature`

```tsx
import { listOrderSignature } from "@/shared/lib/list-order";

const order = listOrderSignature(items.map((item) => item.id));
{items.map((item) => <Row key={`${order}:${item.id}`} … />)}
```

Any reorder or membership change remounts these few rows. That is cheap for
up to roughly 10 rows; use `useReorderKey` for anything longer.

### A container that is easier to remount as a whole

Put the token in the container's key, as Reports does for the spending
breakdown:

```tsx
const sliceOrderKey = useReorderKey(useMemo(() => flow.slices.map((s) => s.id), [flow.slices]));
<SpendingBreakdown key={`pie:${periodKey}:${sliceOrderKey}`} flow={flow} />
```

### Rankings the user picks from: `useStableOrder`

```tsx
import { useStableOrder } from "@/shared/lib/use-list-order";

const ranked = useMemo(() => rankRootCategories(document, categories, type), [document, categories, type]);
// Frozen for this screen; reset when `type` changes; new categories are appended.
const rootCategories = useStableOrder(ranked, categoryId, type);
```

`categoryId` must be a module-level function (`(c) => c.id`), not an inline
arrow.

### A View whose look depends on state

```tsx
// Wrong: flattened while idle, real while saving; children re-parent mid-save.
<View pointerEvents={isSaving ? "none" : "auto"} style={styles.form}>

// Right
<View collapsable={false} pointerEvents={isSaving ? "none" : "auto"} style={styles.form}>

// Wrong: only non-last rows get a border, so deleting the last row flips its neighbour.
<View className={isLast ? "" : "border-b border-border"}>

// Right
<View collapsable={false} className={isLast ? "" : "border-b border-border"}>
```

---

## 5. Automated guards

`tests/list-order.test.cjs` runs with `node --test tests/*.test.cjs` and fails
when:

- the transaction editor or budget editor stops freezing its ranking;
- a guarded list drops its order token from its row keys;
- `scripts/audit-view-flattening.cjs` finds **any** plain `View` whose
  flattening depends on state;
- `hasRelativeReorder` / `mergeStableOrder` / `applyStableOrder` change
  behaviour.

Run the audit on its own while you work:

```sh
node scripts/audit-view-flattening.cjs        # file:line and the reason, exit 1 if any
```

It resolves `StyleSheet.create` entries and Tailwind classes in the same
file. If a View is safe for a reason it can't see, for example a `style`
prop that every caller fills with margins only, waive it on one of the two
lines above the element **with the reason**:

```tsx
// flattening-audit: every caller passes layout-only style (margins).
return <View style={style}>{children}</View>;
```

Don't waive a View just to make the test pass. Pin it with
`collapsable={false}` instead.

The audit **can't** find re-sorts. When you add or change a `.sort`,
`sortProjection`, `toSorted`, `reverse` or ranking whose result is rendered,
apply section 4 and add the file to the guarded list in
`tests/list-order.test.cjs`.

---

## 6. Audit of every write (2026-11-26)

Every call to `updateDocument`, `upsertRecord`, `removeRecord` and
`replaceDocument` in `src/` was checked. For each one, the check covered: the
write is awaited and its failure is shown; the screens mounted while it
commits (the screen itself, the stack below it, and the Home, Accounts,
Reports and Search tabs, which stay mounted once visited) have no
unguarded re-sort and no flattening flip. SQL writes go only through the
write gate (`database-safety.md`).

| Area | Writer | What it changes | Status |
|---|---|---|---|
| Transactions | `transaction-editor-screen.tsx` `persist` | create, edit, copy, save & add another, template | ranking frozen; chip wrapper pinned; "More save options" menu fixed (it never opened for new transactions) |
| Transactions | `transaction-detail-sheet.tsx` `confirmDelete` | delete | history rows keyed by order |
| Accounts | `account-create-screen.tsx` | create, edit (type, balance, exclude, default) | excluded-row opacity pinned (4 card variants) |
| Accounts | `account-details-screen.tsx` | delete account | timeline, credit holds and currency totals keyed by order |
| Budgets | `budget-editor-screen.tsx` | create, edit | ranking frozen; 2 `pointerEvents` toggles and the pill icon pinned |
| Budgets | `budget-details-screen.tsx` `mutate` | delete, show on Home | transaction list keyed by order |
| Budgets | `budget-transaction-sheet.tsx` `save` | assign transactions | Home/Budgets lists keyed by order |
| Categories | `category-editor-screen.tsx`, `category-delete-sheet.tsx` | create, edit, delete | Categories screen (roots and sub-rows) and details keyed by order |
| Recurring | `recurring-editor-screen.tsx`, `recurring-details-screen.tsx` `change`, `use-recurring-actions.ts` | create, edit, archive, delete, pay, skip, pay all | Recurring screen sections keyed by order; Home recurring rows keyed |
| Profiles | `profile-provider.tsx`, `user-editor-screen.tsx`, `profile-delete-sheet.tsx`, `manage-profiles-screen.tsx` | create, edit, delete, switch | switching now awaits and shows an error; Home list remounts per profile |
| Settings | theme, language, security, amount visibility | `_local` preferences | settings rows with conditional borders pinned |
| Backup | `backup-management.tsx` | restore (replace) | staged flow unchanged; whole tree re-renders under new data |
| Onboarding | `onboarding-screen.tsx`, `onboarding-gate.tsx` | setup, demo, recovery reset | errors shown by the recovery screen |
| AI | `local-ai-screen.tsx`, `chat-history-list.tsx` (was `chat-history-sheet.tsx`), `proposal-store.ts`, `ai-settings-screen.tsx` | chats, rename, pin, delete, AI-proposed changes, model | chat history keyed by order; active-row background pinned; proposal rows pinned |
| Reports, Search | (read only) | — | breakdown, quick-filter chips and results keyed by order |

Verified on a device (release APK, installed over the previous build):
transaction create into a re-ranking category (the original crash), save &
add another (twice), transaction edit that moves a row to another day,
Reports re-ranking while the tab is mounted, transaction delete (7 in a
row), and account create, edit (Bank → Savings) and delete. All passed with
no crash and nothing in `adb logcat -b crash`.

---

## 7. Checklist for every change

- [ ] Does any rendered list get its order from data a save can change?
      Then it uses `useReorderKey`, `listOrderSignature` or `useStableOrder`,
      and it is listed in `tests/list-order.test.cjs`.
- [ ] Does any plain `View` have a visual or accessibility prop, class or
      `pointerEvents` that depends on state? Then it has
      `collapsable={false}`. `node scripts/audit-view-flattening.cjs` prints 0.
- [ ] Is every write awaited inside `try/catch` with an error shown, and
      does navigation happen only after it resolves?
- [ ] `node --test tests/*.test.cjs` passes (including `list-order` and the
      database-safety tests).
- [ ] For any change to a create, edit or delete flow: test it on an Android
      **release** build (section 8), with a record whose save **changes an
      order** (a rarely used category, a date moved to another day, an amount
      that overtakes another category).

---

## 8. How to reproduce and verify on a device

The APK in `apk-build-commands.md` is signed with `android/app/debug.keystore`.
Install it **over** the existing app (`adb install -r`, never uninstall
first) so real data and the upgrade path are exercised.

```sh
adb logcat -c                                   # clear logs
# … reproduce in the app …
adb logcat -b crash -d                          # Java crash with stack trace
adb logcat -d | grep -E "addViewAt|already has a parent|SoftException|FATAL"
adb shell pidof com.plutus.budgettracker        # empty = the app died
```

Release builds do not print JavaScript logs, so an in-app error dialog (like
`database is locked`) appears only on screen; take a screenshot with
`adb exec-out screencap -p > shot.png`. `adb shell uiautomator dump` gives
exact element bounds and accessibility labels for scripted taps.

If `addViewAt … already has a parent` ever appears again:

1. Note what was saved and which screens were mounted (including tabs
   visited earlier).
2. Check whether the save changed the **order** of something on those
   screens, and repeat the save with data that does not change the order.
   If only the order-changing save crashes, find the list and apply section 4.
3. Run `node scripts/audit-view-flattening.cjs`.
4. Only after that, look at library upgrades (`react-native`,
   `react-native-reanimated`, `react-native-worklets`), and treat them as
   storage-level changes (full validation in `database-safety.md` §5).
