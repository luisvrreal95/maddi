import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Linking, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MaddiMap } from "@/components/MaddiMap";
import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ZoomTarget } from "@/components/ui/ZoomLink";
import { Viewfinder } from "@/components/Viewfinder";
import { useAccount } from "@/lib/account";
import { ApiError, getBillboard, startConversation } from "@/lib/api.gen";
import { recallBillboard, rememberBillboards, type Billboard } from "@/lib/billboards-store";
import { formatMeters, formatPrice, groupThousands, illuminationLabel, typeLabel } from "@/lib/format";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";

const ACTION_HEIGHT = 52;

function mapsUrl(billboard: Billboard): string {
  const point = `${billboard.latitude},${billboard.longitude}`;
  const label = encodeURIComponent(billboard.title);
  if (Platform.OS === "ios") return `maps://?daddr=${point}&q=${label}`;
  if (Platform.OS === "android") return `geo:${point}?q=${point}(${label})`;
  return `https://www.google.com/maps/dir/?api=1&destination=${point}`;
}

function Fact({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const colors = useThemeColors();
  return (
    <View
      className="min-h-[48px] flex-row items-center justify-between gap-inset py-stack"
      style={last ? undefined : { borderBottomWidth: hairline, borderBottomColor: colors.border }}
    >
      <Text className="text-[15px] text-muted-foreground">{label}</Text>
      <Text weight="medium" className="flex-1 text-right text-[15px]" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

export default function BillboardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const { session, account, favoriteIds, toggleFavorite } = useAccount();
  const [opening, setOpening] = useState(false);
  const [billboard, setBillboard] = useState<Billboard | undefined>(() => recallBillboard(id));
  const [failure, setFailure] = useState<"missing" | "error" | null>(null);
  const [page, setPage] = useState(0);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      const fresh = await getBillboard({ id });
      rememberBillboards([fresh]);
      setBillboard(fresh);
    } catch (error) {
      setFailure(error instanceof ApiError && (error.status === 404 || error.status === 400) ? "missing" : "error");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const heroHeight = Math.min(width * 0.75, 520);

  const openMap = useCallback(async () => {
    if (!billboard) return;
    try {
      await Linking.openURL(mapsUrl(billboard));
    } catch {
      toast.show({ message: "No pudimos abrir el mapa en este dispositivo" });
    }
  }, [billboard, toast]);

  // Guests and businesses can save, write and reserve; an owner's account only browses.
  const canAct = !session || account?.role === "business" || (Boolean(account) && !account?.role && !account?.isAdmin);
  const saved = billboard ? favoriteIds.has(billboard.id) : false;

  const needAccount = (): boolean => {
    if (session && account?.role === "business") return false;
    // A new account first says how it will use Maddi, in Cuenta.
    if (session) router.navigate("/account");
    else router.push("/sign-in");
    return true;
  };

  const save = async () => {
    if (!billboard || needAccount()) return;
    const ok = await toggleFavorite(billboard.id);
    if (!ok) toast.show({ message: "No pudimos actualizar tus favoritos" });
  };

  const message = async () => {
    if (!billboard || needAccount() || opening) return;
    setOpening(true);
    try {
      const { id: conversationId } = await startConversation({ billboardId: billboard.id });
      router.push({
        pathname: "/chat/[id]",
        params: { id: conversationId, ...(billboard.ownerName ? { name: billboard.ownerName } : null) },
      });
    } catch {
      toast.show({ message: "No pudimos abrir el chat. Inténtalo de nuevo." });
    } finally {
      setOpening(false);
    }
  };

  const reserve = () => {
    if (!billboard || needAccount()) return;
    router.push({ pathname: "/reserve/[id]", params: { id: billboard.id } });
  };

  if (!billboard) {
    return (
      <View className="flex-1 bg-background">
        <ZoomTarget style={{ width: "100%", height: heroHeight }}>
          <View className="flex-1 bg-muted" />
        </ZoomTarget>
        {failure ? (
          <View className="items-center gap-item px-margin py-pause">
            <Text weight="semibold" className="text-center text-[17px]">
              {failure === "missing" ? "Este espectacular ya no está disponible" : "No pudimos cargar este espectacular"}
            </Text>
            {failure === "error" ? (
              <Button className="mt-stack" onPress={() => void load()}>
                Reintentar
              </Button>
            ) : null}
          </View>
        ) : (
          <View className="gap-item px-margin pt-margin">
            <View className="h-[28px] w-3/4 rounded-control bg-muted" />
            <View className="h-[16px] w-full rounded-control bg-muted" />
            <View className="mt-margin h-[40px] w-1/2 rounded-control bg-muted" />
          </View>
        )}
      </View>
    );
  }

  const photos = billboard.photos;
  const facts: { label: string; value: string }[] = [
    { label: "Medidas", value: `${formatMeters(billboard.widthM)} × ${formatMeters(billboard.heightM)} m` },
    { label: "Tipo", value: typeLabel(billboard.type) },
    { label: "Iluminación", value: illuminationLabel(billboard.illumination) },
    { label: "Caras", value: String(billboard.faces) },
  ];
  if (billboard.minCampaignDays) {
    facts.push({ label: "Campaña mínima", value: `${billboard.minCampaignDays} días` });
  }
  if (billboard.ownerName) facts.push({ label: "Propietario", value: billboard.ownerName });

  return (
    <View className="flex-1 bg-background">
      {canAct ? (
        <HeaderActions
          tint={colors.primary}
          actions={[
            {
              icon: saved ? "heart.fill" : "heart",
              label: saved ? "Quitar de favoritos" : "Guardar en favoritos",
              onPress: () => void save(),
            },
          ]}
        />
      ) : null}
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: insets.bottom + ACTION_HEIGHT + space.inset + space.group }}
      >
        <ZoomTarget style={{ width: "100%", height: heroHeight }}>
          <View className="flex-1 items-center justify-center bg-muted">
            {photos.length > 0 ? (
              <FlatList
                data={photos}
                keyExtractor={(uri, index) => `${index}-${uri}`}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={StyleSheet.absoluteFill}
                onMomentumScrollEnd={(event) => setPage(Math.round(event.nativeEvent.contentOffset.x / width))}
                renderItem={({ item, index }) => (
                  <Image
                    source={{ uri: item }}
                    style={{ width, height: heroHeight }}
                    contentFit="cover"
                    accessibilityLabel={`Foto ${index + 1} de ${photos.length} de ${billboard.title}`}
                  />
                )}
              />
            ) : (
              <SymbolView {...symbolProps("photo")} size={40} tintColor={colors.mutedForeground} />
            )}
            <Viewfinder top={insets.top + 60} />
            {photos.length > 1 ? (
              <View className="absolute bottom-item left-item rounded-full bg-background px-item py-inline">
                <Text weight="medium" className="text-[13px]" style={{ fontVariant: ["tabular-nums"] }}>
                  {page + 1} / {photos.length}
                </Text>
              </View>
            ) : null}
          </View>
        </ZoomTarget>

        <View style={readable} className="px-margin pt-margin">
          <Text weight="bold" className="text-[28px] leading-[34px]" style={{ letterSpacing: -0.6 }}>
            {billboard.title}
          </Text>
          <Text className="mt-stack text-[15px] leading-[22px] text-muted-foreground">{billboard.address}</Text>

          <View className="mt-group flex-row flex-wrap items-end justify-between gap-item">
            <View>
              <Text className="text-[13px] text-muted-foreground">Precio mensual</Text>
              <View className="flex-row items-baseline gap-inline">
                <Text weight="bold" className="text-[34px] leading-[42px]" style={{ fontVariant: ["tabular-nums"] }}>
                  {formatPrice(billboard.pricePerMonth)}
                </Text>
                <Text className="text-[15px] text-muted-foreground">/mes</Text>
              </View>
            </View>
            {billboard.dailyImpressions ? (
              <View className="mb-stack rounded-control bg-primary px-item py-stack">
                <Text weight="semibold" className="text-[15px] leading-[20px] text-primary-foreground">
                  +{groupThousands(billboard.dailyImpressions)} al día
                </Text>
              </View>
            ) : null}
          </View>

          <View className="mt-group">
            {facts.map((fact, index) => (
              <Fact key={fact.label} label={fact.label} value={fact.value} last={index === facts.length - 1} />
            ))}
          </View>

          {billboard.description ? (
            <View className="mt-group gap-item">
              <Text weight="semibold" className="text-[17px]">
                Descripción
              </Text>
              <Text className="text-[15px] leading-[22px] text-muted-foreground">{billboard.description}</Text>
            </View>
          ) : null}

          <View className="mt-group gap-item">
            <Text weight="semibold" className="text-[17px]">
              Ubicación
            </Text>
            <View
              style={{ height: 200, borderRadius: radius.card, overflow: "hidden", borderWidth: hairline, borderColor: colors.border }}
            >
              <MaddiMap
                center={{ latitude: billboard.latitude, longitude: billboard.longitude }}
                zoom={14}
                markers={[{ id: billboard.id, latitude: billboard.latitude, longitude: billboard.longitude, label: "" }]}
                interactive={false}
                accessibilityLabel={`Mapa de ${billboard.address}`}
              />
            </View>
            <Text className="text-[15px] leading-[22px] text-muted-foreground">{billboard.address}</Text>
          </View>

          {billboard.pointsOfInterest.length > 0 ? (
            <View className="mt-group gap-item">
              <Text weight="semibold" className="text-[17px]">
                Cerca de aquí
              </Text>
              {billboard.pointsOfInterest.map((place) => (
                <View key={place} className="flex-row items-center gap-stack">
                  <SymbolView {...symbolProps("mappin")} size={18} tintColor={colors.primary} />
                  <Text className="flex-1 text-[15px] leading-[22px]">{place}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View
        className="absolute bottom-0 left-0 right-0 bg-background px-margin pt-item"
        style={{ paddingBottom: insets.bottom + space.item, borderTopWidth: hairline, borderTopColor: colors.border }}
      >
        <View className="flex-row gap-stack" style={readable}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cómo llegar"
            onPress={() => void openMap()}
            className={
              canAct
                ? "items-center justify-center rounded-control bg-secondary active:opacity-80"
                : "flex-1 flex-row items-center justify-center gap-stack rounded-control bg-primary active:opacity-80"
            }
            style={{ minHeight: ACTION_HEIGHT, minWidth: ACTION_HEIGHT }}
          >
            <SymbolView
              {...symbolProps("location.north")}
              size={20}
              tintColor={canAct ? colors.foreground : colors.primaryForeground}
            />
            {canAct ? null : (
              <Text weight="semibold" className="text-[17px] text-primary-foreground">
                Cómo llegar
              </Text>
            )}
          </Pressable>
          {canAct ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Escribir al propietario"
                onPress={() => void message()}
                className="items-center justify-center rounded-control bg-secondary active:opacity-80"
                style={{ minHeight: ACTION_HEIGHT, minWidth: ACTION_HEIGHT }}
              >
                <SymbolView {...symbolProps("bubble")} size={20} tintColor={colors.foreground} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={reserve}
                className="flex-1 items-center justify-center rounded-control bg-primary active:opacity-80"
                style={{ minHeight: ACTION_HEIGHT }}
              >
                <Text weight="semibold" className="text-[17px] text-primary-foreground">
                  Solicitar reserva
                </Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}
