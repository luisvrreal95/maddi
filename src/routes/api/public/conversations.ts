import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Conversation, messagePreview } from "@/lib/api-schemas/chat";

export const Route = createFileRoute("/api/public/conversations")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listConversations",
        summary: "The caller's chats, latest first, without people the caller blocked.",
        output: z.object({ conversations: z.array(Conversation) }),
        handler: async ({ supabase, userId }) => {
          const [{ data: rows, error }, { data: blocks, error: blocksError }] = await Promise.all([
            supabase
              .from("conversations")
              .select("id, billboard_id, business_id, owner_id, last_message_at")
              .order("last_message_at", { ascending: false })
              .order("id", { ascending: true })
              .limit(100),
            supabase.from("user_blocks").select("blocked_id").eq("blocker_id", userId),
          ]);
          if (error) throw error;
          if (blocksError) throw blocksError;
          const blocked = new Set(blocks.map((block) => block.blocked_id));
          const visible = rows
            .map((row) => ({ ...row, other: row.business_id === userId ? row.owner_id : row.business_id }))
            .filter((row) => !blocked.has(row.other));
          if (visible.length === 0) return { conversations: [] };

          const ids = visible.map((row) => row.id);
          const [billboards, profiles, messages] = await Promise.all([
            supabase
              .from("billboards")
              .select("id, title, image_url, image_urls")
              .in("id", [...new Set(visible.map((row) => row.billboard_id))]),
            supabase
              .from("profiles")
              .select("user_id, full_name, company_name")
              .in("user_id", [...new Set(visible.map((row) => row.other))]),
            supabase
              .from("messages")
              .select("conversation_id, sender_id, content, is_read, created_at")
              .in("conversation_id", ids)
              .order("created_at", { ascending: false })
              .limit(1000),
          ]);
          if (billboards.error) throw billboards.error;
          if (profiles.error) throw profiles.error;
          if (messages.error) throw messages.error;

          const billboardById = new Map(billboards.data.map((billboard) => [billboard.id, billboard]));
          const nameById = new Map(
            profiles.data.map((profile) => [
              profile.user_id,
              (profile.company_name ?? "").trim() || profile.full_name.trim(),
            ]),
          );
          const last = new Map<string, string>();
          const unread = new Map<string, number>();
          for (const message of messages.data) {
            if (!last.has(message.conversation_id)) last.set(message.conversation_id, messagePreview(message.content));
            if (!message.is_read && message.sender_id !== userId) {
              unread.set(message.conversation_id, (unread.get(message.conversation_id) ?? 0) + 1);
            }
          }
          return {
            conversations: visible.map((row) => {
              const billboard = billboardById.get(row.billboard_id);
              return {
                id: row.id,
                billboardId: row.billboard_id,
                billboardTitle: billboard?.title.trim() ?? "Espectacular",
                billboardPhoto: billboard?.image_urls?.[0] ?? billboard?.image_url ?? null,
                otherUserId: row.other,
                otherName: nameById.get(row.other) || "Usuario de Maddi",
                lastMessage: last.get(row.id) ?? null,
                lastMessageAt: new Date(row.last_message_at).toISOString(),
                unread: unread.get(row.id) ?? 0,
              };
            }),
          };
        },
      }),
      apiPost({
        name: "startConversation",
        summary: "Opens the chat between the signed-in business and a billboard's owner, or returns the one they have.",
        input: z.object({ billboardId: z.uuid() }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: existing, error: lookupError } = await supabase
            .from("conversations")
            .select("id")
            .eq("billboard_id", input.billboardId)
            .eq("business_id", userId)
            .maybeSingle();
          if (lookupError) throw lookupError;
          if (existing) return { id: existing.id };
          const { data: billboard, error: billboardError } = await supabase
            .from("billboards")
            .select("id, owner_id")
            .eq("id", input.billboardId)
            .maybeSingle();
          if (billboardError) throw billboardError;
          if (!billboard) throw apiError(404, "Espectacular no encontrado");
          if (billboard.owner_id === userId) throw apiError(403, "Este espectacular es tuyo");
          const { data: created, error } = await supabase
            .from("conversations")
            .insert({ billboard_id: billboard.id, business_id: userId, owner_id: billboard.owner_id })
            .select("id")
            .single();
          if (error) {
            if (error.code === "42501") throw apiError(403, "Solo las cuentas de negocio pueden iniciar un chat");
            throw error;
          }
          return { id: created.id };
        },
      }),
    ),
  },
});
