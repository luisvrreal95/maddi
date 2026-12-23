// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddBookingDesignInput {
  id: string;
  base64: string;
  mimeType: string;
}
export interface AddBookingDesignOutput {
  count: number;
}
/** Adds one ad design to the signed-in business's pending booking. */
export function addBookingDesign(input: AddBookingDesignInput): Promise<AddBookingDesignOutput> {
  const { id, ...rest } = input;
  return api.post<AddBookingDesignOutput>(`/api/public/bookings/${encodeURIComponent(String(id))}/designs`, rest);
}

export interface AddFavoriteInput {
  billboardId: string;
}
export interface AddFavoriteOutput {
  billboardId: string;
}
/** Saves a billboard. Only business accounts keep favourites. */
export function addFavorite(input: AddFavoriteInput): Promise<AddFavoriteOutput> {
  return api.post<AddFavoriteOutput>(`/api/public/favorites`, input);
}

export interface BlockDatesInput {
  billboardId: string;
  startDate: string;
  endDate: string;
  reason?: string;
}
export interface BlockDatesOutput {
  id: string;
  startDate: string;
  endDate: string;
  reason: string | null;
}
/** Takes a range of dates off the calendar of the signed-in owner's billboard. */
export function blockDates(input: BlockDatesInput): Promise<BlockDatesOutput> {
  return api.post<BlockDatesOutput>(`/api/public/blocked-dates`, input);
}

export interface BlockUserInput {
  userId: string;
}
export interface BlockUserOutput {
  blocked: boolean;
}
/** Hides a person's chats from the caller and stops the caller from writing to them. */
export function blockUser(input: BlockUserInput): Promise<BlockUserOutput> {
  return api.post<BlockUserOutput>(`/api/public/blocks`, input);
}

export interface CreateBillboardInput {
  title: string;
  pricePerMonth: number;
  address: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  widthM: number;
  heightM: number;
  type: string;
  isDigital: boolean;
  illuminated: boolean;
  /**
   * @maxItems 12
   */
  photos: string[];
  /**
   * @maxItems 20
   */
  pointsOfInterest: string[];
  minCampaignDays: number;
  minAdvanceBookingDays: number;
  isAvailable: boolean;
  relationship: "owner" | "admin" | "broker";
  authorizationConfirmed: boolean;
}
export interface CreateBillboardOutput {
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
  minAdvanceBookingDays: number | null;
  ownerName: string | null;
  isAvailable: boolean;
  pauseReason: string | null;
}
/** Publishes a billboard for the signed-in owner and asks for its traffic estimate. */
export function createBillboard(input: CreateBillboardInput): Promise<CreateBillboardOutput> {
  return api.post<CreateBillboardOutput>(`/api/public/my-billboards`, input);
}

export interface CreateBookingInput {
  billboardId: string;
  startDate: string;
  endDate: string;
  message: string;
  today: string;
}
export interface CreateBookingOutput {
  id: string;
  billboardId: string;
  billboardTitle: string;
  billboardPhoto: string | null;
  startDate: string;
  endDate: string;
  days: number;
  totalPrice: number;
  status: string;
  message: string | null;
  requestedByMe: boolean;
  counterpartName: string | null;
  createdAt: string;
}
/** A business asks an owner for a campaign on a billboard. The owner approves or rejects it. */
export function createBooking(input: CreateBookingInput): Promise<CreateBookingOutput> {
  return api.post<CreateBookingOutput>(`/api/public/bookings`, input);
}

export interface DecideBookingInput {
  id: string;
  action: "cancel" | "approve" | "reject";
}
export interface DecideBookingOutput {
  id: string;
  billboardId: string;
  billboardTitle: string;
  billboardPhoto: string | null;
  startDate: string;
  endDate: string;
  days: number;
  totalPrice: number;
  status: string;
  message: string | null;
  requestedByMe: boolean;
  counterpartName: string | null;
  createdAt: string;
}
/** Moves a pending request: the business cancels it; the billboard's owner approves or rejects it. */
export function decideBooking(input: DecideBookingInput): Promise<DecideBookingOutput> {
  const { id, ...rest } = input;
  return api.patch<DecideBookingOutput>(`/api/public/bookings/${encodeURIComponent(String(id))}`, rest);
}

