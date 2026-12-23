import { Image } from "expo-image";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Platform, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BillboardCard } from "@/components/BillboardCard";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { KeyboardScreen } from "@/components/KeyboardScreen";
import { MaddiMap } from "@/components/MaddiMap";
import { SegmentedControl } from "@/components/native";
import { Notice } from "@/components/Notice";
import { ScreenTitle } from "@/components/ScreenTitle";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { listBillboards } from "@/lib/api.gen";
import { rememberBillboards, type Billboard } from "@/lib/billboards-store";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { font } from "@/lib/fonts";
import { formatPrice } from "@/lib/format";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";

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

/** "$11,000" → "$11k": short enough for a label on the map. */
function shortPrice(value: number): string {
  if (value >= 1_000_000) return `$${Number((value / 1_000_000).toFixed(1))}M`;
  if (value >= 1000) return `$${Number((value / 1000).toFixed(value >= 10_000 ? 0 : 1))}k`;
  return formatPrice(value);
}

/** The billboard chosen on the map, as one row that opens its page. */
function MapPreview({ billboard }: { billboard: Billboard }) {
  const colors = useThemeColors();
  const photo = billboard.photos[0];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${billboard.title}, ${formatPrice(billboard.pricePerMonth)} al mes`}
      onPress={() => router.push({ pathname: "/billboard/[id]", params: { id: billboard.id } })}
      className="flex-row items-center gap-item bg-card p-stack active:opacity-80"
      style={{ borderRadius: radius.card, borderWidth: hairline, borderColor: colors.border, minHeight: 88 }}
    >
      <View className="bg-muted" style={{ width: 72, height: 72, borderRadius: radius.control, overflow: "hidden" }}>
        {photo ? (
          <Image
            source={{ uri: photo }}
            style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
            contentFit="cover"
            accessible={false}
          />
        ) : null}
      </View>
      <View className="flex-1 gap-inline">
        <Text weight="semibold" className="text-[15px] leading-[20px]" numberOfLines={1}>
          {billboard.title}
        </Text>
        <Text className="text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
          {billboard.address}
        </Text>
        <Text weight="bold" className="text-[17px] leading-[22px]" style={{ fontVariant: ["tabular-nums"] }}>
          {formatPrice(billboard.pricePerMonth)}
          <Text className="text-[13px] text-muted-foreground"> /mes</Text>
        </Text>
      </View>
    </Pressable>
  );
}

type ViewMode = "list" | "map";
const VIEW_OPTIONS: { label: string; value: ViewMode }[] = [
  { label: "Lista", value: "list" },
  { label: "Mapa", value: "map" },
];

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [mode, setMode] = useState<ViewMode>("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const header = (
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
      <SegmentedControl options={VIEW_OPTIONS} value={mode} onChange={setMode} />
    </View>
  );

  const markers = useMemo(
    () =>
      billboards.map((billboard) => ({
        id: billboard.id,
        latitude: billboard.latitude,
        longitude: billboard.longitude,
        label: shortPrice(billboard.pricePerMonth),
      })),
    [billboards],
  );
  const selected = selectedId ? billboards.find((billboard) => billboard.id === selectedId) : undefined;

  if (mode === "map") {
    return (
      <KeyboardScreen>
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <View
            style={{
              ...readable,
              paddingHorizontal: space.margin,
              paddingTop: insets.top + space.inset,
              paddingBottom: space.item,
            }}
          >
            {header}
          </View>
          <View style={{ flex: 1 }}>
            {status === "ready" && billboards.length > 0 ? (
              <MaddiMap
                markers={markers}
                selectedId={selectedId}
                onSelect={setSelectedId}
                accessibilityLabel="Mapa de espectaculares"
              />
            ) : (
              <View style={{ paddingHorizontal: space.margin }}>{empty}</View>
            )}
            {selected ? (
              <View
                style={{
                  position: "absolute",
                  left: space.margin,
                  right: space.margin,
                  // iPhone's tab bar floats over the screen; Quick view reports its own bar's height.
                  bottom: (Platform.OS === "web" ? clearance : insets.bottom + 64) + space.item,
                }}
              >
                <View style={readable}>
                  <MapPreview billboard={selected} />
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardScreen>
    );
  }

  return (
    <KeyboardScreen>
      <FlatList
        data={status === "ready" ? billboards : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BillboardCard billboard={item} />}
        ListHeaderComponent={header}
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
