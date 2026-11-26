/**
 * Pure helpers that keep keyed lists from issuing native view *moves*.
 *
 * Why: on Android (Fabric + Reanimated layout animations), a keyed reorder
 * makes React emit Remove + Insert for the same native view inside one
 * parent. When that parent is flattened or tracked by Reanimated's
 * layout-animation proxy, the Remove can be dropped and the Insert then
 * crashes the whole app:
 *
 *   IllegalStateException: addViewAt: failed to insert view [N] into parent
 *   [M] at index K — The specified child already has a parent.
 *
 * It was reproduced on a release build: saving a transaction into a
 * category whose usage rank changed re-sorted the category chips of the
 * still-mounted editor and the app crashed right after the record was saved.
 * Inserts and removals are safe; only reorders of surviving items are not.
 */

/**
 * True when the items present in both lists appear in a different relative
 * order. Added or removed ids alone never count as a reorder.
 */
export function hasRelativeReorder(
  previous: readonly string[],
  next: readonly string[],
): boolean {
  if (previous.length === 0 || next.length === 0) return false;
  const nextIds = new Set(next);
  const previousIds = new Set(previous);
  let cursor = 0;
  for (const id of previous) {
    if (!nextIds.has(id)) continue;
    while (cursor < next.length && !previousIds.has(next[cursor])) cursor++;
    if (cursor >= next.length || next[cursor] !== id) return true;
    cursor++;
  }
  return false;
}

/**
 * Keeps a first-seen order: ids already shown keep their place, ids seen for
 * the first time are appended in their incoming order. Removed ids stay in
 * the returned order so a record that comes back keeps its slot; callers
 * drop ids that no longer exist when rendering.
 */
export function mergeStableOrder(
  frozen: readonly string[],
  incoming: readonly string[],
): string[] {
  const known = new Set(frozen);
  const added = incoming.filter((id) => !known.has(id));
  return added.length ? [...frozen, ...added] : (frozen as string[]);
}

/** `items` arranged by `order`; items whose id is not in `order` follow. */
export function applyStableOrder<T>(
  items: readonly T[],
  order: readonly string[],
  getId: (item: T) => string,
): T[] {
  const byId = new Map<string, T>();
  for (const item of items) byId.set(getId(item), item);
  const result: T[] = [];
  for (const id of order) {
    const item = byId.get(id);
    if (item === undefined) continue;
    result.push(item);
    byId.delete(id);
  }
  for (const item of byId.values()) result.push(item);
  return result;
}

/**
 * For short lists (a handful of rows) rendered without hooks: put this in
 * each row's key so any reorder — or any change of membership — remounts the
 * rows instead of moving native views. Use `useReorderKey` for long lists.
 */
export function listOrderSignature(ids: readonly string[]): string {
  return ids.join("|");
}