export interface DeleteMyAccountOutput {
  deleted: boolean;
}
/** Deletes the account with its billboards, bookings, favourites and conversations. Cannot be undone. */
export function deleteMyAccount(): Promise<DeleteMyAccountOutput> {
  return api.delete<DeleteMyAccountOutput>(`/api/public/me`);
}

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
  minAdvanceBookingDays: number | null;
  ownerName: string | null;
}
/** One available billboard with its full details. */
export function getBillboard(input: GetBillboardInput): Promise<GetBillboardOutput> {
  const { id, ...rest } = input;
  return api.get<GetBillboardOutput>(`/api/public/billboards/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetBookingDesignsInput {
  id: string;
}
export interface GetBookingDesignsOutput {
  designs: string[];
  canAdd: boolean;
}
/** The ad designs of a booking, for the business that requested it and the billboard's owner. */
export function getBookingDesigns(input: GetBookingDesignsInput): Promise<GetBookingDesignsOutput> {
  const { id, ...rest } = input;
  return api.get<GetBookingDesignsOutput>(`/api/public/bookings/${encodeURIComponent(String(id))}/designs` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetLinksOutput {
  privacyUrl: string;
  termsUrl: string;
  contactUrl: string;
}
/** Pages of the Maddi website the app opens in the browser. */
export function getLinks(): Promise<GetLinksOutput> {
  return api.get<GetLinksOutput>(`/api/public/links`);
}

export interface GetMapConfigOutput {
  mapboxToken: string;
}
/** The public map key the app draws its maps with. */
export function getMapConfig(): Promise<GetMapConfigOutput> {
  return api.get<GetMapConfigOutput>(`/api/public/map-config`);
}

export interface GetMyAccountOutput {
  userId: string;
  fullName: string;
  companyName: string | null;
  role: ("owner" | "business" | "__unknown__") | null;
  isAdmin: boolean;
}
/** The signed-in person's name and how they use Maddi. */
export function getMyAccount(): Promise<GetMyAccountOutput> {
  return api.get<GetMyAccountOutput>(`/api/public/me`).then((data) => _knownEnums(data, {"props":{"role":{"anyOf":{"string":{"enum":["owner","business"]}}}}}) as GetMyAccountOutput);
}

export interface GetMyStatsInput {
  today: string;
}
export interface GetMyStatsOutput {
  owner: {
    billboards: number;
    availableBillboards: number;
    activeCampaigns: number;
    occupancyPercent: number;
    pendingRequests: number;
    dailyImpressions: number;
    monthlyImpressions: number;
    approvedCampaigns: number;
    approvedValue: number;
    top: {
      id: string;
      title: string;
      dailyImpressions: number;
      campaigns: number;
    }[];
  } | null;
  business: {
    startedCampaigns: number;
    activeCampaigns: number;
    scheduledCampaigns: number;
    pendingRequests: number;
    invested: number;
    impressions: number;
    activeDays: number;
    costPerImpression: number | null;
  } | null;
}
/** The signed-in person's figures: an owner's billboards and campaigns, a business's campaigns. */
export function getMyStats(input: GetMyStatsInput): Promise<GetMyStatsOutput> {
  return api.get<GetMyStatsOutput>(`/api/public/stats` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetVerificationOutput {
  status: string;
  notes: string | null;
}
/** Where the signed-in owner's identity verification stands. */
export function getVerification(): Promise<GetVerificationOutput> {
  return api.get<GetVerificationOutput>(`/api/public/verification`);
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
    minAdvanceBookingDays: number | null;
    ownerName: string | null;
  }[];
}
/** Available billboards, newest first; anyone can browse them without an account. */
export function listBillboards(input: ListBillboardsInput = {}): Promise<ListBillboardsOutput> {
  return api.get<ListBillboardsOutput>(`/api/public/billboards` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListBlockedDatesInput {
  billboardId: string;
}
export interface ListBlockedDatesOutput {
  blocks: {
    id: string;
    startDate: string;
    endDate: string;
    reason: string | null;
  }[];
}
/** The dates on which one of the signed-in owner's billboards cannot be booked, soonest first. */
export function listBlockedDates(input: ListBlockedDatesInput): Promise<ListBlockedDatesOutput> {
  return api.get<ListBlockedDatesOutput>(`/api/public/blocked-dates` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListBlockedUsersOutput {
  users: {
    userId: string;
    name: string;
  }[];
}
/** The people the caller blocked. */
export function listBlockedUsers(): Promise<ListBlockedUsersOutput> {
  return api.get<ListBlockedUsersOutput>(`/api/public/blocks`);
}

export interface ListBookingsOutput {
  bookings: {
    id: string;
    billboardId: string;
    billboardTitle: string;
    billboardPhoto: string | null;
    startDate: string;
    endDate: string;
    days: number;
    totalPrice: number;
    status: string;
    message: string | null;
    requestedByMe: boolean;
    counterpartName: string | null;
    createdAt: string;
  }[];
}
/** The caller's booking requests and the requests on the caller's billboards, newest first. */
export function listBookings(): Promise<ListBookingsOutput> {
  return api.get<ListBookingsOutput>(`/api/public/bookings`);
}

export interface ListConversationsOutput {
  conversations: {
    id: string;
    billboardId: string;
    billboardTitle: string;
    billboardPhoto: string | null;
    otherUserId: string;
    otherName: string;
    lastMessage: string | null;
    lastMessageAt: string;
    unread: number;
  }[];
}
/** The caller's chats, latest first, without people the caller blocked. */
export function listConversations(): Promise<ListConversationsOutput> {
  return api.get<ListConversationsOutput>(`/api/public/conversations`);
}

export interface ListFavoritesOutput {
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
    minAdvanceBookingDays: number | null;
    ownerName: string | null;
  }[];
}
/** The billboards the signed-in business saved, most recent first. */
export function listFavorites(): Promise<ListFavoritesOutput> {
  return api.get<ListFavoritesOutput>(`/api/public/favorites`);
}

export interface ListMessagesInput {
  id: string;
}
export interface ListMessagesOutput {
  messages: {
    id: string;
    mine: boolean;
    text: string;
    booking: {
      billboardTitle: string;
      startDate: string;
      endDate: string;
      totalPrice: number;
    } | null;
    createdAt: string;
  }[];
}
/** The latest messages of one chat, oldest first, and marks the other person's as read. */
export function listMessages(input: ListMessagesInput): Promise<ListMessagesOutput> {
  const { id, ...rest } = input;
  return api.get<ListMessagesOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/messages` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListMyBillboardsOutput {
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
    minAdvanceBookingDays: number | null;
    ownerName: string | null;
    isAvailable: boolean;
    pauseReason: string | null;
  }[];
}
/** The signed-in owner's billboards, paused ones included. */
export function listMyBillboards(): Promise<ListMyBillboardsOutput> {
  return api.get<ListMyBillboardsOutput>(`/api/public/my-billboards`);
}

export interface RemoveFavoriteInput {
  billboardId: string;
}
export interface RemoveFavoriteOutput {
  billboardId: string;
}
/** Removes a billboard from the signed-in person's favourites. */
export function removeFavorite(input: RemoveFavoriteInput): Promise<RemoveFavoriteOutput> {
  const { billboardId, ...rest } = input;
  return api.delete<RemoveFavoriteOutput>(`/api/public/favorites/${encodeURIComponent(String(billboardId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ReportMessageInput {
  messageId: string;
  reason?: string;
}
export interface ReportMessageOutput {
  reported: boolean;
}
/** Reports a message of one of the caller's chats to Maddi's team. */
export function reportMessage(input: ReportMessageInput): Promise<ReportMessageOutput> {
  return api.post<ReportMessageOutput>(`/api/public/message-reports`, input);
}

export interface SearchPlacesInput {
  q: string;
  latitude?: number;
  longitude?: number;
}
export interface SearchPlacesOutput {
  places: {
    id: string;
    name: string;
    context: string;
    address: string;
    city: string;
    state: string;
    latitude: number;
    longitude: number;
  }[];
}
/** Addresses and places in Mexico that match the text, nearest to the given point first. */
export function searchPlaces(input: SearchPlacesInput): Promise<SearchPlacesOutput> {
  return api.get<SearchPlacesOutput>(`/api/public/places` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SendMessageInput {
  id: string;
  text: string;
}
export interface SendMessageOutput {
  id: string;
  mine: boolean;
  text: string;
  booking: {
    billboardTitle: string;
    startDate: string;
    endDate: string;
    totalPrice: number;
  } | null;
  createdAt: string;
}
/** Sends a text message in one of the caller's chats. */
export function sendMessage(input: SendMessageInput): Promise<SendMessageOutput> {
  const { id, ...rest } = input;
  return api.post<SendMessageOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/messages`, rest);
}

export interface SetUpMyAccountInput {
  role: "owner" | "business";
  fullName?: string;
  companyName?: string;
}
export interface SetUpMyAccountOutput {
  userId: string;
  fullName: string;
  companyName: string | null;
  role: ("owner" | "business" | "__unknown__") | null;
  isAdmin: boolean;
}
/** Creates the profile and the role of a new account. An existing role never changes. */
export function setUpMyAccount(input: SetUpMyAccountInput): Promise<SetUpMyAccountOutput> {
  return api.post<SetUpMyAccountOutput>(`/api/public/me`, input).then((data) => _knownEnums(data, {"props":{"role":{"anyOf":{"string":{"enum":["owner","business"]}}}}}) as SetUpMyAccountOutput);
}

export interface StartConversationInput {
  billboardId: string;
}
export interface StartConversationOutput {
  id: string;
}
/** Opens the chat between the signed-in business and a billboard's owner, or returns the one they have. */
export function startConversation(input: StartConversationInput): Promise<StartConversationOutput> {
  return api.post<StartConversationOutput>(`/api/public/conversations`, input);
}

export interface SubmitVerificationInput {
  ineFrontPath: string;
  ineBackPath: string;
  addressProofPath?: string;
  rfc?: string;
}
export interface SubmitVerificationOutput {
  status: string;
  notes: string | null;
}
/** Sends the signed-in owner's identity documents, uploaded before, for review. */
export function submitVerification(input: SubmitVerificationInput): Promise<SubmitVerificationOutput> {
  return api.post<SubmitVerificationOutput>(`/api/public/verification`, input);
}

export interface SuggestNearbyPlacesInput {
  latitude: number;
  longitude: number;
}
export interface SuggestNearbyPlacesOutput {
  places: string[];
}
/** Which kinds of places are within 500 m of a point, to pre-tick them when publishing. */
export function suggestNearbyPlaces(input: SuggestNearbyPlacesInput): Promise<SuggestNearbyPlacesOutput> {
  return api.get<SuggestNearbyPlacesOutput>(`/api/public/nearby-places` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface UnblockDatesInput {
  id: string;
}
export interface UnblockDatesOutput {
  id: string;
}
/** Puts a blocked range back on the calendar of the signed-in owner's billboard. */
export function unblockDates(input: UnblockDatesInput): Promise<UnblockDatesOutput> {
  const { id, ...rest } = input;
  return api.delete<UnblockDatesOutput>(`/api/public/blocked-dates/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface UnblockUserInput {
  userId: string;
}
export interface UnblockUserOutput {
  blocked: boolean;
}
/** Removes a block the caller set. */
export function unblockUser(input: UnblockUserInput): Promise<UnblockUserOutput> {
  const { userId, ...rest } = input;
  return api.delete<UnblockUserOutput>(`/api/public/blocks/${encodeURIComponent(String(userId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface UpdateBillboardInput {
  title?: string;
  pricePerMonth?: number;
  address?: string;
  city?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
  widthM?: number;
  heightM?: number;
  type?: string;
  isDigital?: boolean;
  illuminated?: boolean;
  /**
   * @maxItems 12
   */
  photos?: string[];
  /**
   * @maxItems 20
   */
  pointsOfInterest?: string[];
  minCampaignDays?: number;
  minAdvanceBookingDays?: number;
  isAvailable?: boolean;
  id: string;
}
export interface UpdateBillboardOutput {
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
  minAdvanceBookingDays: number | null;
  ownerName: string | null;
  isAvailable: boolean;
  pauseReason: string | null;
}
/** Changes the signed-in owner's billboard; pausing and resuming it is isAvailable. */
export function updateBillboard(input: UpdateBillboardInput): Promise<UpdateBillboardOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateBillboardOutput>(`/api/public/my-billboards/${encodeURIComponent(String(id))}`, rest);
}

export interface UploadBillboardPhotoInput {
  base64: string;
  mimeType: string;
}
export interface UploadBillboardPhotoOutput {
  url: string;
}
/** Stores one photo of the signed-in owner's billboard and returns its address. */
export function uploadBillboardPhoto(input: UploadBillboardPhotoInput): Promise<UploadBillboardPhotoOutput> {
  return api.post<UploadBillboardPhotoOutput>(`/api/public/billboard-photos`, input);
}

export interface UploadVerificationDocumentInput {
  kind: "ine-front" | "ine-back" | "address";
  base64: string;
  mimeType: string;
}
export interface UploadVerificationDocumentOutput {
  path: string;
}
/** Stores one identity document of the signed-in owner in their private folder. */
export function uploadVerificationDocument(input: UploadVerificationDocumentInput): Promise<UploadVerificationDocumentOutput> {
  return api.post<UploadVerificationDocumentOutput>(`/api/public/verification-documents`, input);
}
