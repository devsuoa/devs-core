function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "1 year, 3 months" / "5 months" / "12 days". */
export function formatMembershipDuration(days: number, months: number): string {
  if (months >= 12) {
    const years = Math.floor(months / 12);
    const rest = months % 12;
    return rest > 0 ? `${plural(years, "year")}, ${plural(rest, "month")}` : plural(years, "year");
  }
  if (months >= 1) return plural(months, "month");
  return plural(Math.max(0, days), "day");
}

export function formatWrappedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric" });
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-NZ");
}
