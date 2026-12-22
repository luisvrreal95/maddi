import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/links")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getLinks",
        summary: "Pages of the Maddi website the app opens in the browser.",
        public: true,
        output: z.object({ privacyUrl: z.string(), termsUrl: z.string(), contactUrl: z.string() }),
        handler: ({ request }) => {
          const site = (process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin).replace(/\/+$/, "");
          return {
            privacyUrl: `${site}/privacidad`,
            termsUrl: `${site}/terminos`,
            contactUrl: `${site}/contacto`,
          };
        },
      }),
    ),
  },
});
