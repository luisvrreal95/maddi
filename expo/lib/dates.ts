// Campaign dates are calendar days. They travel as YYYY-MM-DD and are always built from local parts,
// never through UTC, so a day never shifts.

const two = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function toDateOnly(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function todayDateOnly(): string {
  return toDateOnly(new Date());
}

/** Local start of today plus `days`. */
export function daysFromToday(days: number): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 0, 0, 0, 0);
}

/** "2027-02-01" → "1 feb 2027". */
export function formatDateOnly(dateOnly: string): string {
  const [year = "", month = "1", day = "1"] = dateOnly.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? ""} ${year}`;
}

/** Whole calendar days from `start` to `end`. */
export function daysBetween(start: Date, end: Date): number {
  const a = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const b = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((b - a) / 86_400_000);
}

/** "14:05" today, "ayer", or "3 feb" for an instant. */
export function formatMoment(iso: string): string {
  const date = new Date(iso);
  const age = daysBetween(date, new Date());
  if (age === 0) return `${two(date.getHours())}:${two(date.getMinutes())}`;
  if (age === 1) return "ayer";
  return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ""}`;
}
