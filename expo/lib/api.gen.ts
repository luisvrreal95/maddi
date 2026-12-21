// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface GetBillboardInput {
  id: string;
}
export interface GetBillboardOutput {
  id: string;
  title: string;
  address: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  widthM: number;
  heightM: number;
  type: string;
  illumination: string;
  isDigital: boolean;
  faces: number;
  dailyImpressions: number | null;
  pricePerMonth: number;
  photos: string[];
  description: string | null;
  pointsOfInterest: string[];
  minCampaignDays: number | null;
  ownerName: string | null;
}
/** One available billboard with its full details. */
export function getBillboard(input: GetBillboardInput): Promise<GetBillboardOutput> {
  const { id, ...rest } = input;
  return api.get<GetBillboardOutput>(`/api/public/billboards/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListBillboardsInput {
  q?: string;
}
export interface ListBillboardsOutput {
  billboards: {
    id: string;
    title: string;
    address: string;
    city: string;
    state: string;
    latitude: number;
    longitude: number;
    widthM: number;
    heightM: number;
    type: string;
    illumination: string;
    isDigital: boolean;
    faces: number;
    dailyImpressions: number | null;
    pricePerMonth: number;
    photos: string[];
    description: string | null;
    pointsOfInterest: string[];
    minCampaignDays: number | null;
    ownerName: string | null;
  }[];
}
/** Available billboards, newest first; anyone can browse them without an account. */
export function listBillboards(input: ListBillboardsInput = {}): Promise<ListBillboardsOutput> {
  return api.get<ListBillboardsOutput>(`/api/public/billboards` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}
