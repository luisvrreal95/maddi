import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Booking } from "@/lib/api-schemas/booking";
import { bookingMessageContent } from "@/lib/api-schemas/chat";
import { bookingProblem, bookingTotal, campaignDays, rangesOverlap } from "@/lib/booking-rules";
import { BOOKING_COLUMNS, formatDateOnly, notifyByEmail, toBookings } from "@/lib/bookings.server";

const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const Route = createFileRoute("/api/public/bookings")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBookings",
        summary: "The caller's booking requests and the requests on the caller's billboards, newest first.",
        output: z.object({ bookings: z.array(Booking) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("bookings")
            .select(BOOKING_COLUMNS)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          return { bookings: await toBookings(supabase, userId, data) };
        },
      }),
      apiPost({
        name: "createBooking",
        summary: "A business asks an owner for a campaign on a billboard. The owner approves or rejects it.",
        input: z.object({
          billboardId: z.uuid(),
          startDate: DateOnly,
          endDate: DateOnly,
          message: z.string().trim().max(2000),
          // Today on the phone's calendar, so the advance rule follows the person's own day.
          today: DateOnly,
        }),
        output: Booking,
        handler: async ({ input, supabase, userId }) => {
          const { data: billboard, error: billboardError } = await supabase
            .from("billboards")
            .select(
              "id, owner_id, title, price_per_month, is_available, pause_reason, is_digital, min_campaign_days, min_advance_booking_days",
            )
            .eq("id", input.billboardId)
            .maybeSingle();
          if (billboardError) throw billboardError;
          if (!billboard || !billboard.is_available || billboard.pause_reason) {
            throw apiError(409, "Este espectacular no está disponible actualmente");
          }
          if (billboard.owner_id === userId) throw apiError(403, "No puedes reservar tu propio espectacular");

          // The phone's day is trusted only within one day of the server's, which covers every timezone.
          const serverToday = new Date().toISOString().slice(0, 10);
          const drift = Math.abs(campaignDays(serverToday, input.today));
          const today = drift <= 1 ? input.today : serverToday;

          const problem = bookingProblem({
            startDate: input.startDate,
            endDate: input.endDate,
            message: input.message,
            today,
            minCampaignDays: billboard.min_campaign_days,
            minAdvanceDays: billboard.min_advance_booking_days,
          });
          if (problem) throw apiError(400, problem);

          if (!billboard.is_digital) {
            const { data: blocked, error: blockedError } = await supabase
              .from("blocked_dates")
              .select("start_date, end_date")
              .eq("billboard_id", billboard.id)
              .lte("start_date", input.endDate)
              .gte("end_date", input.startDate)
              .limit(1);
            if (blockedError) throw blockedError;
            const taken = blocked.some((range) =>
              rangesOverlap(input.startDate, input.endDate, range.start_date, range.end_date),
            );
            if (taken) throw apiError(409, "Las fechas seleccionadas ya están reservadas");
          }

          const days = campaignDays(input.startDate, input.endDate);
          const totalPrice = bookingTotal(days, Number(billboard.price_per_month));
          const { data: booking, error } = await supabase
            .from("bookings")
            .insert({
              billboard_id: billboard.id,
              business_id: userId,
              start_date: input.startDate,
              end_date: input.endDate,
              total_price: totalPrice,
              status: "pending",
              notes: input.message,
            })
            .select(BOOKING_COLUMNS)
            .single();
          if (error) {
            if (error.code === "42501") throw apiError(403, "Solo las cuentas de negocio pueden solicitar reservas");
            if (/solapan/.test(error.message)) throw apiError(409, "Las fechas seleccionadas ya están reservadas");
            throw error;
          }

          const startLabel = formatDateOnly(input.startDate);
          const endLabel = formatDateOnly(input.endDate);
          const title = billboard.title.trim();

          // The request opens (or continues) the chat with the owner, as on the website.
          try {
            const { data: existing } = await supabase
              .from("conversations")
              .select("id")
              .eq("billboard_id", billboard.id)
              .eq("business_id", userId)
              .maybeSingle();
            let conversationId = existing?.id;
            if (!conversationId) {
              const { data: created, error: conversationError } = await supabase
                .from("conversations")
                .insert({ billboard_id: billboard.id, business_id: userId, owner_id: billboard.owner_id })
                .select("id")
                .single();
              if (conversationError) throw conversationError;
              conversationId = created.id;
            }
            await supabase.from("messages").insert({
              conversation_id: conversationId,
              sender_id: userId,
              content: bookingMessageContent({
                bookingId: booking.id,
                billboardTitle: title,
                startDate: startLabel,
                endDate: endLabel,
                totalPrice,
              }),
            });
            await supabase
              .from("messages")
              .insert({ conversation_id: conversationId, sender_id: userId, content: input.message });
          } catch (chatError) {
            console.error("[bookings] could not open the conversation", chatError);
          }

          const { data: profiles } = await supabase
            .from("profiles")
            .select("user_id, full_name, company_name")
            .in("user_id", [billboard.owner_id, userId]);
          const owner = profiles?.find((profile) => profile.user_id === billboard.owner_id);
          const business = profiles?.find((profile) => profile.user_id === userId);
          await notifyByEmail(supabase, {
            type: "booking_request",
            recipientName: owner?.full_name || "Propietario",
            userId: billboard.owner_id,
            entityId: booking.id,
            data: {
              billboardTitle: title,
              businessName: business?.company_name || business?.full_name || "Anunciante",
              startDate: startLabel,
              endDate: endLabel,
              totalPrice,
              message: input.message.slice(0, 200),
              bookingId: booking.id,
            },
          });
          await notifyByEmail(supabase, {
            type: "booking_request_confirmation",
            recipientName: business?.full_name || "Anunciante",
            userId,
            entityId: booking.id,
            data: { billboardTitle: title, startDate: startLabel, endDate: endLabel, totalPrice, bookingId: booking.id },
          });

          const [result] = await toBookings(supabase, userId, [booking]);
          if (!result) throw new Error("Booking was created but could not be read back");
          return result;
        },
      }),
    ),
  },
});
