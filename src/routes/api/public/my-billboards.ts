import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { BILLBOARD_COLUMNS, BillboardFields, OwnBillboard, toBillboard } from "@/lib/api-schemas/billboard";
import { billboardProblem, isDigitalFor } from "@/lib/billboard-rules";

export const Route = createFileRoute("/api/public/my-billboards")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyBillboards",
        summary: "The signed-in owner's billboards, paused ones included.",
        output: z.object({ billboards: z.array(OwnBillboard) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("billboards")
            .select(`${BILLBOARD_COLUMNS}, is_available, pause_reason` as const)
            .eq("owner_id", userId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          return {
            billboards: data.map((row) => ({
              ...toBillboard(row, undefined),
              isAvailable: row.is_available,
              pauseReason: row.pause_reason,
            })),
          };
        },
      }),
      apiPost({
        name: "createBillboard",
        summary: "Publishes a billboard for the signed-in owner and asks for its traffic estimate.",
        input: BillboardFields.extend({
          relationship: z.enum(["owner", "admin", "broker"]),
          authorizationConfirmed: z.boolean(),
        }),
        output: OwnBillboard,
        handler: async ({ input, supabase, userId }) => {
          const problem = billboardProblem(input);
          if (problem) throw apiError(400, problem);
          const { data, error } = await supabase
            .from("billboards")
            .insert({
              owner_id: userId,
              title: input.title,
              price_per_month: input.pricePerMonth,
              address: input.address,
              city: input.city || "Sin ciudad",
              state: input.state || "Sin estado",
              latitude: input.latitude,
              longitude: input.longitude,
              width_m: input.widthM,
              height_m: input.heightM,
              billboard_type: input.type,
              is_digital: isDigitalFor(input.type, input.isDigital),
              illumination: input.illuminated ? "iluminado" : "no_iluminado",
              faces: 1,
              image_url: input.photos[0] ?? null,
              image_urls: input.photos.length > 0 ? input.photos : null,
              points_of_interest: input.pointsOfInterest,
              min_campaign_days: input.minCampaignDays,
              min_advance_booking_days: input.minAdvanceBookingDays,
              is_available: input.isAvailable,
            })
            .select(`${BILLBOARD_COLUMNS}, is_available, pause_reason` as const)
            .single();
          if (error) throw error;

          // The traffic estimate fills in daily impressions; the billboard is published even when it fails.
          let dailyImpressions = data.daily_impressions;
          try {
            await supabase.functions.invoke("get-traffic-data", {
              body: { billboard_id: data.id, latitude: input.latitude, longitude: input.longitude, force_refresh: true },
            });
            const { data: fresh } = await supabase.from("billboards").select("daily_impressions").eq("id", data.id).maybeSingle();
            dailyImpressions = fresh?.daily_impressions ?? dailyImpressions;
          } catch (trafficError) {
            console.error("createBillboard: traffic estimate failed", trafficError);
          }
          return {
            ...toBillboard({ ...data, daily_impressions: dailyImpressions }, undefined),
            isAvailable: data.is_available,
            pauseReason: data.pause_reason,
          };
        },
      }),
    ),
  },
});
