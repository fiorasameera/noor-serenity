export function sortOrderedMap<T extends { order: number }>(
  map?: Record<string, T>,
): (T & { id: string })[] {
  if (!map) return [];
  return Object.entries(map)
    .map(([id, value]) => ({ id, ...value }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function buildOrderUpdates<T extends { id: string; order: number }>(
  basePath: string,
  items: T[],
  index: number,
  direction: -1 | 1,
): Record<string, number> | null {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= items.length) return null;

  const reordered = [...items];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(targetIndex, 0, moved);

  const updates: Record<string, number> = {};
  reordered.forEach((item, idx) => {
    updates[`${basePath}/${item.id}/order`] = idx + 1;
  });
  return updates;
}
