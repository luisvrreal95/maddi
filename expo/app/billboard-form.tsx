import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScreen } from "@/components/KeyboardScreen";
import { MaddiMap } from "@/components/MaddiMap";
import { SegmentedControl, Toggle } from "@/components/native";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { apiReason } from "@/lib/api-reason";
import {
  createBillboard,
  listMyBillboards,
  searchPlaces,
  suggestNearbyPlaces,
  updateBillboard,
  uploadBillboardPhoto,
  type SearchPlacesOutput,
} from "@/lib/api.gen";
import { ImagePicker, Location, UPDATE_NEEDED } from "@/lib/device";
import { font } from "@/lib/fonts";
import { typeLabel } from "@/lib/format";
import { readable } from "@/lib/layout";
import type { MapPoint } from "@/lib/map-html";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Place = SearchPlacesOutput["places"][number];
type Relationship = "owner" | "admin" | "broker";

const TYPES = ["espectacular", "pantalla_digital", "mural", "mupi", "valla", "puente_peatonal", "parabus", "totem"];
const PLACES = ["Plaza comerciales", "Escuelas", "Restaurantes", "Gasolineras", "Oficinas", "Áreas verdes"];
const MAX_PHOTOS = 6;
const RELATIONSHIPS: { label: string; value: Relationship }[] = [
  { label: "Dueño legal", value: "owner" },
  { label: "Administrador", value: "admin" },
  { label: "Broker", value: "broker" },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View className="gap-item">
      <View className="gap-inline">
        <Text accessibilityRole="header" weight="semibold" className="text-[20px] leading-[26px]">
          {title}
        </Text>
        {hint ? <Text className="text-[15px] leading-[22px] text-muted-foreground">{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  numeric,
  className,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  numeric?: boolean;
  className?: string;
}) {
  const colors = useThemeColors();
  return (
    <View className={cn("gap-inline", className)}>
      <Text className="text-[13px] leading-[18px] text-muted-foreground">{label}</Text>
      <Input
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        accessibilityLabel={label}
        keyboardType={numeric ? "decimal-pad" : "default"}
        style={{ fontFamily: font.regular }}
      />
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        "min-h-[44px] items-center justify-center rounded-full px-inset active:opacity-80",
        selected ? "bg-primary" : "bg-secondary",
      )}
    >
      <Text weight="medium" className={cn("text-[15px]", selected ? "text-primary-foreground" : "text-foreground")}>
        {label}
      </Text>
    </Pressable>
  );
}

const number = (text: string) => Number(text.replace(",", ".").trim());

