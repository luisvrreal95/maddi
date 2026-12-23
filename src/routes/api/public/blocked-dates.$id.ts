import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/blocked-dates/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "unblockDates",
        summary: "Puts a blocked range back on the calendar of the signed-in owner's billboard.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase }) => {
          // Row-level security lets an owner delete only blocks on their own billboards.
          const { data, error } = await supabase.from("blocked_dates").delete().eq("id", input.id).select("id").maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "No encontramos este bloqueo.");
          return { id: data.id };
        },
      }),
    ),
  },
});
