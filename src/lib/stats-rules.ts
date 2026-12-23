// How Maddi's figures are worked out, shared by every place that shows them.
import { dayNumber } from "@/lib/booking-rules";

/** Monthly impressions are estimated as the daily average × 30. */
export function monthlyImpressions(daily: number): number {
  return Math.round(daily * 30);
}

/** Share of billboards with a campaign running today, as a whole percentage. */
export function occupancyPercent(billboards: number, withActiveCampaign: number): number {
  return billboards > 0 ? Math.round((withActiveCampaign / billboards) * 100) : 0;
}

/** True when an approved campaign is running on that day. */
export function isRunning(startDate: string, endDate: string, today: string): boolean {
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  const now = dayNumber(today);
  return start !== null && end !== null && now !== null && start <= now && now <= end;
}

/** Days a campaign has already run: 0 before it starts, its whole length once it is over. */
export function daysRun(startDate: string, endDate: string, today: string): number {
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  const now = dayNumber(today);
  if (start === null || end === null || now === null || now < start) return 0;
  return Math.min(now, end) - start + 1;
}

/** Why these dates cannot be blocked, or null when they can. */
export function blockProblem(startDate: string, endDate: string): string | null {
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  if (start === null || end === null) return "Elige las fechas a bloquear.";
  if (end < start) return "La fecha final no puede ser anterior a la inicial.";
  return null;
}
