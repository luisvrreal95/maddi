import type { z } from "zod/v4";

import type { ApiContext } from "@/lib/api-route";
import type { Booking } from "@/lib/api-schemas/booking";
import { campaignDays } from "@/lib/booking-rules";

type Db = ApiContext<unknown, string>["supabase"];

export const BOOKING_COLUMNS =
  "id, billboard_id, business_id, start_date, end_date, total_price, status, notes, created_at";

export interface BookingRow {
  id: string;
  billboard_id: string;
  business_id: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: string;
  notes: string | null;
  created_at: string;
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "2027-02-01" → "1 feb 2027", read as a calendar day with no timezone shift. */
export function formatDateOnly(dateOnly: string): string {
  const [year = "", month = "1", day = "1"] = dateOnly.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? ""} ${year}`;
}

function displayName(profile: { full_name: string; company_name: string | null } | undefined): string | null {
  if (!profile) return null;
  return (profile.company_name ?? "").trim() || profile.full_name.trim() || null;
}

/** Adds the billboard and the other party to each booking row the caller can see. */
export async function toBookings(supabase: Db, userId: string, rows: BookingRow[]): Promise<z.input<typeof Booking>[]> {
  if (rows.length === 0) return [];
  const billboardIds = [...new Set(rows.map((row) => row.billboard_id))];
  const { data: billboards, error } = await supabase
    .from("billboards")
    .select("id, owner_id, title, image_url, image_urls")
    .in("id", billboardIds);
  if (error) throw error;
  const billboardById = new Map(billboards.map((billboard) => [billboard.id, billboard]));

  const counterpartIds = new Set<string>();
  for (const row of rows) {
    if (row.business_id !== userId) counterpartIds.add(row.business_id);
    else {
      const ownerId = billboardById.get(row.billboard_id)?.owner_id;
      if (ownerId) counterpartIds.add(ownerId);
    }
  }
  const names = new Map<string, string | null>();
  if (counterpartIds.size > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("user_id, full_name, company_name")
      .in("user_id", [...counterpartIds]);
    if (profilesError) throw profilesError;
    for (const profile of profiles) names.set(profile.user_id, displayName(profile));
  }

  return rows.map((row) => {
    const billboard = billboardById.get(row.billboard_id);
    const requestedByMe = row.business_id === userId;
    const counterpartId = requestedByMe ? billboard?.owner_id : row.business_id;
    return {
      id: row.id,
      billboardId: row.billboard_id,
      billboardTitle: billboard?.title.trim() ?? "Espectacular",
      billboardPhoto: billboard?.image_urls?.[0] ?? billboard?.image_url ?? null,
      startDate: row.start_date,
      endDate: row.end_date,
      days: campaignDays(row.start_date, row.end_date),
      totalPrice: Number(row.total_price),
      status: row.status,
      message: row.notes,
      requestedByMe,
      counterpartName: counterpartId ? (names.get(counterpartId) ?? null) : null,
      createdAt: new Date(row.created_at).toISOString(),
    };
  });
}

/** Sends one of Maddi's notification emails as the caller. A failed email never fails the booking. */
export async function notifyByEmail(
  supabase: Db,
  body: {
    type: string;
    recipientName: string;
    userId: string;
    entityId: string;
    data: Record<string, string | number>;
  },
): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke("send-notification-email", { body });
    if (error) console.error("[bookings] notification email failed", body.type, error.message);
  } catch (error) {
    console.error("[bookings] notification email failed", body.type, error);
  }
}
