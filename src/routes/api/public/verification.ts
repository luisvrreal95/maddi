import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";

const Verification = z.object({
  // none, pending, approved or rejected; newer backends may add more.
  status: z.string(),
  notes: z.string().nullable(),
});

export const Route = createFileRoute("/api/public/verification")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getVerification",
        summary: "Where the signed-in owner's identity verification stands.",
        output: Verification,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("profiles")
            .select("is_verified, verification_status, verification_notes")
            .eq("user_id", userId)
            .maybeSingle();
          if (error) throw error;
          return {
            status: data?.is_verified ? "approved" : (data?.verification_status ?? "none"),
            notes: data?.verification_notes ?? null,
          };
        },
      }),
      apiPost({
        name: "submitVerification",
        summary: "Sends the signed-in owner's identity documents, uploaded before, for review.",
        input: z.object({
          ineFrontPath: z.string().max(300),
          ineBackPath: z.string().max(300),
          addressProofPath: z.string().max(300).optional(),
          rfc: z.string().trim().max(20).optional(),
        }),
        output: Verification,
        handler: async ({ input, supabase, userId }) => {
          // Only documents the caller uploaded to their own folder can be sent.
          for (const path of [input.ineFrontPath, input.ineBackPath, input.addressProofPath]) {
            if (path !== undefined && !path.startsWith(`${userId}/`)) throw apiError(400, "Vuelve a subir tus documentos.");
          }
          const { error } = await supabase.from("verification_requests").insert({
            user_id: userId,
            ine_front_url: input.ineFrontPath,
            ine_back_url: input.ineBackPath,
            rfc: input.rfc || null,
            address_proof_url: input.addressProofPath ?? null,
            status: "pending",
          });
          if (error) throw error;
          // The profile carries the same state for the review screen; the request above is what counts.
          const { error: profileError } = await supabase
            .from("profiles")
            .update({
              verification_status: "pending",
              verification_submitted_at: new Date().toISOString(),
              verification_document_url: input.ineFrontPath,
              verification_document_type: "ine",
            })
            .eq("user_id", userId);
          if (profileError) console.error("submitVerification: profile sync failed", profileError);
          return { status: "pending", notes: null };
        },
      }),
    ),
  },
});
