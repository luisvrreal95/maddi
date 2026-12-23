import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { daysRun, isRunning, monthlyImpressions, occupancyPercent } from "@/lib/stats-rules";

const OwnerStats = z.object({
  billboards: z.number(),
  availableBillboards: z.number(),
  activeCampaigns: z.number(),
  occupancyPercent: z.number(),
  pendingRequests: z.number(),
  // The traffic estimate's daily average, summed over the owner's billboards.
  dailyImpressions: z.number(),
  // Daily × 30.
  monthlyImpressions: z.number(),
  approvedCampaigns: z.number(),
  approvedValue: z.number(),
  top: z.array(z.object({ id: z.string(), title: z.string(), dailyImpressions: z.number(), campaigns: z.number() })),
});

const BusinessStats = z.object({
  // Only campaigns that have already started count towards the figures below.
  startedCampaigns: z.number(),
  activeCampaigns: z.number(),
  scheduledCampaigns: z.number(),
  pendingRequests: z.number(),
  invested: z.number(),
  impressions: z.number(),
  activeDays: z.number(),
  costPerImpression: z.number().nullable(),
});

export const Route = createFileRoute("/api/public/stats")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyStats",
        summary: "The signed-in person's figures: an owner's billboards and campaigns, a business's campaigns.",
        // The caller's own calendar day (YYYY-MM-DD), so "today" is theirs and not the server's.
        input: z.object({ today: z.string().max(10) }),
        output: z.object({ owner: OwnerStats.nullable(), business: BusinessStats.nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: roles, error: rolesError } = await supabase.from("user_roles").select("role").eq("user_id", userId);
          if (rolesError) throw rolesError;
          const isOwner = roles.some((row) => row.role === "owner");
          const isBusiness = roles.some((row) => row.role === "business");

          let owner: z.input<typeof OwnerStats> | null = null;
          if (isOwner) {
            const { data: billboards, error } = await supabase
              .from("billboards")
              .select("id, title, daily_impressions, is_available")
              .eq("owner_id", userId)
              .order("id", { ascending: true })
              .limit(1000);
            if (error) throw error;
            const ids = billboards.map((billboard) => billboard.id);
            const { data: bookings, error: bookingsError } = ids.length
              ? await supabase
                  .from("bookings")
                  .select("billboard_id, start_date, end_date, status, total_price")
                  .in("billboard_id", ids)
                  .in("status", ["approved", "pending"])
                  .order("id", { ascending: true })
                  .limit(1000)
              : { data: [], error: null };
            if (bookingsError) throw bookingsError;
            const approved = bookings.filter((booking) => booking.status === "approved");
            const running = approved.filter((booking) => isRunning(booking.start_date, booking.end_date, input.today));
            const daily = billboards.reduce((sum, billboard) => sum + (billboard.daily_impressions ?? 0), 0);
            owner = {
              billboards: billboards.length,
              availableBillboards: billboards.filter((billboard) => billboard.is_available).length,
              activeCampaigns: running.length,
              occupancyPercent: occupancyPercent(billboards.length, new Set(running.map((booking) => booking.billboard_id)).size),
              pendingRequests: bookings.filter((booking) => booking.status === "pending").length,
              dailyImpressions: daily,
              monthlyImpressions: monthlyImpressions(daily),
              approvedCampaigns: approved.length,
              approvedValue: approved.reduce((sum, booking) => sum + Number(booking.total_price), 0),
              top: billboards
                .map((billboard) => ({
                  id: billboard.id,
                  title: billboard.title.trim(),
                  dailyImpressions: billboard.daily_impressions ?? 0,
                  campaigns: approved.filter((booking) => booking.billboard_id === billboard.id).length,
                }))
                .sort((a, b) => b.dailyImpressions - a.dailyImpressions)
                .slice(0, 5),
            };
          }

          let business: z.input<typeof BusinessStats> | null = null;
          if (isBusiness) {
            const { data: bookings, error } = await supabase
              .from("bookings")
              .select("billboard_id, start_date, end_date, status, total_price")
              .eq("business_id", userId)
              .in("status", ["approved", "pending"])
              .order("id", { ascending: true })
              .limit(1000);
            if (error) throw error;
            const approved = bookings.filter((booking) => booking.status === "approved");
            const ids = [...new Set(approved.map((booking) => booking.billboard_id))];
            const { data: billboards, error: billboardsError } = ids.length
              ? await supabase.from("billboards").select("id, daily_impressions").in("id", ids)
              : { data: [], error: null };
            if (billboardsError) throw billboardsError;
            const dailyById = new Map(billboards.map((billboard) => [billboard.id, billboard.daily_impressions ?? 0]));
            const started = approved
              .map((booking) => ({ booking, days: daysRun(booking.start_date, booking.end_date, input.today) }))
              .filter((entry) => entry.days > 0);
            const invested = started.reduce((sum, entry) => sum + Number(entry.booking.total_price), 0);
            const impressions = started.reduce(
              (sum, entry) => sum + (dailyById.get(entry.booking.billboard_id) ?? 0) * entry.days,
              0,
            );
            business = {
              startedCampaigns: started.length,
              activeCampaigns: approved.filter((booking) => isRunning(booking.start_date, booking.end_date, input.today)).length,
              scheduledCampaigns: approved.length - started.length,
              pendingRequests: bookings.filter((booking) => booking.status === "pending").length,
              invested,
              impressions,
              activeDays: started.reduce((sum, entry) => sum + entry.days, 0),
              costPerImpression: impressions > 0 ? Number((invested / impressions).toFixed(4)) : null,
            };
          }
          return { owner, business };
        },
      }),
    ),
  },
});
