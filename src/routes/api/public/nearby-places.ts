import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { suggestedPlaces } from "@/lib/billboard-rules";

export const Route = createFileRoute("/api/public/nearby-places")({
  server: {
    handlers: apiHandlers(
      apiGet({
  name: "suggestNearbyPlaces",
  summary: "Which kinds of places are within 500 m of a point, to pre-tick them when publishing.",
  input: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }),
  output: z.object({ places: z.array(z.string()) }),
  handler: async ({ input, supabase }) => {
    const { data, error } = await supabase.functions.invoke("analyze-nearby-poi", {
      body: { latitude: input.latitude, longitude: input.longitude },
    });
    if (error) throw error;
    const found: { name: string; count: number }[] = data?.success && Array.isArray(data.categories) ? data.categories : [];
    return { places: suggestedPlaces(found) };
  },
}),
    ),
  },
});
