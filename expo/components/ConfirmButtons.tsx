import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export interface ConfirmAction {
  label: string;
  /** The question shown before the action runs, such as "¿Aprobar esta campaña?". */
  question: string;
  confirmLabel: string;
  tone?: "primary" | "quiet" | "destructive";
  onConfirm: () => Promise<void>;
}

const tones = {
  primary: { box: "bg-primary", text: "text-primary-foreground" },
  quiet: { box: "bg-secondary", text: "text-foreground" },
  destructive: { box: "bg-destructive", text: "text-destructive-foreground" },
};

// Actions that cannot be undone ask once, in place, before they run.
export function ConfirmButtons({ actions }: { actions: ConfirmAction[] }) {
  const colors = useThemeColors();
  const [asking, setAsking] = useState<ConfirmAction | null>(null);
  const [busy, setBusy] = useState(false);

  if (asking) {
    const tone = tones[asking.tone ?? "primary"];
    return (
      <View className="gap-stack">
        <Text weight="medium" className="text-[15px]">
          {asking.question}
        </Text>
        <View className="flex-row gap-stack">
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => setAsking(null)}
            className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-secondary px-item active:opacity-80"
          >
            <Text weight="semibold" className="text-[15px]">
              Volver
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void asking.onConfirm().finally(() => {
                setBusy(false);
                setAsking(null);
              });
            }}
            className={cn("min-h-[44px] flex-1 items-center justify-center rounded-control px-item active:opacity-80", tone.box)}
          >
            {busy ? (
              <ActivityIndicator color={asking.tone === "quiet" ? colors.foreground : colors.primaryForeground} />
            ) : (
              <Text weight="semibold" className={cn("text-[15px]", tone.text)}>
                {asking.confirmLabel}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-row gap-stack">
      {actions.map((action) => {
        const tone = action.tone === "destructive" ? { box: "bg-secondary", text: "text-destructive" } : tones[action.tone ?? "primary"];
        return (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            onPress={() => setAsking(action)}
            className={cn("min-h-[44px] flex-1 items-center justify-center rounded-control px-item active:opacity-80", tone.box)}
          >
            <Text weight="semibold" className={cn("text-[15px]", tone.text)}>
              {action.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
