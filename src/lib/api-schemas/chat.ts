import { z } from "zod/v4";

export const Conversation = z.object({
  id: z.string(),
  billboardId: z.string(),
  billboardTitle: z.string(),
  billboardPhoto: z.string().nullable(),
  otherUserId: z.string(),
  otherName: z.string(),
  lastMessage: z.string().nullable(),
  lastMessageAt: z.iso.datetime({ offset: true }),
  unread: z.number(),
});

export const Message = z.object({
  id: z.string(),
  mine: z.boolean(),
  // Empty when the message is a booking card.
  text: z.string(),
  // Set when the message announces a booking request.
  booking: z
    .object({ billboardTitle: z.string(), startDate: z.string(), endDate: z.string(), totalPrice: z.number() })
    .nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

const SYSTEM_BOOKING = "__SYSTEM_BOOKING__";

export function bookingMessageContent(card: {
  bookingId: string;
  billboardTitle: string;
  startDate: string;
  endDate: string;
  totalPrice: number;
}): string {
  return `${SYSTEM_BOOKING}${JSON.stringify(card)}`;
}

function parseBooking(content: string): z.input<typeof Message>["booking"] {
  if (!content.startsWith(SYSTEM_BOOKING)) return null;
  try {
    const raw = JSON.parse(content.slice(SYSTEM_BOOKING.length)) as Record<string, unknown>;
    return {
      billboardTitle: String(raw["billboardTitle"] ?? ""),
      startDate: String(raw["startDate"] ?? ""),
      endDate: String(raw["endDate"] ?? ""),
      totalPrice: Number(raw["totalPrice"] ?? 0),
    };
  } catch {
    return null;
  }
}

export function toMessage(
  row: { id: string; sender_id: string; content: string; created_at: string },
  userId: string,
): z.input<typeof Message> {
  const booking = parseBooking(row.content);
  return {
    id: row.id,
    mine: row.sender_id === userId,
    text: booking ? "" : row.content,
    booking,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** One line for the conversation list. */
export function messagePreview(content: string): string {
  return content.startsWith(SYSTEM_BOOKING) ? "Solicitud de reserva" : content;
}
