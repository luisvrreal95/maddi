import { z } from "zod/v4";

// What the phone app receives for one billboard. Installed app builds depend on these field names.
export const Billboard = z.object({
  id: z.string(),
  title: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  widthM: z.number(),
  heightM: z.number(),
  type: z.string(),
  illumination: z.string(),
  isDigital: z.boolean(),
  faces: z.number(),
  dailyImpressions: z.number().nullable(),
  pricePerMonth: z.number(),
  photos: z.array(z.string()),
  description: z.string().nullable(),
  pointsOfInterest: z.array(z.string()),
  minCampaignDays: z.number().nullable(),
  // Days between today and the earliest start an owner accepts; null means Maddi's default of 7.
  minAdvanceBookingDays: z.number().nullable(),
  // Company name first, then the person's name; null when the owner chose to stay anonymous.
  ownerName: z.string().nullable(),
});

// The owner's own view of a billboard, paused ones included.
export const OwnBillboard = Billboard.extend({
  isAvailable: z.boolean(),
  pauseReason: z.string().nullable(),
});

// What an owner sends to publish a billboard; editing sends only the fields that change.
export const BillboardFields = z.object({
  title: z.string().trim().min(1).max(120),
  pricePerMonth: z.number().positive().max(100_000_000),
  address: z.string().trim().min(1).max(300),
  city: z.string().trim().max(120),
  state: z.string().trim().max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  widthM: z.number().positive().max(1000),
  heightM: z.number().positive().max(1000),
  type: z.string().trim().min(1).max(40),
  isDigital: z.boolean(),
  illuminated: z.boolean(),
  photos: z.array(z.url().max(600)).max(12),
  pointsOfInterest: z.array(z.string().trim().min(1).max(60)).max(20),
  minCampaignDays: z.number().int().min(1).max(730),
  minAdvanceBookingDays: z.number().int().min(0).max(365),
  isAvailable: z.boolean(),
});

export const BILLBOARD_COLUMNS =
  "id, owner_id, title, address, city, state, latitude, longitude, width_m, height_m, billboard_type, illumination, is_digital, faces, daily_impressions, price_per_month, image_url, image_urls, description, points_of_interest, min_campaign_days, min_advance_booking_days, created_at";

export interface BillboardRow {
  id: string;
  owner_id: string;
  title: string;
  address: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  width_m: number;
  height_m: number;
  billboard_type: string;
  illumination: string;
  is_digital: boolean;
  faces: number;
  daily_impressions: number | null;
  price_per_month: number;
  image_url: string | null;
  image_urls: string[] | null;
  description: string | null;
  points_of_interest: string[] | null;
  min_campaign_days: number | null;
  min_advance_booking_days: number | null;
}

export interface OwnerRow {
  user_id: string;
  full_name: string;
  company_name: string | null;
  is_anonymous: boolean;
}

export function ownerDisplayName(owner: OwnerRow | undefined): string | null {
  if (!owner || owner.is_anonymous) return null;
  const name = (owner.company_name ?? "").trim() || owner.full_name.trim();
  return name || null;
}

export function toBillboard(row: BillboardRow, owner: OwnerRow | undefined): z.input<typeof Billboard> {
  const photos = row.image_urls && row.image_urls.length > 0 ? row.image_urls : row.image_url ? [row.image_url] : [];
  return {
    id: row.id,
    title: row.title.trim(),
    address: row.address,
    city: row.city,
    state: row.state,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    widthM: Number(row.width_m),
    heightM: Number(row.height_m),
    type: row.billboard_type,
    illumination: row.illumination,
    isDigital: row.is_digital,
    faces: row.faces,
    dailyImpressions: row.daily_impressions,
    pricePerMonth: Number(row.price_per_month),
    photos,
    description: row.description,
    pointsOfInterest: row.points_of_interest ?? [],
    minCampaignDays: row.min_campaign_days,
    minAdvanceBookingDays: row.min_advance_booking_days,
    ownerName: ownerDisplayName(owner),
  };
}
