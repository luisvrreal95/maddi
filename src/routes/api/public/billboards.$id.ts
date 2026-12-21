import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Billboard, BILLBOARD_COLUMNS, toBillboard } from "@/lib/api-schemas/billboard";

export const Route = createFileRoute("/api/public/billboards/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getBillboard",
        summary: "One available billboard with its full details.",
        public: true,
        input: z.object({ id: z.uuid() }),
        output: Billboard,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("billboards")
            .select(BILLBOARD_COLUMNS)
            .eq("id", input.id)
            .eq("is_available", true)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Billboard not found");
          const { data: owner, error: ownerError } = await supabase
            .from("profiles")
            .select("user_id, full_name, company_name, is_anonymous")
            .eq("user_id", data.owner_id)
            .maybeSingle();
          if (ownerError) throw ownerError;
          return toBillboard(data, owner ?? undefined);
        },
      }),
    ),
  },
});
