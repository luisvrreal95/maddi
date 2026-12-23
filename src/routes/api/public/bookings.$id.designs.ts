import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { readPicture } from "@/lib/uploads.server";

const MAX_DESIGNS = 6;

const Designs = z.object({
  // Addresses that open for one hour; the designs themselves stay private.
  designs: z.array(z.string()),
  // True while the caller can still add a design: their own request, still pending, below the limit.
  canAdd: z.boolean(),
});

function designPaths(stored: string | null): string[] {
  if (!stored) return [];
  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter((path): path is string => typeof path === "string") : [stored];
  } catch {
    return [stored];
  }
}

export const Route = createFileRoute("/api/public/bookings/$id/designs")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getBookingDesigns",
        summary: "The ad designs of a booking, for the business that requested it and the billboard's owner.",
        input: z.object({ id: z.uuid() }),
        output: Designs,
        handler: async ({ input, supabase, userId }) => {
          const { data: booking, error } = await supabase
            .from("bookings")
            .select("id, business_id, status, ad_design_url")
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!booking) throw apiError(404, "Reserva no encontrada");
          const paths = designPaths(booking.ad_design_url);
          const designs: string[] = [];
          for (const path of paths) {
            if (/^https?:\/\//.test(path)) {
              designs.push(path);
              continue;
            }
            const { data: signed } = await supabase.storage.from("campaign-designs").createSignedUrl(path, 3600);
            if (signed?.signedUrl) designs.push(signed.signedUrl);
          }
          return {
            designs,
            canAdd: booking.business_id === userId && booking.status === "pending" && paths.length < MAX_DESIGNS,
          };
        },
      }),
      apiPost({
        name: "addBookingDesign",
        summary: "Adds one ad design to the signed-in business's pending booking.",
        input: z.object({ id: z.uuid(), base64: z.string().min(1).max(7_200_000), mimeType: z.string().max(40) }),
        output: z.object({ count: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: booking, error } = await supabase
            .from("bookings")
            .select("id, business_id, status, ad_design_url")
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!booking || booking.business_id !== userId) throw apiError(404, "Reserva no encontrada");
          if (booking.status !== "pending") {
            throw apiError(409, "Solo puedes agregar diseños mientras la solicitud está pendiente.");
          }
          const paths = designPaths(booking.ad_design_url);
          if (paths.length >= MAX_DESIGNS) throw apiError(400, `Máximo ${MAX_DESIGNS} diseños por campaña.`);

          const { bytes, extension } = readPicture(input.base64, input.mimeType);
          const path = `${userId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
          const { data: stored, error: uploadError } = await supabase.storage
            .from("campaign-designs")
            .upload(path, bytes, { contentType: input.mimeType, cacheControl: "3600", upsert: false });
          if (uploadError) {
            console.error("addBookingDesign: upload failed", uploadError);
            throw apiError(403, "No pudimos guardar el diseño. Inténtalo de nuevo.");
          }
          const next = [...paths, stored.path];
          const { data: updated, error: updateError } = await supabase
            .from("bookings")
            .update({ ad_design_url: JSON.stringify(next) })
            .eq("id", booking.id)
            .eq("status", "pending")
            .select("id")
            .maybeSingle();
          if (updateError) throw updateError;
          if (!updated) throw apiError(409, "Solo puedes agregar diseños mientras la solicitud está pendiente.");
          return { count: next.length };
        },
      }),
    ),
  },
});
