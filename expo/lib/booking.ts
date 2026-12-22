// The same arithmetic the backend applies when it creates the booking (src/lib/booking-rules.ts); the backend's
// figure is the one that is saved.
export const MIN_BOOKING_MESSAGE_LENGTH = 20;
export const DEFAULT_MIN_ADVANCE_DAYS = 7;

export function bookingTotal(days: number, pricePerMonth: number): number {
  const months = Math.round((days / 30) * 100) / 100;
  return Math.round(months * pricePerMonth * 100) / 100;
}
