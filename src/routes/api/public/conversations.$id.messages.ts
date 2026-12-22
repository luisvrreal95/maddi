import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost, type ApiContext } from "@/lib/api-route";
import { Message, toMessage } from "@/lib/api-schemas/chat";

type Db = ApiContext<unknown, string>["supabase"];

async function otherParticipant(supabase: Db, conversationId: string, userId: string): Promise<string> {
  const { data, error } = await supabase
    .from("conversations")
    .select("business_id, owner_id")
    .eq("id", conversationId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw apiError(404, "Conversación no encontrada");
  return data.business_id === userId ? data.owner_id : data.business_id;
}

export const Route = createFileRoute("/api/public/conversations/$id/messages")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMessages",
        summary: "The latest messages of one chat, oldest first, and marks the other person's as read.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ messages: z.array(Message) }),
        handler: async ({ input, supabase, userId }) => {
          await otherParticipant(supabase, input.id, userId);
          const { data, error } = await supabase
            .from("messages")
            .select("id, sender_id, content, created_at")
            .eq("conversation_id", input.id)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          const { error: readError } = await supabase
            .from("messages")
            .update({ is_read: true })
            .eq("conversation_id", input.id)
            .neq("sender_id", userId)
            .eq("is_read", false);
          if (readError) console.error("[chat] could not mark messages as read", readError.message);
          return { messages: data.reverse().map((row) => toMessage(row, userId)) };
        },
      }),
      apiPost({
        name: "sendMessage",
        summary: "Sends a text message in one of the caller's chats.",
        input: z.object({ id: z.uuid(), text: z.string().trim().min(1).max(2000) }),
        output: Message,
        handler: async ({ input, supabase, userId }) => {
          const other = await otherParticipant(supabase, input.id, userId);
          const { data: block, error: blockError } = await supabase
            .from("user_blocks")
            .select("blocked_id")
            .eq("blocker_id", userId)
            .eq("blocked_id", other)
            .maybeSingle();
          if (blockError) throw blockError;
          if (block) throw apiError(403, "Bloqueaste a esta persona");
          const { data, error } = await supabase
            .from("messages")
            .insert({ conversation_id: input.id, sender_id: userId, content: input.text })
            .select("id, sender_id, content, created_at")
            .single();
          if (error) throw error;
          return toMessage(data, userId);
        },
      }),
    ),
  },
});
