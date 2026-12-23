import { ImagePicker, UPDATE_NEEDED } from "@/lib/device";

export interface Picture {
  base64: string;
  mimeType: string;
}

export type PickResult = { pictures: Picture[] } | { problem: string };

/** Lets the person take a photo or choose up to `limit` from their gallery; an empty list means they backed out. */
export async function pickPictures(source: "library" | "camera", limit = 1): Promise<PickResult> {
  if (!ImagePicker) return { problem: UPDATE_NEEDED };
  try {
    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        return { problem: "Permite el acceso a la cámara en los ajustes del teléfono, o elige fotos de tu galería." };
      }
    }
    const options = { mediaTypes: ["images" as const], quality: 0.6, base64: true };
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: limit > 1, selectionLimit: limit });
    if (result.canceled) return { pictures: [] };
    const pictures: Picture[] = [];
    for (const asset of result.assets.slice(0, limit)) {
      // Quick view hands the picture over inside its address instead of beside it.
      const base64 = asset.base64 ?? (asset.uri.startsWith("data:") ? asset.uri.slice(asset.uri.indexOf(",") + 1) : null);
      if (base64) pictures.push({ base64, mimeType: asset.mimeType ?? "image/jpeg" });
    }
    return { pictures };
  } catch {
    return { problem: "No pudimos abrir tus fotos. Inténtalo de nuevo." };
  }
}
