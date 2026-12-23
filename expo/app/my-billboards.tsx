import { router } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BillboardCard } from "@/components/BillboardCard";
import { LoadState } from "@/components/LoadState";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { apiReason } from "@/lib/api-reason";
import { listMyBillboards, updateBillboard } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function MyBillboardsScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data, setData, status, reload, refresh, refreshing } = useLoad(async () => (await listMyBillboards()).billboards);
  const [changing, setChanging] = useState<string | null>(null);

  // Pausing hides the billboard from advertisers at once; the same button brings it back.
  const setAvailable = async (id: string, isAvailable: boolean) => {
    setChanging(id);
    try {
      const updated = await updateBillboard({ id, isAvailable });
      setData((current) => (current ?? []).map((item) => (item.id === id ? updated : item)));
      toast.show({
        message: isAvailable ? "Espectacular reactivado" : "Espectacular en pausa",
        action: { label: "Deshacer", onPress: () => void setAvailable(id, !isAvailable) },
      });
    } catch (error) {
      toast.show({ message: apiReason(error) ?? "No pudimos cambiarlo. Inténtalo de nuevo." });
    } finally {
      setChanging(null);
    }
  };

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View className="gap-stack">
          <BillboardCard billboard={item} linked={item.isAvailable} />
          {!item.isAvailable ? (
            <Text className="text-[13px] leading-[18px] text-muted-foreground">
              En pausa{item.pauseReason ? `: ${item.pauseReason}` : ""}. Los anunciantes no lo ven.
            </Text>
          ) : null}
          <View className="flex-row gap-stack">
            <Button
              variant="tinted"
              className="flex-1"
              accessibilityLabel={`Editar ${item.title}`}
              onPress={() => router.push({ pathname: "/billboard-form", params: { id: item.id } })}
            >
              Editar
            </Button>
            <Button
              variant="tinted"
              className="flex-1"
              accessibilityLabel={`Fechas de ${item.title}`}
              onPress={() => router.push({ pathname: "/billboard-dates", params: { id: item.id, title: item.title } })}
            >
              Fechas
            </Button>
            <Button
              variant="ghost"
              className="flex-1"
              accessibilityLabel={`${item.isAvailable ? "Pausar" : "Reactivar"} ${item.title}`}
              disabled={changing === item.id}
              onPress={() => void setAvailable(item.id, !item.isAvailable)}
            >
              {item.isAvailable ? "Pausar" : "Reactivar"}
            </Button>
          </View>
        </View>
      )}
      ListHeaderComponent={
        status === "ready" ? <Button onPress={() => router.push("/billboard-form")}>Publicar espectacular</Button> : undefined
      }
      ListEmptyComponent={
        <LoadState
          status={status}
          what="tus espectaculares"
          retry={() => void reload()}
          empty={{
            title: "Aún no publicas espectaculares",
            body: "Publica el primero con el botón de arriba; aparecerá aquí y en Explorar.",
          }}
        />
      }
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        ...readable,
        gap: space.group,
        paddingHorizontal: space.margin,
        paddingTop: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    />
  );
}
