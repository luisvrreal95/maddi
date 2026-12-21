import { Stack } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BillboardCard } from "@/components/BillboardCard";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listBillboards } from "@/lib/api.gen";
import { rememberBillboards, type Billboard } from "@/lib/billboards-store";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { radius, space, useThemeColors } from "@/lib/theme";

type Status = "loading" | "ready" | "error" | "unavailable";

function CardSkeleton() {
  return (
    <View>
      <View className="bg-muted" style={{ aspectRatio: 4 / 3, borderRadius: radius.card }} />
      <View className="mt-item h-[18px] w-2/3 rounded-control bg-muted" />
      <View className="mt-stack h-[14px] w-5/6 rounded-control bg-muted" />
      <View className="mt-item h-[24px] w-1/3 rounded-control bg-muted" />
    </View>
  );
}

export default function ExploreScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("loading");
  const [billboards, setBillboards] = useState<Billboard[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  // The list follows the search text a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (q: string, quiet: boolean) => {
    const request = ++latest.current;
    if (!quiet) setStatus("loading");
    try {
      const result = await listBillboards(q ? { q } : {});
      if (request !== latest.current) return;
      rememberBillboards(result.billboards);
      setBillboards(result.billboards);
      setStatus("ready");
    } catch (error) {
      if (request !== latest.current) return;
      setStatus(error instanceof BackendUnavailableError ? "unavailable" : "error");
    }
  }, []);

  useEffect(() => {
    void load(query, false);
  }, [load, query]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(query, true);
    setRefreshing(false);
  }, [load, query]);

  const screenOptions = useMemo(
    () => ({
      headerSearchBarOptions: {
        placeholder: "Calle, zona o ciudad",
        hideWhenScrolling: false,
        onChangeText: (event: { nativeEvent: { text: string } }) => setSearch(event.nativeEvent.text),
        onCancelButtonPress: () => setSearch(""),
      },
    }),
    [],
  );

  const empty =
    status === "loading" ? (
      <View style={{ gap: space.group }}>
        <CardSkeleton />
        <CardSkeleton />
      </View>
    ) : status === "error" ? (
      <View className="items-center gap-item py-pause">
        <Text weight="semibold" className="text-center text-[17px]">
          No pudimos cargar los espectaculares
        </Text>
        <Text className="text-center text-[15px] text-muted-foreground">Revisa tu conexión e inténtalo de nuevo.</Text>
        <Button className="mt-stack" onPress={() => void load(query, false)}>
          Reintentar
        </Button>
      </View>
    ) : status === "unavailable" ? (
      <View className="items-center gap-item py-pause">
        <Text weight="semibold" className="text-center text-[17px]">
          Los espectaculares no están disponibles aquí
        </Text>
        <Text className="text-center text-[15px] text-muted-foreground">
          Esta vista no tiene conexión con Maddi. Ábrela desde el proyecto principal.
        </Text>
      </View>
    ) : query ? (
      <View className="items-center gap-item py-pause">
        <Text weight="semibold" className="text-center text-[17px]">
          Sin resultados para “{query}”
        </Text>
        <Text className="text-center text-[15px] text-muted-foreground">Prueba con otra calle, zona o ciudad.</Text>
      </View>
    ) : (
      <View className="items-center gap-item py-pause">
        <Text weight="semibold" className="text-center text-[17px]">
          Aún no hay espectaculares disponibles
        </Text>
        <Text className="text-center text-[15px] text-muted-foreground">
          Aquí aparecerán en cuanto los propietarios los publiquen.
        </Text>
      </View>
    );

  return (
    <>
      <Stack.Screen options={screenOptions} />
      <FlatList
        data={status === "ready" ? billboards : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BillboardCard billboard={item} />}
        ListEmptyComponent={empty}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          ...readable,
          gap: space.group,
          paddingHorizontal: space.margin,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
      />
    </>
  );
}
