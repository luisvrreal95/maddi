import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

const Place = z.object({
  id: z.string(),
  name: z.string(),
  context: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  latitude: z.number(),
  longitude: z.number(),
});

interface FoundPlace {
  id?: string;
  displayName?: string;
  displayContext?: string;
  address?: string;
  municipality?: string;
  countrySubdivision?: string;
  lat?: number;
  lon?: number;
}

export const Route = createFileRoute("/api/public/places")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchPlaces",
        summary: "Addresses and places in Mexico that match the text, nearest to the given point first.",
        input: z.object({
          q: z.string().trim().min(2).max(120),
          latitude: z.number().min(-90).max(90).optional(),
          longitude: z.number().min(-180).max(180).optional(),
        }),
        output: z.object({ places: z.array(Place) }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.functions.invoke("search-poi", {
            body: { query: input.q, lat: input.latitude ?? 32.5149, lon: input.longitude ?? -116.9661, limit: 6 },
          });
          if (error) throw error;
          const results: FoundPlace[] = data?.success && Array.isArray(data.results) ? data.results : [];
          return {
            places: results
              .filter((place) => typeof place.lat === "number" && typeof place.lon === "number" && place.displayName)
              .map((place, index) => ({
                id: String(place.id ?? index),
                name: place.displayName ?? "",
                context: place.displayContext ?? "",
                address: place.address || [place.displayName, place.displayContext].filter(Boolean).join(", "),
                city: place.municipality ?? "",
                state: place.countrySubdivision ?? "",
                latitude: place.lat ?? 0,
                longitude: place.lon ?? 0,
              })),
          };
        },
      }),
    ),
  },
});
