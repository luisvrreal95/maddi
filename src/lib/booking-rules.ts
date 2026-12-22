// Maddi's booking rules, shared by every way a booking is requested. Dates are date-only strings (YYYY-MM-DD)
// and are always read as local calendar days, never through UTC.

export const MIN_BOOKING_MESSAGE_LENGTH = 20;
export const DEFAULT_MIN_ADVANCE_DAYS = 7;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The day's position on the calendar, or null when the text is not a real date. */
export function dayNumber(dateOnly: string): number | null {
  const match = DATE_ONLY.exec(dateOnly);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return Math.round(utc / 86_400_000);
}

/** Real days between the two dates. */
export function campaignDays(startDate: string, endDate: string): number {
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  if (start === null || end === null) return 0;
  return end - start;
}

/** Days / 30, rounded to 2 decimals. */
export function monthsEquivalent(days: number): number {
  return Math.round((days / 30) * 100) / 100;
}

export function bookingTotal(days: number, pricePerMonth: number): number {
  return Math.round(monthsEquivalent(days) * pricePerMonth * 100) / 100;
}

export function rangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && endA >= startB;
}

export interface BookingRequest {
  startDate: string;
  endDate: string;
  message: string;
  /** Today as YYYY-MM-DD in the place the request is made. */
  today: string;
  minCampaignDays: number | null;
  minAdvanceDays: number | null;
}

/** The reason a request cannot be sent, in the words shown to the person, or null when it can. */
export function bookingProblem(request: BookingRequest): string | null {
  const start = dayNumber(request.startDate);
  const end = dayNumber(request.endDate);
  const today = dayNumber(request.today);
  if (start === null || end === null || today === null) return "Selecciona fechas de inicio y fin";
  if (end <= start) return "La fecha de fin debe ser posterior a la de inicio";
  const advance = request.minAdvanceDays ?? DEFAULT_MIN_ADVANCE_DAYS;
  if (start - today < advance) {
    return advance === 1
      ? "La campaña debe iniciar al menos 1 día después de hoy"
      : `La campaña debe iniciar al menos ${advance} días después de hoy`;
  }
  const minimum = request.minCampaignDays ?? 0;
  if (end - start < minimum) return `La duración mínima de la campaña es ${minimum} días`;
  if (request.message.trim().length < MIN_BOOKING_MESSAGE_LENGTH) {
    return `El mensaje al propietario debe tener al menos ${MIN_BOOKING_MESSAGE_LENGTH} caracteres`;
  }
  return null;
}
