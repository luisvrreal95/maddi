import { View } from "react-native";

import { Text } from "@/components/ui/Text";

/** What a map shows before it is drawn, and when it cannot be drawn at all. */
export function MapFallback({ message }: { message?: string }) {
  return (
    <View className="flex-1 items-center justify-center bg-muted px-margin">
      {message ? <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">{message}</Text> : null}
    </View>
  );
}
