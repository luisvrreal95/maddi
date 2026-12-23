import { requireOptionalNativeModule } from "expo";
import type * as ImagePickerModule from "expo-image-picker";
import type * as LocationModule from "expo-location";
import { Platform } from "react-native";

// Null in an installed build made before the camera, gallery or location were added to the app.
export const ImagePicker: typeof ImagePickerModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExponentImagePicker") ? require("expo-image-picker") : null;

export const Location: typeof LocationModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoLocation") ? require("expo-location") : null;

export const UPDATE_NEEDED = "Actualiza la app de Maddi para usar esta función.";
