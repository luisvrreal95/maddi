import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Billboard, BILLBOARD_COLUMNS, toBillboard, type OwnerRow } from "@/lib/api-schemas/billboard";

export const Route = createFileRoute("/api/public/favorites")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listFavorites",
        summary: "The billboards the signed-in business saved, most recent first.",
        output: z.object({ billboards: z.array(Billboard) }),
        handler: async ({ supabase, userId }) => {
          const { data: favorites, error } = await supabase
            .from("favorites")
            .select("billboard_id, created_at")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          const ids = favorites.map((favorite) => favorite.billboard_id);
          if (ids.length === 0) return { billboards: [] };
          const { data: rows, error: rowsError } = await supabase
            .from("billboards")
            .select(BILLBOARD_COLUMNS)
            .in("id", ids);
          if (rowsError) throw rowsError;
          const ownerIds = [...new Set(rows.map((row) => row.owner_id))];
          const owners = new Map<string, OwnerRow>();
          if (ownerIds.length > 0) {
            const { data: profiles, error: profilesError } = await supabase
              .from("profiles")
              .select("user_id, full_name, company_name, is_anonymous")
              .in("user_id", ownerIds);
            if (profilesError) throw profilesError;
            for (const profile of profiles) owners.set(profile.user_id, profile);
          }
          const byId = new Map(rows.map((row) => [row.id, row]));
          // Saved order; a billboard that is no longer available is left out.
          return {
            billboards: ids.flatMap((id) => {
              const row = byId.get(id);
              return row ? [toBillboard(row, owners.get(row.owner_id))] : [];
            }),
          };
        },
      }),
      apiPost({
        name: "addFavorite",
        summary: "Saves a billboard. Only business accounts keep favourites.",
        input: z.object({ billboardId: z.uuid() }),
        output: z.object({ billboardId: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: existing, error: lookupError } = await supabase
            .from("favorites")
            .select("id")
            .eq("user_id", userId)
            .eq("billboard_id", input.billboardId)
            .maybeSingle();
          if (lookupError) throw lookupError;
          if (!existing) {
            const { error } = await supabase
              .from("favorites")
              .insert({ user_id: userId, billboard_id: input.billboardId });
            if (error) {
              if (error.code === "42501") throw apiError(403, "Only business accounts can save favourites");
              throw error;
            }
          }
          return { billboardId: input.billboardId };
        },
      }),
    ),
  },
});
