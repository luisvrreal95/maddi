import { z } from "zod/v4";

export const Booking = z.object({
  id: z.string(),
  billboardId: z.string(),
  billboardTitle: z.string(),
  billboardPhoto: z.string().nullable(),
  // Date-only (YYYY-MM-DD), read as local calendar days.
  startDate: z.string(),
  endDate: z.string(),
  days: z.number(),
  totalPrice: z.number(),
  // pending, approved, rejected or cancelled; newer backends may add more.
  status: z.string(),
  message: z.string().nullable(),
  // True when the caller requested it; false when it is a request on the caller's billboard.
  requestedByMe: z.boolean(),
  // The other party: the owner for the business, the business for the owner.
  counterpartName: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
