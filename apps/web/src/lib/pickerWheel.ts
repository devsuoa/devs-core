/**
 * Detent for a picker wheel: it lingers near the selected item and catches up quickly as it nears
 * the halfway point, where the selection flips to the next item. Continuous at the halfway point.
 */
export function wheelOffset(position: number) {
  const selected = Math.round(position);
  const d = position - selected; // -0.5..0.5
  return selected + Math.sign(d) * 0.5 * Math.abs(2 * d) ** 3;
}

/**
 * Where a wheel should be, in items, given where its cards are on screen.
 * centers: each card's middle, from the top of the screen; mid: the middle of the screen;
 * itemOf: which wheel item each card belongs to (cards of one item sit next to each other).
 */
export function wheelPosition(centers: number[], mid: number, itemOf: number[]) {
  if (centers.length === 0) return 0;
  if (mid <= centers[0]) return itemOf[0];
  for (let k = 0; k < centers.length - 1; k++) {
    if (mid < centers[k + 1]) {
      const t = (mid - centers[k]) / (centers[k + 1] - centers[k]);
      return itemOf[k] + (itemOf[k + 1] - itemOf[k]) * t;
    }
  }
  return itemOf[itemOf.length - 1];
}
