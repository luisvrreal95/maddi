import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/favorites/$billboardId")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "removeFavorite",
        summary: "Removes a billboard from the signed-in person's favourites.",
        input: z.object({ billboardId: z.uuid() }),
        output: z.object({ billboardId: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase
            .from("favorites")
            .delete()
            .eq("user_id", userId)
            .eq("billboard_id", input.billboardId);
          if (error) throw error;
          return { billboardId: input.billboardId };
        },
      }),
    ),
  },
});
