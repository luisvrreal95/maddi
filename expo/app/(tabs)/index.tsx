import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { BillboardCard } from "@/components/BillboardCard";
import { KeyboardScreen } from "@/components/KeyboardScreen";
import { Notice } from "@/components/Notice";
import { ScreenTitle } from "@/components/ScreenTitle";
import { Input } from "@/components/ui/Input";
import { listBillboards } from "@/lib/api.gen";
import { rememberBillboards, type Billboard } from "@/lib/billboards-store";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { font } from "@/lib/fonts";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { radius, space, useThemeColors } from "@/lib/theme";

type Status = "loading" | "ready" | "error" | "unavailable";

function CardSkeleton() {
  return (
    <View>
      <View
        className="bg-muted"
        style={{ aspectRatio: 4 / 3, borderRadius: radius.card }}
      />
      <View className="mt-item h-[18px] w-2/3 rounded-control bg-muted" />
      <View className="mt-stack h-[14px] w-5/6 rounded-control bg-muted" />
      <View className="mt-item h-[24px] w-1/3 rounded-control bg-muted" />
    </View>
  );
}

export default function ExploreScreen() {
  const colors = useThemeColors();
  const padding = useTabScreenPadding();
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
      setStatus(
        error instanceof BackendUnavailableError ? "unavailable" : "error",
      );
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

  const empty =
    status === "loading" ? (
      <View style={{ gap: space.group }}>
        <CardSkeleton />
        <CardSkeleton />
      </View>
    ) : status === "error" ? (
      <Notice
        title="No pudimos cargar los espectaculares"
        body="Revisa tu conexión e inténtalo de nuevo."
        action={{ label: "Reintentar", onPress: () => void load(query, false) }}
      />
    ) : status === "unavailable" ? (
      <Notice
        title="Los espectaculares no están disponibles aquí"
        body="Esta vista no tiene conexión con Maddi. Ábrela desde el proyecto principal."
      />
    ) : query ? (
      <Notice
        title={`Sin resultados para “${query}”`}
        body="Prueba con otra calle, zona o ciudad."
      />
    ) : (
      <Notice
        title="Aún no hay espectaculares disponibles"
        body="Aquí aparecerán en cuanto los propietarios los publiquen."
      />
    );

  return (
    <KeyboardScreen>
      <FlatList
        data={status === "ready" ? billboards : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BillboardCard billboard={item} />}
        ListHeaderComponent={
          <View style={{ gap: space.item }}>
            <ScreenTitle>Explorar</ScreenTitle>
            <Input
              value={search}
              onChangeText={setSearch}
              placeholder="Calle, zona o ciudad"
              placeholderTextColor={colors.mutedForeground}
              accessibilityLabel="Buscar espectaculares"
              returnKeyType="search"
              autoCorrect={false}
              clearButtonMode="while-editing"
              style={{ fontFamily: font.regular }}
            />
          </View>
        }
        ListEmptyComponent={empty}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          ...readable,
          gap: space.group,
          paddingHorizontal: space.margin,
          ...padding,
        }}
      />
    </KeyboardScreen>
  );
}
