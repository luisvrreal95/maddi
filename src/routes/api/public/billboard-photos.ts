import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { readPicture } from "@/lib/uploads.server";

export const Route = createFileRoute("/api/public/billboard-photos")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "uploadBillboardPhoto",
        summary: "Stores one photo of the signed-in owner's billboard and returns its address.",
        input: z.object({ base64: z.string().min(1).max(7_200_000), mimeType: z.string().max(40) }),
        output: z.object({ url: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { bytes, extension } = readPicture(input.base64, input.mimeType);
          const path = `${userId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
          const { data, error } = await supabase.storage
            .from("billboard-images")
            .upload(path, bytes, { contentType: input.mimeType, cacheControl: "3600", upsert: false });
          if (error) {
            console.error("uploadBillboardPhoto failed", error);
            throw apiError(403, "No pudimos guardar la imagen. Solo los propietarios pueden subir fotos.");
          }
          return { url: supabase.storage.from("billboard-images").getPublicUrl(data.path).data.publicUrl };
        },
      }),
    ),
  },
});
