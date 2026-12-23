import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { readPicture } from "@/lib/uploads.server";

export const Route = createFileRoute("/api/public/verification-documents")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "uploadVerificationDocument",
        summary: "Stores one identity document of the signed-in owner in their private folder.",
        input: z.object({
          kind: z.enum(["ine-front", "ine-back", "address"]),
          base64: z.string().min(1).max(7_200_000),
          mimeType: z.string().max(40),
        }),
        output: z.object({ path: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { bytes, extension } = readPicture(input.base64, input.mimeType);
          const path = `${userId}/${input.kind}-${Date.now()}.${extension}`;
          const { data, error } = await supabase.storage
            .from("verifications")
            .upload(path, bytes, { contentType: input.mimeType, upsert: true });
          if (error) {
            console.error("uploadVerificationDocument failed", error);
            throw apiError(403, "No pudimos guardar el documento. Inténtalo de nuevo.");
          }
          return { path: data.path };
        },
      }),
    ),
  },
});
