import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScreen } from "@/components/KeyboardScreen";
import { DateField } from "@/components/native";
import { Notice } from "@/components/Notice";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { apiReason } from "@/lib/api-reason";
import { createBooking, getBillboard, type CreateBookingOutput } from "@/lib/api.gen";
import { recallBillboard, rememberBillboards, type Billboard } from "@/lib/billboards-store";
import { bookingTotal, DEFAULT_MIN_ADVANCE_DAYS, MIN_BOOKING_MESSAGE_LENGTH } from "@/lib/booking";
import { daysBetween, daysFromToday, formatDateOnly, toDateOnly, todayDateOnly } from "@/lib/dates";
import { font } from "@/lib/fonts";
import { formatPrice } from "@/lib/format";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { useEntrance } from "@/lib/motion";
import Animated from "react-native-reanimated";

function Sent({ booking }: { booking: CreateBookingOutput }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const enter = useEntrance("booking-sent");
  return (
    <View
      className="flex-1 items-center justify-center bg-background px-margin"
      style={{ paddingBottom: insets.bottom + space.group }}
    >
      <Animated.View entering={enter(0)} className="items-center gap-item" style={readable}>
        <View className="h-[72px] w-[72px] items-center justify-center rounded-full bg-primary">
          <SymbolView {...symbolProps("checkmark")} size={36} tintColor={colors.primaryForeground} />
        </View>
        <Text weight="bold" className="text-center text-[28px] leading-[34px]">
          Solicitud enviada
        </Text>
        <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
          {booking.billboardTitle} · {formatDateOnly(booking.startDate)} – {formatDateOnly(booking.endDate)} ·{" "}
          {formatPrice(booking.totalPrice)}
        </Text>
        <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
          El propietario la revisará y te avisaremos cuando responda.
        </Text>
      </Animated.View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.dismissTo("/bookings")}
        className="mt-group min-h-[52px] items-center justify-center self-stretch rounded-control bg-primary active:opacity-80"
      >
        <Text weight="semibold" className="text-[17px] text-primary-foreground">
          Ver mis reservas
        </Text>
      </Pressable>
    </View>
  );
}

export default function ReserveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [billboard, setBillboard] = useState<Billboard | undefined>(() => recallBillboard(id));
  const [loadFailed, setLoadFailed] = useState(false);
  // The dates start empty: the person chooses their own campaign.
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<CreateBookingOutput | null>(null);

  useEffect(() => {
    if (billboard) return;
    getBillboard({ id }).then(
      (fresh) => {
        rememberBillboards([fresh]);
        setBillboard(fresh);
      },
      () => setLoadFailed(true),
    );
  }, [billboard, id]);

  if (sent) return <Sent booking={sent} />;

  if (!billboard) {
    return (
      <View className="flex-1 bg-background px-margin">
        {loadFailed ? (
          <Notice title="No pudimos cargar este espectacular" body="Vuelve e inténtalo de nuevo." />
        ) : (
          <View className="gap-item pt-margin">
            <View className="h-[24px] w-2/3 rounded-control bg-muted" />
            <View className="h-[48px] rounded-control bg-muted" />
            <View className="h-[48px] rounded-control bg-muted" />
          </View>
        )}
      </View>
    );
  }

  const advance = billboard.minAdvanceBookingDays ?? DEFAULT_MIN_ADVANCE_DAYS;
  const minimum = billboard.minCampaignDays ?? 0;
  const days = start && end ? daysBetween(start, end) : 0;
  const total = days > 0 ? bookingTotal(days, billboard.pricePerMonth) : 0;
  const missing = Math.max(0, MIN_BOOKING_MESSAGE_LENGTH - message.trim().length);
  const ready = Boolean(start && end) && days > 0 && missing === 0;

  const chooseStart = () => {
    const first = daysFromToday(advance);
    setStart(first);
    if (!end) setEnd(new Date(first.getFullYear(), first.getMonth(), first.getDate() + Math.max(minimum, 30)));
  };

  const submit = async () => {
    if (!start || !end) return;
    setBusy(true);
    setProblem(null);
    try {
      setSent(
        await createBooking({
          billboardId: billboard.id,
          startDate: toDateOnly(start),
          endDate: toDateOnly(end),
          message: message.trim(),
          today: todayDateOnly(),
        }),
      );
    } catch (error) {
      setProblem(apiReason(error) ?? "No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardScreen offset={insets.top + 44}>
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
        <View className="gap-inline">
          <Text weight="semibold" className="text-[22px] leading-[28px]">
            {billboard.title}
          </Text>
          <Text className="text-[15px] text-muted-foreground">
            {formatPrice(billboard.pricePerMonth)} al mes
            {minimum > 0 ? ` · mínimo ${minimum} días` : ""} · inicia en {advance} días o más
          </Text>
        </View>

        <View className="gap-stack">
          {start && end ? (
            <>
              <DateField label="Inicio" value={start} onChange={setStart} />
              <DateField label="Fin" value={end} onChange={setEnd} />
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={chooseStart}
              className="min-h-[52px] flex-row items-center justify-center gap-stack rounded-control bg-secondary active:opacity-80"
            >
              <SymbolView {...symbolProps("calendar")} size={20} tintColor={colors.primary} />
              <Text weight="semibold" className="text-[17px]">
                Elegir fechas de la campaña
              </Text>
            </Pressable>
          )}
        </View>

        {start && end ? (
          <View
            className="flex-row flex-wrap items-baseline justify-between gap-stack py-item"
            style={{ borderTopWidth: hairline, borderBottomWidth: hairline, borderColor: colors.border }}
          >
            <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {days > 0 ? `${days} días de campaña` : "El fin debe ser posterior al inicio"}
            </Text>
            <Text weight="bold" className="text-[28px] leading-[34px]" style={{ fontVariant: ["tabular-nums"] }}>
              {formatPrice(total)}
            </Text>
          </View>
        ) : null}

        <View className="gap-stack">
          <Text weight="semibold" className="text-[17px]">
            Mensaje para el propietario
          </Text>
          <Input
            value={message}
            onChangeText={setMessage}
            placeholder="Cuéntale qué quieres anunciar"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Mensaje para el propietario"
            multiline
            maxLength={2000}
            textAlignVertical="top"
            className="min-h-[120px]"
            style={{ fontFamily: font.regular }}
          />
          <Text className="text-[13px] text-muted-foreground">
            {missing > 0 ? `Faltan ${missing} caracteres (mínimo ${MIN_BOOKING_MESSAGE_LENGTH}).` : "Listo para enviar."}
          </Text>
        </View>

        {problem ? (
          <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[22px] text-destructive">
            {problem}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready || busy }}
          disabled={!ready || busy}
          onPress={() => void submit()}
          className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
          style={{ opacity: ready ? 1 : 0.45 }}
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text weight="semibold" className="text-[17px] text-primary-foreground">
              Enviar solicitud
            </Text>
          )}
        </Pressable>
        <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">
          No se cobra nada ahora. El propietario aprueba o rechaza tu solicitud.
        </Text>
      </ScrollView>
    </KeyboardScreen>
  );
}
