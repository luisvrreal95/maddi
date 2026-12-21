import { Text as RNText, type TextProps as RNTextProps } from "react-native";

import { font, type FontWeightName } from "@/lib/fonts";
import { cn } from "@/lib/utils";

interface TextProps extends RNTextProps {
  variant?: "default" | "title" | "subtitle" | "caption";
  /** Poppins weight; each variant has its own default. */
  weight?: FontWeightName;
}

const variantStyles = {
  default: "text-base text-foreground",
  title: "text-2xl text-foreground",
  subtitle: "text-lg text-foreground",
  caption: "text-sm text-muted-foreground",
};

const variantWeight: Record<NonNullable<TextProps["variant"]>, FontWeightName> = {
  default: "regular",
  title: "bold",
  subtitle: "semibold",
  caption: "regular",
};

export function Text({ variant = "default", weight, className, style, ...props }: TextProps) {
  return (
    <RNText
      className={cn(variantStyles[variant], className)}
      style={[{ fontFamily: font[weight ?? variantWeight[variant]] }, style]}
      {...props}
    />
  );
}
