import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/map-config")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMapConfig",
        summary: "The public map key the app draws its maps with.",
        public: true,
        output: z.object({ mapboxToken: z.string() }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase.functions.invoke("get-mapbox-token");
          if (error || typeof data?.token !== "string") throw apiError(503, "El mapa no está disponible por ahora.");
          return { mapboxToken: data.token };
        },
      }),
    ),
  },
});
