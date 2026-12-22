import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BillboardCard } from "@/components/BillboardCard";
import { LoadState } from "@/components/LoadState";
import { Text } from "@/components/ui/Text";
import { listMyBillboards } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function MyBillboardsScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { data, status, reload, refresh, refreshing } = useLoad(async () => (await listMyBillboards()).billboards);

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
        </View>
      )}
      ListEmptyComponent={
        <LoadState
          status={status}
          what="tus espectaculares"
          retry={() => void reload()}
          empty={{
            title: "Aún no publicas espectaculares",
            body: "Por ahora se publican desde el sitio de Maddi; aquí aparecerán en cuanto los registres.",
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
