import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPatch, withoutUndefined } from "@/lib/api-route";
import { BILLBOARD_COLUMNS, BillboardFields, OwnBillboard, toBillboard } from "@/lib/api-schemas/billboard";
import { isDigitalFor, MAX_BILLBOARD_PHOTOS } from "@/lib/billboard-rules";

export const Route = createFileRoute("/api/public/my-billboards/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "updateBillboard",
        summary: "Changes the signed-in owner's billboard; pausing and resuming it is isAvailable.",
        input: BillboardFields.partial().extend({ id: z.uuid() }),
        output: OwnBillboard,
        handler: async ({ input, supabase, userId }) => {
          if (input.photos && input.photos.length > MAX_BILLBOARD_PHOTOS) {
            throw apiError(400, `Máximo ${MAX_BILLBOARD_PHOTOS} imágenes permitidas.`);
          }
          const { data: current, error: readError } = await supabase
            .from("billboards")
            .select("billboard_type, is_digital, latitude, longitude")
            .eq("id", input.id)
            .eq("owner_id", userId)
            .maybeSingle();
          if (readError) throw readError;
          if (!current) throw apiError(404, "No encontramos este espectacular.");

          const type = input.type ?? current.billboard_type;
          const changes = withoutUndefined({
            title: input.title,
            price_per_month: input.pricePerMonth,
            address: input.address,
            city: input.city === undefined ? undefined : input.city || "Sin ciudad",
            state: input.state === undefined ? undefined : input.state || "Sin estado",
            latitude: input.latitude,
            longitude: input.longitude,
            width_m: input.widthM,
            height_m: input.heightM,
            billboard_type: input.type,
            is_digital:
              input.type === undefined && input.isDigital === undefined
                ? undefined
                : isDigitalFor(type, input.isDigital ?? current.is_digital),
            illumination: input.illuminated === undefined ? undefined : input.illuminated ? "iluminado" : "no_iluminado",
            image_url: input.photos === undefined ? undefined : (input.photos[0] ?? null),
            image_urls: input.photos === undefined ? undefined : input.photos.length > 0 ? input.photos : null,
            points_of_interest: input.pointsOfInterest,
            min_campaign_days: input.minCampaignDays,
            min_advance_booking_days: input.minAdvanceBookingDays,
            is_available: input.isAvailable,
            // Resuming clears the reason it was paused for.
            pause_reason: input.isAvailable === true ? null : undefined,
          });
          const { data, error } = await supabase
            .from("billboards")
            .update(changes)
            .eq("id", input.id)
            .eq("owner_id", userId)
            .select(`${BILLBOARD_COLUMNS}, is_available, pause_reason` as const)
            .single();
          if (error) throw error;

          const moved =
            (input.latitude !== undefined && input.latitude !== Number(current.latitude)) ||
            (input.longitude !== undefined && input.longitude !== Number(current.longitude));
          if (moved) {
            try {
              await supabase.functions.invoke("get-traffic-data", {
                body: { billboard_id: data.id, latitude: data.latitude, longitude: data.longitude, force_refresh: true },
              });
            } catch (trafficError) {
              console.error("updateBillboard: traffic estimate failed", trafficError);
            }
          }
          return { ...toBillboard(data, undefined), isAvailable: data.is_available, pauseReason: data.pause_reason };
        },
      }),
    ),
  },
});
