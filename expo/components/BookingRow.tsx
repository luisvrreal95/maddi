import { Image } from "expo-image";
import { router } from "expo-router";
import { View } from "react-native";

import { ConfirmButtons, type ConfirmAction } from "@/components/ConfirmButtons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import type { ListBookingsOutput } from "@/lib/api.gen";
import { formatDateOnly } from "@/lib/dates";
import { formatPrice } from "@/lib/format";
import { hairline, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type Booking = ListBookingsOutput["bookings"][number];

const statuses: Record<string, { label: string; box: string; text: string }> = {
  pending: { label: "Pendiente", box: "bg-secondary", text: "text-foreground" },
  approved: { label: "Aprobada", box: "bg-primary", text: "text-primary-foreground" },
  rejected: { label: "Rechazada", box: "bg-secondary", text: "text-muted-foreground" },
  cancelled: { label: "Cancelada", box: "bg-secondary", text: "text-muted-foreground" },
};
const otherStatus = { label: "En proceso", box: "bg-secondary", text: "text-foreground" };

export function BookingRow({
  booking,
  onDecide,
}: {
  booking: Booking;
  onDecide: (booking: Booking, action: "cancel" | "approve" | "reject") => Promise<void>;
}) {
  const colors = useThemeColors();
  const status = statuses[booking.status] ?? otherStatus;
  const pending = booking.status === "pending";
  const actions: ConfirmAction[] = !pending
    ? []
    : booking.requestedByMe
      ? [
          {
            label: "Cancelar solicitud",
            question: "¿Cancelar esta solicitud? El propietario recibirá un aviso.",
            confirmLabel: "Sí, cancelar",
            tone: "quiet",
            onConfirm: () => onDecide(booking, "cancel"),
          },
        ]
      : [
          {
            label: "Rechazar",
            question: "¿Rechazar esta solicitud? El anunciante recibirá un aviso.",
            confirmLabel: "Sí, rechazar",
            tone: "quiet",
            onConfirm: () => onDecide(booking, "reject"),
          },
          {
            label: "Aprobar",
            question: "¿Aprobar esta campaña? Sus fechas quedarán reservadas.",
            confirmLabel: "Sí, aprobar",
            onConfirm: () => onDecide(booking, "approve"),
          },
        ];

  return (
    <View
      className="gap-item rounded-card bg-card p-inset"
      style={{ borderWidth: hairline, borderColor: colors.border }}
    >
      <View className="flex-row items-center gap-item">
        <View className="h-[56px] w-[56px] overflow-hidden rounded-control bg-muted">
          {booking.billboardPhoto ? (
            <Image
              source={{ uri: booking.billboardPhoto }}
              style={{ width: 56, height: 56 }}
              contentFit="cover"
              accessible={false}
            />
          ) : null}
        </View>
        <View className="flex-1 gap-inline">
          <Text weight="semibold" className="text-[17px] leading-[22px]">
            {booking.billboardTitle}
          </Text>
          <Text className="text-[13px] leading-[18px] text-muted-foreground">
            {booking.requestedByMe ? "Propietario" : "Anunciante"}: {booking.counterpartName ?? "sin nombre"}
          </Text>
        </View>
        <View className={cn("rounded-full px-item py-inline", status.box)}>
          <Text weight="semibold" className={cn("text-[13px]", status.text)}>
            {status.label}
          </Text>
        </View>
      </View>

      <View className="flex-row flex-wrap items-baseline justify-between gap-stack">
        <Text className="text-[15px]" style={{ fontVariant: ["tabular-nums"] }}>
          {formatDateOnly(booking.startDate)} – {formatDateOnly(booking.endDate)} · {booking.days} días
        </Text>
        <Text weight="bold" className="text-[17px]" style={{ fontVariant: ["tabular-nums"] }}>
          {formatPrice(booking.totalPrice)}
        </Text>
      </View>

      {!booking.requestedByMe && booking.message ? (
        <Text className="text-[15px] leading-[22px] text-muted-foreground">“{booking.message}”</Text>
      ) : null}

      {booking.status === "pending" || booking.status === "approved" ? (
        <Button
          variant="tinted"
          accessibilityLabel={`Diseño del anuncio de ${booking.billboardTitle}`}
          onPress={() => router.push({ pathname: "/booking-design", params: { id: booking.id, title: booking.billboardTitle } })}
        >
          Diseño del anuncio
        </Button>
      ) : null}

      {actions.length > 0 ? <ConfirmButtons actions={actions} /> : null}
    </View>
  );
}
