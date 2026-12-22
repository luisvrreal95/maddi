import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPost, type ApiContext } from "@/lib/api-route";
import { Account, Role } from "@/lib/api-schemas/account";

type Db = ApiContext<unknown, string>["supabase"];

async function readAccount(supabase: Db, userId: string): Promise<z.input<typeof Account>> {
  const [
    { data: profile, error: profileError },
    { data: role, error: roleError },
    { data: admin, error: adminError },
  ] = await Promise.all([
    supabase.from("profiles").select("full_name, company_name").eq("user_id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId).limit(1).maybeSingle(),
    supabase.from("admin_users").select("id").eq("user_id", userId).limit(1).maybeSingle(),
  ]);
  if (profileError) throw profileError;
  if (roleError) throw roleError;
  if (adminError) throw adminError;
  return {
    userId,
    fullName: profile?.full_name ?? "",
    companyName: profile?.company_name ?? null,
    role: role?.role ?? null,
    isAdmin: Boolean(admin),
  };
}

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyAccount",
        summary: "The signed-in person's name and how they use Maddi.",
        output: Account,
        handler: ({ supabase, userId }) => readAccount(supabase, userId),
      }),
      apiPost({
        name: "setUpMyAccount",
        summary: "Creates the profile and the role of a new account. An existing role never changes.",
        input: z.object({
          role: Role,
          fullName: z.string().trim().max(100).optional(),
          companyName: z.string().trim().max(120).optional(),
        }),
        output: Account,
        handler: async ({ input, supabase, userId }) => {
          const current = await readAccount(supabase, userId);
          if (current.isAdmin) throw apiError(403, "Las cuentas de administración no eligen un rol");
          const { data: existingProfile, error: lookupError } = await supabase
            .from("profiles")
            .select("id")
            .eq("user_id", userId)
            .maybeSingle();
          if (lookupError) throw lookupError;
          if (!existingProfile) {
            const { error } = await supabase.from("profiles").insert({
              user_id: userId,
              full_name: input.fullName ?? "",
              company_name: input.companyName ? input.companyName : null,
            });
            if (error) throw error;
          } else if (input.companyName && !current.companyName) {
            const { error } = await supabase
              .from("profiles")
              .update({ company_name: input.companyName })
              .eq("user_id", userId);
            if (error) throw error;
          }
          if (!current.role) {
            const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: input.role });
            if (error) throw error;
          }
          return readAccount(supabase, userId);
        },
      }),
      apiDelete({
        name: "deleteMyAccount",
        summary: "Deletes the account with its billboards, bookings, favourites and conversations. Cannot be undone.",
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ supabase, userId }) => {
          const current = await readAccount(supabase, userId);
          if (current.isAdmin) throw apiError(403, "Administrator accounts are removed from the admin panel");

          // Deleting the sign-in is the one privileged step; everything it removes belongs to this person.
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error: conversationsError } = await supabaseAdmin
            .from("conversations")
            .delete()
            .or(`business_id.eq.${userId},owner_id.eq.${userId}`);
          if (conversationsError) throw conversationsError;
          const { error: blocksError } = await supabaseAdmin
            .from("user_blocks")
            .delete()
            .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);
          if (blocksError) throw blocksError;
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
          return { deleted: true };
        },
      }),
    ),
  },
});
