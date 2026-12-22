import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { BILLBOARD_COLUMNS, OwnBillboard, toBillboard } from "@/lib/api-schemas/billboard";

export const Route = createFileRoute("/api/public/my-billboards")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyBillboards",
        summary: "The signed-in owner's billboards, paused ones included.",
        output: z.object({ billboards: z.array(OwnBillboard) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("billboards")
            .select(`${BILLBOARD_COLUMNS}, is_available, pause_reason` as const)
            .eq("owner_id", userId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          return {
            billboards: data.map((row) => ({
              ...toBillboard(row, undefined),
              isAvailable: row.is_available,
              pauseReason: row.pause_reason,
            })),
          };
        },
      }),
    ),
  },
});
