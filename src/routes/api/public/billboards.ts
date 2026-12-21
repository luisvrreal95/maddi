import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Billboard, BILLBOARD_COLUMNS, toBillboard, type OwnerRow } from "@/lib/api-schemas/billboard";

export const Route = createFileRoute("/api/public/billboards")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBillboards",
        summary: "Available billboards, newest first; anyone can browse them without an account.",
        public: true,
        input: z.object({ q: z.string().trim().max(80).optional() }),
        output: z.object({ billboards: z.array(Billboard) }),
        handler: async ({ input, supabase }) => {
          let query = supabase.from("billboards").select(BILLBOARD_COLUMNS).eq("is_available", true);
          // Characters with a meaning in a filter expression are dropped from the search text.
          const text = (input.q ?? "").replace(/[%_,()":\\*]/g, " ").replace(/\s+/g, " ").trim();
          if (text) {
            query = query.or(`title.ilike.%${text}%,address.ilike.%${text}%,city.ilike.%${text}%`);
          }
          const { data, error } = await query
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;

          const ownerIds = [...new Set(data.map((row) => row.owner_id))];
          const owners = new Map<string, OwnerRow>();
          if (ownerIds.length > 0) {
            const { data: profiles, error: profilesError } = await supabase
              .from("profiles")
              .select("user_id, full_name, company_name, is_anonymous")
              .in("user_id", ownerIds);
            if (profilesError) throw profilesError;
            for (const profile of profiles) owners.set(profile.user_id, profile);
          }
          return { billboards: data.map((row) => toBillboard(row, owners.get(row.owner_id))) };
        },
      }),
    ),
  },
});
