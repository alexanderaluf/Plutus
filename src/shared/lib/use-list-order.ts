import { useMemo, useState } from "react";

import {
  applyStableOrder,
  hasRelativeReorder,
  mergeStableOrder,
} from "./list-order";

/**
 * A token that changes only when the surviving ids change relative order.
 * Put it in the keys of reorderable rows (or the key of their container) so
 * a data-driven reorder remounts those rows instead of moving native views,
 * which crashes Android release builds (see `list-order.ts`). Adding or
 * removing a row keeps the token, so ordinary saves remount nothing.
 */
export function useReorderKey(ids: readonly string[]): string {
  const [state, setState] = useState(() => ({ ids, generation: 0 }));
  let current = state;
  if (state.ids !== ids) {
    const changed =
      state.ids.length !== ids.length ||
      state.ids.some((id, index) => id !== ids[index]);
    if (changed) {
      current = {
        ids,
        generation:
          state.generation + (hasRelativeReorder(state.ids, ids) ? 1 : 0),
      };
      // Adjusting state during render: React re-renders before committing,
      // so the new keys reach the native tree in the same commit.
      setState(current);
    }
  }
  return `o${current.generation}`;
}

/**
 * Freezes the order of `items` for as long as `resetKey` stays the same.
 * Items seen for the first time are appended; removed items disappear.
 * Use it for rankings that change because of the user's own action on the
 * same screen (e.g. "most used first" pickers), so nothing jumps under the
 * user's finger and no native view is moved.
 */
export function useStableOrder<T>(
  items: readonly T[],
  getId: (item: T) => string,
  resetKey: unknown = null,
): T[] {
  const [state, setState] = useState(() => ({
    resetKey,
    order: items.map(getId),
  }));
  let order = state.order;
  if (!Object.is(state.resetKey, resetKey)) {
    order = items.map(getId);
    setState({ resetKey, order });
  } else {
    const merged = mergeStableOrder(state.order, items.map(getId));
    if (merged !== state.order) {
      order = merged;
      setState({ resetKey, order });
    }
  }
  // `getId` is expected to be stable in meaning; it is not a dependency so
  // inline arrow functions do not defeat the memo.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => applyStableOrder(items, order, getId), [items, order]);
}
