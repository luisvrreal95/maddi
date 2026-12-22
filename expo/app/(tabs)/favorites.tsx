import { router } from "expo-router";
import { FlatList, RefreshControl, View } from "react-native";

import { BillboardCard } from "@/components/BillboardCard";
import { LoadState } from "@/components/LoadState";
import { Notice } from "@/components/Notice";
import { ScreenTitle } from "@/components/ScreenTitle";
import { useAccount } from "@/lib/account";
import { listFavorites } from "@/lib/api.gen";
import { rememberBillboards } from "@/lib/billboards-store";
import { readable } from "@/lib/layout";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useGate } from "@/lib/use-gate";
import { useLoad } from "@/lib/use-load";

export default function FavoritesScreen() {
  const colors = useThemeColors();
  const padding = useTabScreenPadding();
  const { account, favoriteIds } = useAccount();
  const gate = useGate({
    title: "Guarda los espectaculares que te interesan",
    body: "Inicia sesión para verlos aquí desde cualquier dispositivo.",
  });
  const isBusiness = account?.role === "business";
  const { data, status, reload, refresh, refreshing } = useLoad(async () => {
    const { billboards } = await listFavorites();
    rememberBillboards(billboards);
    return billboards;
  }, !gate && isBusiness);

  // A heart removed here leaves the list at once.
  const billboards = (data ?? []).filter((billboard) => favoriteIds.has(billboard.id));

  const empty = gate ? (
    gate
  ) : !isBusiness ? (
    <Notice
      title="Los favoritos son para anunciantes"
      body="Tu cuenta es de propietario: desde Cuenta puedes ver tus espectaculares."
    />
  ) : (
    <LoadState
      status={status}
      what="tus favoritos"
      retry={() => void reload()}
      empty={{
        title: "Aún no guardas espectaculares",
        body: "Toca el corazón de un espectacular para tenerlo aquí.",
        action: { label: "Explorar espectaculares", onPress: () => router.navigate("/") },
      }}
    />
  );

  return (
    <FlatList
      data={gate || !isBusiness ? [] : billboards}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <BillboardCard billboard={item} />}
      ListHeaderComponent={
        <View>
          <ScreenTitle>Favoritos</ScreenTitle>
        </View>
      }
      ListEmptyComponent={empty}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ ...readable, gap: space.group, paddingHorizontal: space.margin, ...padding }}
    />
  );
}
