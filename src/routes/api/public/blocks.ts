import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/blocks")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBlockedUsers",
        summary: "The people the caller blocked.",
        output: z.object({ users: z.array(z.object({ userId: z.string(), name: z.string() })) }),
        handler: async ({ supabase, userId }) => {
          const { data: blocks, error } = await supabase
            .from("user_blocks")
            .select("blocked_id, created_at")
            .eq("blocker_id", userId)
            .order("created_at", { ascending: false });
          if (error) throw error;
          const ids = blocks.map((block) => block.blocked_id);
          if (ids.length === 0) return { users: [] };
          const { data: profiles, error: profilesError } = await supabase
            .from("profiles")
            .select("user_id, full_name, company_name")
            .in("user_id", ids);
          if (profilesError) throw profilesError;
          const names = new Map(
            profiles.map((profile) => [profile.user_id, (profile.company_name ?? "").trim() || profile.full_name.trim()]),
          );
          return { users: ids.map((id) => ({ userId: id, name: names.get(id) || "Usuario de Maddi" })) };
        },
      }),
      apiPost({
        name: "blockUser",
        summary: "Hides a person's chats from the caller and stops the caller from writing to them.",
        input: z.object({ userId: z.uuid() }),
        output: z.object({ blocked: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.userId === userId) throw apiError(400, "No puedes bloquearte");
          const { error } = await supabase
            .from("user_blocks")
            .insert({ blocker_id: userId, blocked_id: input.userId });
          if (error && error.code !== "23505") throw error;
          return { blocked: true };
        },
      }),
    ),
  },
});
