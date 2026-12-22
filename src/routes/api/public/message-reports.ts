import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/message-reports")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reportMessage",
        summary: "Reports a message of one of the caller's chats to Maddi's team.",
        input: z.object({ messageId: z.uuid(), reason: z.string().trim().max(500).optional() }),
        output: z.object({ reported: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase
            .from("message_reports")
            .insert({ reporter_id: userId, message_id: input.messageId, reason: input.reason ?? null });
          // Reporting the same message twice keeps the first report.
          if (error && error.code !== "23505") {
            if (error.code === "42501") throw apiError(404, "Mensaje no encontrado");
            throw error;
          }
          return { reported: true };
        },
      }),
    ),
  },
});
