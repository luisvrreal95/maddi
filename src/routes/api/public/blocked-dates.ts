import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { blockProblem } from "@/lib/stats-rules";

const Block = z.object({
  id: z.string(),
  // Date-only (YYYY-MM-DD), read as local calendar days.
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string().nullable(),
});

export const Route = createFileRoute("/api/public/blocked-dates")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBlockedDates",
        summary: "The dates on which one of the signed-in owner's billboards cannot be booked, soonest first.",
        input: z.object({ billboardId: z.uuid() }),
        output: z.object({ blocks: z.array(Block) }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("blocked_dates")
            .select("id, start_date, end_date, reason")
            .eq("billboard_id", input.billboardId)
            .order("start_date", { ascending: true })
            .order("id", { ascending: true })
            .limit(500);
          if (error) throw error;
          return {
            blocks: data.map((row) => ({ id: row.id, startDate: row.start_date, endDate: row.end_date, reason: row.reason })),
          };
        },
      }),
      apiPost({
        name: "blockDates",
        summary: "Takes a range of dates off the calendar of the signed-in owner's billboard.",
        input: z.object({
          billboardId: z.uuid(),
          startDate: z.string().max(10),
          endDate: z.string().max(10),
          reason: z.string().trim().max(200).optional(),
        }),
        output: Block,
        handler: async ({ input, supabase, userId }) => {
          const problem = blockProblem(input.startDate, input.endDate);
          if (problem) throw apiError(400, problem);
          const { data: billboard, error: billboardError } = await supabase
            .from("billboards")
            .select("id")
            .eq("id", input.billboardId)
            .eq("owner_id", userId)
            .maybeSingle();
          if (billboardError) throw billboardError;
          if (!billboard) throw apiError(404, "No encontramos este espectacular.");
          const { data, error } = await supabase
            .from("blocked_dates")
            .insert({
              billboard_id: input.billboardId,
              start_date: input.startDate,
              end_date: input.endDate,
              reason: input.reason || null,
            })
            .select("id, start_date, end_date, reason")
            .single();
          if (error) throw error;
          return { id: data.id, startDate: data.start_date, endDate: data.end_date, reason: data.reason };
        },
      }),
    ),
  },
});
