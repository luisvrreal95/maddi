import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** A short centred state: nothing here yet, sign in first, or something failed, with its one way forward. */
export function Notice({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View className="items-center gap-item py-pause">
      <Text weight="semibold" className="text-center text-[17px]">
        {title}
      </Text>
      {body ? <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">{body}</Text> : null}
      {action ? (
        <Button className="mt-stack" onPress={action.onPress}>
          {action.label}
        </Button>
      ) : null}
    </View>
  );
}

export function RowSkeleton() {
  return (
    <View className="flex-row items-center gap-item py-item">
      <View className="h-[56px] w-[56px] rounded-control bg-muted" />
      <View className="flex-1 gap-stack">
        <View className="h-[16px] w-2/3 rounded-control bg-muted" />
        <View className="h-[14px] w-1/2 rounded-control bg-muted" />
      </View>
    </View>
  );
}
