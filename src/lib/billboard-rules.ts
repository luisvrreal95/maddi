// Maddi's rules for publishing a billboard, shared by every way one is published or edited.

export const BILLBOARD_TYPES = [
  "espectacular",
  "pantalla_digital",
  "mural",
  "mupi",
  "valla",
  "puente_peatonal",
  "parabus",
  "totem",
] as const;

export const MAX_BILLBOARD_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const DEFAULT_MIN_CAMPAIGN_DAYS = 30;

// How the person publishing relates to the location.
export type OwnerRelationship = "owner" | "admin" | "broker";

/** A digital screen is always digital; other types are digital only when the owner says so. */
export function isDigitalFor(type: string, isDigital: boolean): boolean {
  return type === "pantalla_digital" ? true : isDigital;
}

export interface BillboardDraft {
  title: string;
  pricePerMonth: number;
  address: string;
  widthM: number;
  heightM: number;
  photos: string[];
  relationship: OwnerRelationship;
  authorizationConfirmed: boolean;
}

/** Why this billboard cannot be published, in the publisher's words, or null when it can. */
export function billboardProblem(draft: BillboardDraft): string | null {
  if (!draft.title.trim()) return "Escribe el nombre del espectacular.";
  if (!(draft.pricePerMonth > 0)) return "Escribe el precio mensual.";
  if (!draft.address.trim()) return "Selecciona la ubicación del espectacular.";
  if (!(draft.widthM > 0) || !(draft.heightM > 0)) return "Escribe el ancho y el alto en metros.";
  if (draft.photos.length > MAX_BILLBOARD_PHOTOS) return `Máximo ${MAX_BILLBOARD_PHOTOS} imágenes permitidas.`;
  if (draft.relationship !== "owner" && !draft.authorizationConfirmed) {
    return "Debes confirmar que tienes autorización para comercializar esta ubicación.";
  }
  return null;
}

/** Why this photo cannot be used, or null when it can. */
export function photoProblem(mimeType: string, bytes: number): string | null {
  if (!mimeType.startsWith("image/")) return "Solo se permiten imágenes.";
  if (bytes > MAX_PHOTO_BYTES) return "La imagen no debe superar 5MB.";
  return null;
}

// The places an owner can tick, and the nearby-place categories that suggest each one.
export const POI_CATEGORY_MAP: Record<string, string[]> = {
  "Plaza comerciales": ["Centros comerciales", "Tiendas departamentales", "Tiendas"],
  Escuelas: ["Escuelas", "Universidades"],
  Restaurantes: ["Restaurantes", "Cafés y bares", "Supermercados"],
  Gasolineras: ["Gasolineras", "Lavado de autos", "Talleres"],
  Oficinas: ["Bancos", "Gobierno", "Correos"],
  "Áreas verdes": ["Parques", "Centros deportivos", "Gimnasios"],
};

export function suggestedPlaces(found: { name: string; count: number }[]): string[] {
  return Object.entries(POI_CATEGORY_MAP)
    .filter(([, sources]) => found.some((category) => category.count > 0 && sources.includes(category.name)))
    .map(([place]) => place);
}
