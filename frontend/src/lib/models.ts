export type ModelSummary = {
  id: string;
  name: string;
};

function compareText(left: string, right: string): number {
  return left.localeCompare(right, undefined, {
    sensitivity: "base",
    numeric: true,
  });
}

export function sortModels<T extends ModelSummary>(models: readonly T[]): T[] {
  return [...models].sort(
    (left, right) =>
      compareText(left.name, right.name) || compareText(left.id, right.id),
  );
}

export function filterModels<T extends ModelSummary>(
  models: readonly T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return [...models];
  }
  return models.filter(
    (model) =>
      model.id.toLowerCase().includes(needle) ||
      model.name.toLowerCase().includes(needle),
  );
}
