import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useAccount, type Role } from "@/lib/account";
import { hairline, useThemeColors } from "@/lib/theme";

const choices: { role: Role; title: string; body: string }[] = [
  { role: "business", title: "Anuncio mi marca", body: "Busco espectaculares, los guardo y solicito campañas." },
  { role: "owner", title: "Tengo espectaculares", body: "Publico mis espacios y respondo solicitudes." },
];

// A person who signed in with Google for the first time says once how they will use Maddi.
export function RolePicker() {
  const colors = useThemeColors();
  const { chooseRole } = useAccount();
  const [busy, setBusy] = useState<Role | null>(null);
  const [failed, setFailed] = useState(false);

  const choose = async (role: Role) => {
    setBusy(role);
    setFailed(false);
    try {
      await chooseRole(role);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View className="gap-item">
      <Text weight="semibold" className="text-[22px] leading-[28px]">
        ¿Cómo usarás Maddi?
      </Text>
      <Text className="text-[15px] leading-[22px] text-muted-foreground">
        Elige una opción para terminar de crear tu cuenta. No se puede cambiar después.
      </Text>
      {choices.map((choice) => (
        <Pressable
          key={choice.role}
          accessibilityRole="button"
          disabled={busy !== null}
          onPress={() => void choose(choice.role)}
          className="min-h-[72px] flex-row items-center gap-item rounded-card bg-card p-inset active:opacity-80"
          style={{ borderWidth: hairline, borderColor: colors.border }}
        >
          <View className="flex-1 gap-inline">
            <Text weight="semibold" className="text-[17px]">
              {choice.title}
            </Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">{choice.body}</Text>
          </View>
          {busy === choice.role ? <ActivityIndicator color={colors.primary} /> : null}
        </Pressable>
      ))}
      {failed ? (
        <Text className="text-[15px] text-destructive">No pudimos guardar tu elección. Inténtalo de nuevo.</Text>
      ) : null}
    </View>
  );
}
