import { View } from "react-native";

import { useThemeColors } from "@/lib/theme";

const SIZE = 18;
const INSET = 14;

// Maddi's mark on every billboard photo: two lime corners, as if framing the billboard through a viewfinder.
export function Viewfinder({ top = INSET }: { /** Distance of the upper corner from the top, to clear a header over the photo. */ top?: number }) {
  const colors = useThemeColors();
  const corner = { position: "absolute", width: SIZE, height: SIZE, borderColor: colors.primary } as const;
  return (
    <>
      <View
        pointerEvents="none"
        style={{ ...corner, top, left: INSET, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: 4 }}
      />
      <View
        pointerEvents="none"
        style={{
          ...corner,
          bottom: INSET,
          right: INSET,
          borderBottomWidth: 2,
          borderRightWidth: 2,
          borderBottomRightRadius: 4,
        }}
      />
    </>
  );
}
