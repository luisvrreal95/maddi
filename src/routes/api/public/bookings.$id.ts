import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPatch } from "@/lib/api-route";
import { Booking } from "@/lib/api-schemas/booking";
import { BOOKING_COLUMNS, formatDateOnly, notifyByEmail, toBookings } from "@/lib/bookings.server";

export const Route = createFileRoute("/api/public/bookings/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "decideBooking",
        summary:
          "Moves a pending request: the business cancels it; the billboard's owner approves or rejects it.",
        input: z.object({ id: z.uuid(), action: z.enum(["cancel", "approve", "reject"]) }),
        output: Booking,
        handler: async ({ input, supabase, userId }) => {
          const { data: booking, error } = await supabase
            .from("bookings")
            .select(BOOKING_COLUMNS)
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!booking) throw apiError(404, "Reserva no encontrada");
          if (booking.status !== "pending") throw apiError(409, "Esta solicitud ya fue respondida");

          const { data: billboard, error: billboardError } = await supabase
            .from("billboards")
            .select("id, owner_id, title, is_digital")
            .eq("id", booking.billboard_id)
            .maybeSingle();
          if (billboardError) throw billboardError;

          const isBusiness = booking.business_id === userId;
          const isOwner = billboard?.owner_id === userId;
          if (input.action === "cancel" ? !isBusiness : !isOwner) {
            throw apiError(403, "No puedes responder esta solicitud");
          }

          const status = input.action === "cancel" ? "cancelled" : input.action === "approve" ? "approved" : "rejected";
          const { data: updated, error: updateError } = await supabase
            .from("bookings")
            .update({ status })
            .eq("id", booking.id)
            .eq("status", "pending")
            .select(BOOKING_COLUMNS)
            .maybeSingle();
          if (updateError) {
            if (/solapan/.test(updateError.message)) {
              throw apiError(409, "Esas fechas ya fueron reservadas por otra campaña");
            }
            throw updateError;
          }
          if (!updated) throw apiError(409, "Esta solicitud ya fue respondida");

          if (billboard && input.action !== "cancel") {
            // An approved campaign takes its dates off the calendar, except on digital screens.
            if (input.action === "approve" && !billboard.is_digital) {
              const { error: blockError } = await supabase.from("blocked_dates").insert({
                billboard_id: booking.billboard_id,
                start_date: booking.start_date,
                end_date: booking.end_date,
                reason: `Campaña aprobada #${booking.id.slice(0, 8)}`,
              });
              if (blockError) console.error("[bookings] could not block the approved dates", blockError.message);
            }
            const { data: profiles } = await supabase
              .from("profiles")
              .select("user_id, full_name")
              .in("user_id", [booking.business_id, userId]);
            const business = profiles?.find((profile) => profile.user_id === booking.business_id);
            const owner = profiles?.find((profile) => profile.user_id === userId);
            const dates = {
              billboardTitle: billboard.title.trim(),
              startDate: formatDateOnly(booking.start_date),
              endDate: formatDateOnly(booking.end_date),
            };
            await notifyByEmail(supabase, {
              type: input.action === "approve" ? "booking_confirmed" : "booking_rejected",
              recipientName: business?.full_name || "Anunciante",
              userId: booking.business_id,
              entityId: booking.id,
              data:
                input.action === "approve"
                  ? { ...dates, totalPrice: Number(booking.total_price), ownerName: owner?.full_name || "Propietario" }
                  : { ...dates, reason: "" },
            });
          }

          const [result] = await toBookings(supabase, userId, [updated]);
          if (!result) throw new Error("Booking was updated but could not be read back");
          return result;
        },
      }),
    ),
  },
});