export default function BillboardFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [loading, setLoading] = useState(editing);
  const [loadFailed, setLoadFailed] = useState(false);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [point, setPoint] = useState<MapPoint | null>(null);
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [type, setType] = useState("espectacular");
  const [isDigital, setIsDigital] = useState(false);
  const [illuminated, setIlluminated] = useState(true);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [places, setPlaces] = useState<string[]>([]);
  const [minDays, setMinDays] = useState("30");
  const [advanceDays, setAdvanceDays] = useState("7");
  const [available, setAvailable] = useState(true);
  const [relationship, setRelationship] = useState<Relationship>("owner");
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Typing in the address asks for suggestions; filling it from a suggestion or the saved billboard does not.
  const typing = useRef(false);
  const placesTouched = useRef(false);

  useEffect(() => {
    if (!id) return;
    listMyBillboards().then(
      ({ billboards }) => {
        const found = billboards.find((billboard) => billboard.id === id);
        if (!found) return setLoadFailed(true);
        setTitle(found.title);
        setPrice(String(found.pricePerMonth));
        setAddress(found.address);
        setCity(found.city);
        setState(found.state);
        setPoint({ latitude: found.latitude, longitude: found.longitude });
        setPhotos(found.photos);
        setType(found.type);
        setIsDigital(found.isDigital);
        setIlluminated(found.illumination === "iluminado");
        setWidth(String(found.widthM));
        setHeight(String(found.heightM));
        setPlaces(found.pointsOfInterest);
        placesTouched.current = true;
        setMinDays(String(found.minCampaignDays ?? 30));
        setAdvanceDays(String(found.minAdvanceBookingDays ?? 7));
        setAvailable(found.isAvailable);
        setLoading(false);
      },
      () => setLoadFailed(true),
    );
  }, [id]);

  useEffect(() => {
    if (!typing.current) return;
    const text = address.trim();
    if (text.length < 3) return setSuggestions([]);
    let live = true;
    const timer = setTimeout(() => {
      setSearching(true);
      searchPlaces({ q: text, ...(point ?? {}) }).then(
        (result) => {
          if (live) setSuggestions(result.places);
        },
        () => {
          if (live) setSuggestions([]);
        },
      ).finally(() => {
        if (live) setSearching(false);
      });
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // The point only biases the search; a new point alone must not search again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  const suggestPlaces = (at: MapPoint) => {
    if (placesTouched.current) return;
    suggestNearbyPlaces(at).then(
      (result) => {
        if (!placesTouched.current) setPlaces(result.places);
      },
      () => undefined,
    );
  };

  const choosePlace = (place: Place) => {
    typing.current = false;
    setSuggestions([]);
    setAddress(place.address || place.name);
    setCity(place.city);
    setState(place.state);
    const at = { latitude: place.latitude, longitude: place.longitude };
    setPoint(at);
    suggestPlaces(at);
  };

  const locateMe = async () => {
    if (!Location) return setProblem(UPDATE_NEEDED);
    setLocating(true);
    setProblem(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setProblem("Permite el acceso a tu ubicación en los ajustes del teléfono, o busca la dirección.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({});
      const at = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setPoint(at);
      suggestPlaces(at);
    } catch {
      setProblem("No pudimos obtener tu ubicación. Busca la dirección.");
    } finally {
      setLocating(false);
    }
  };

  const addPhotos = async (source: "library" | "camera") => {
    if (!ImagePicker) return setProblem(UPDATE_NEEDED);
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return setProblem(`Máximo ${MAX_PHOTOS} imágenes permitidas.`);
    setProblem(null);
    try {
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setProblem("Permite el acceso a la cámara en los ajustes del teléfono, o elige fotos de tu galería.");
          return;
        }
      }
      const options = { mediaTypes: ["images" as const], quality: 0.6, base64: true };
      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: true, selectionLimit: remaining });
      if (result.canceled) return;
      setUploading(true);
      const added: string[] = [];
      let refused: string | null = null;
      for (const asset of result.assets.slice(0, remaining)) {
        // Quick view hands the picture over inside its address instead of beside it.
        const base64 = asset.base64 ?? (asset.uri.startsWith("data:") ? asset.uri.slice(asset.uri.indexOf(",") + 1) : null);
        if (!base64) continue;
        try {
          added.push((await uploadBillboardPhoto({ base64, mimeType: asset.mimeType ?? "image/jpeg" })).url);
        } catch (error) {
          refused = apiReason(error) ?? "No pudimos subir una de las fotos. Inténtalo de nuevo.";
        }
      }
      if (added.length > 0) setPhotos((current) => [...current, ...added].slice(0, MAX_PHOTOS));
      if (refused) setProblem(refused);
    } catch {
      setProblem("No pudimos abrir tus fotos. Inténtalo de nuevo.");
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    const fields = {
      title: title.trim(),
      pricePerMonth: number(price),
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      widthM: number(width),
      heightM: number(height),
    };
    // The same checks the backend makes, said before the request is sent.
    const missing = !fields.title
      ? "Escribe el nombre del espectacular."
      : !(fields.pricePerMonth > 0)
        ? "Escribe el precio mensual."
        : !fields.address || !point
          ? "Selecciona la ubicación del espectacular."
          : !(fields.widthM > 0) || !(fields.heightM > 0)
            ? "Escribe el ancho y el alto en metros."
            : !editing && relationship !== "owner" && !authorized
              ? "Debes confirmar que tienes autorización para comercializar esta ubicación."
              : null;
    if (missing || !point) return setProblem(missing);
    setBusy(true);
    setProblem(null);
    const body = {
      ...fields,
      latitude: point.latitude,
      longitude: point.longitude,
      type,
      isDigital,
      illuminated,
      photos,
      pointsOfInterest: places,
      minCampaignDays: Math.max(1, Math.round(number(minDays)) || 30),
      minAdvanceBookingDays: Math.max(0, Math.round(number(advanceDays)) || 0),
      isAvailable: available,
    };
    try {
      if (id) await updateBillboard({ id, ...body });
      else await createBillboard({ ...body, relationship, authorizationConfirmed: authorized });
      toast.show({ message: id ? "Cambios guardados" : "Espectacular publicado" });
      router.back();
    } catch (error) {
      setProblem(apiReason(error) ?? "No pudimos guardar el espectacular. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const screenTitle = <Stack.Screen options={{ title: editing ? "Editar espectacular" : "Publicar espectacular" }} />;

  if (loadFailed || loading) {
    return (
      <View className="flex-1 bg-background px-margin">
        {screenTitle}
        {loadFailed ? (
          <Notice title="No pudimos cargar este espectacular" body="Vuelve e inténtalo de nuevo." />
        ) : (
          <View className="gap-item pt-margin">
            <View className="h-[24px] w-2/3 rounded-control bg-muted" />
            <View className="h-[48px] rounded-control bg-muted" />
            <View className="h-[48px] rounded-control bg-muted" />
            <View className="h-[200px] rounded-control bg-muted" />
          </View>
        )}
      </View>
    );
  }

  return (
    <KeyboardScreen offset={insets.top + 44}>
      {screenTitle}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          ...readable,
          gap: space.group,
          paddingHorizontal: space.margin,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
      >
        <Section title="Nombre y precio">
          <Field label="Nombre del espectacular" value={title} onChangeText={setTitle} placeholder="Ej. Justo Sierra y Reforma" />
          <Field label="Precio mensual (MXN)" value={price} onChangeText={setPrice} placeholder="11000" numeric />
        </Section>

        <Section title="Ubicación" hint="Busca la dirección y mueve el mapa hasta que el pin quede sobre el espectacular.">
          <Field
            label="Dirección"
            value={address}
            onChangeText={(text) => {
              typing.current = true;
              setAddress(text);
            }}
            placeholder="Calle, colonia o lugar cercano"
          />
          {searching && suggestions.length === 0 ? <ActivityIndicator color={colors.primary} /> : null}
          {suggestions.length > 0 ? (
            <View className="bg-card" style={{ borderRadius: radius.control, borderWidth: hairline, borderColor: colors.border }}>
              {suggestions.map((place, index) => (
                <Pressable
                  key={place.id}
                  accessibilityRole="button"
                  onPress={() => choosePlace(place)}
                  className="min-h-[52px] justify-center px-inset py-stack active:bg-secondary"
                  style={index > 0 ? { borderTopWidth: hairline, borderTopColor: colors.border } : undefined}
                >
                  <Text weight="medium" className="text-[15px] leading-[20px]" numberOfLines={1}>
                    {place.name}
                  </Text>
                  {place.context ? (
                    <Text className="text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
                      {place.context}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
          <Button variant="tinted" onPress={() => void locateMe()} disabled={locating}>
            {locating ? "Buscando tu ubicación…" : "Usar mi ubicación actual"}
          </Button>
          {point ? (
            <View style={{ height: 260, borderRadius: radius.card, overflow: "hidden", borderWidth: hairline, borderColor: colors.border }}>
              <MaddiMap
                picker
                center={point}
                zoom={16}
                onCenterChange={setPoint}
                accessibilityLabel="Mapa para ubicar el espectacular"
              />
            </View>
          ) : null}
          <View className="flex-row gap-item">
            <Field label="Ciudad" value={city} onChangeText={setCity} className="flex-1" />
            <Field label="Estado" value={state} onChangeText={setState} className="flex-1" />
          </View>
        </Section>

        <Section title="Fotos" hint={`Hasta ${MAX_PHOTOS} imágenes. La primera es la portada.`}>
          {photos.length > 0 ? (
            <View className="flex-row flex-wrap gap-stack">
              {photos.map((photo, index) => (
                <View key={photo} style={{ width: 104, height: 104, borderRadius: radius.control, overflow: "hidden" }} className="bg-muted">
                  <Image
                    source={{ uri: photo }}
                    style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
                    contentFit="cover"
                    accessible={false}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar foto ${index + 1}`}
                    onPress={() => setPhotos((current) => current.filter((item) => item !== photo))}
                    className="absolute right-0 top-0 items-center justify-center active:opacity-80"
                    style={{ width: 44, height: 44 }}
                  >
                    <View className="h-[28px] w-[28px] items-center justify-center rounded-full bg-background">
                      <SymbolView {...symbolProps("xmark")} size={14} tintColor={colors.foreground} />
                    </View>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          {uploading ? (
            <View className="flex-row items-center gap-stack">
              <ActivityIndicator color={colors.primary} />
              <Text className="flex-1 text-[15px] text-muted-foreground">Subiendo fotos…</Text>
            </View>
          ) : photos.length < MAX_PHOTOS ? (
            <View className="flex-row flex-wrap gap-stack">
              <Button variant="tinted" className="flex-1" onPress={() => void addPhotos("library")}>
                Elegir fotos
              </Button>
              <Button variant="tinted" className="flex-1" onPress={() => void addPhotos("camera")}>
                Tomar foto
              </Button>
            </View>
          ) : null}
        </Section>

        <Section title="Características">
          <View className="flex-row flex-wrap gap-stack">
            {TYPES.map((value) => (
              <Chip key={value} label={typeLabel(value)} selected={type === value} onPress={() => setType(value)} />
            ))}
          </View>
          <View className="flex-row gap-item">
            <Field label="Ancho (m)" value={width} onChangeText={setWidth} numeric className="flex-1" />
            <Field label="Alto (m)" value={height} onChangeText={setHeight} numeric className="flex-1" />
          </View>
          <Toggle label="Iluminado" value={illuminated} onChange={setIlluminated} />
          {type !== "pantalla_digital" ? (
            <Toggle
              label="Formato digital"
              detail="Permite varias campañas al mismo tiempo."
              value={isDigital}
              onChange={setIsDigital}
            />
          ) : null}
        </Section>

        <Section title="Cerca de aquí" hint="Marca lo que hay alrededor; ayuda a los anunciantes a elegir.">
          <View className="flex-row flex-wrap gap-stack">
            {PLACES.map((place) => (
              <Chip
                key={place}
                label={place}
                selected={places.includes(place)}
                onPress={() => {
                  placesTouched.current = true;
                  setPlaces((current) => (current.includes(place) ? current.filter((item) => item !== place) : [...current, place]));
                }}
              />
            ))}
          </View>
        </Section>

        <Section title="Condiciones">
          <View className="flex-row gap-item">
            <Field label="Campaña mínima (días)" value={minDays} onChangeText={setMinDays} numeric className="flex-1" />
            <Field label="Anticipación (días)" value={advanceDays} onChangeText={setAdvanceDays} numeric className="flex-1" />
          </View>
          <Toggle
            label="Disponible para reservar"
            detail="Si lo apagas, los anunciantes no lo ven."
            value={available}
            onChange={setAvailable}
          />
          {editing ? null : (
            <>
              <Text className="text-[13px] leading-[18px] text-muted-foreground">Tu relación con esta ubicación</Text>
              <SegmentedControl options={RELATIONSHIPS} value={relationship} onChange={setRelationship} />
              {relationship !== "owner" ? (
                <Toggle
                  label="Tengo autorización"
                  detail="Declaro que estoy autorizado para comercializar esta ubicación."
                  value={authorized}
                  onChange={setAuthorized}
                />
              ) : null}
            </>
          )}
        </Section>

        <View className="gap-item">
          {problem ? (
            <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[22px] text-destructive">
              {problem}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={busy || uploading}
            onPress={() => void submit()}
            className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
            style={busy || uploading ? { opacity: 0.6 } : undefined}
          >
            {busy ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <Text weight="semibold" className="text-[17px] text-primary-foreground">
                {editing ? "Guardar cambios" : "Publicar espectacular"}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
}
