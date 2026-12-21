// Poppins is Maddi's one typeface; React Native picks a weight by family name, not by fontWeight.
export const font = {
  regular: "Poppins_400Regular",
  medium: "Poppins_500Medium",
  semibold: "Poppins_600SemiBold",
  bold: "Poppins_700Bold",
} as const;

export type FontWeightName = keyof typeof font;
