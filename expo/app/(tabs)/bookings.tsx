import { router } from "expo-router";
import { FlatList, RefreshControl, View } from "react-native";

import { BookingRow, type Booking } from "@/components/BookingRow";
import { LoadState } from "@/components/LoadState";
import { ScreenTitle } from "@/components/ScreenTitle";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { apiReason } from "@/lib/api-reason";
import { decideBooking, listBookings } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { space, useThemeColors } from "@/lib/theme";
import { useGate } from "@/lib/use-gate";
import { useLoad } from "@/lib/use-load";

const done = { cancel: "Solicitud cancelada", approve: "Campaña aprobada", reject: "Solicitud rechazada" };

export default function BookingsScreen() {
  const colors = useThemeColors();
  const padding = useTabScreenPadding();
  const toast = useToast();
  const { account } = useAccount();
  const gate = useGate({
    title: "Aquí verás tus reservas",
    body: "Inicia sesión para solicitar campañas o responder las solicitudes de tus espectaculares.",
  });
  const { data, setData, status, reload, refresh, refreshing } = useLoad(
    async () => (await listBookings()).bookings,
    !gate,
  );
  const owner = account?.role === "owner";

  const decide = async (booking: Booking, action: "cancel" | "approve" | "reject") => {
    try {
      const updated = await decideBooking({ id: booking.id, action });
      setData((current) => (current ?? []).map((item) => (item.id === updated.id ? updated : item)));
      toast.show({ message: done[action] });
    } catch (error) {
      // The backend's reasons are already written for the person (dates taken, already answered).
      toast.show({ message: apiReason(error) ?? "No pudimos guardar el cambio. Inténtalo de nuevo." });
      void reload();
    }
  };

  return (
    <FlatList
      data={gate ? [] : (data ?? [])}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <BookingRow booking={item} onDecide={decide} />}
      ListHeaderComponent={
        <View>
          <ScreenTitle>Reservas</ScreenTitle>
        </View>
      }
      ListEmptyComponent={
        gate ?? (
          <LoadState
            status={status}
            what="tus reservas"
            retry={() => void reload()}
            empty={
              owner
                ? {
                    title: "Aún no recibes solicitudes",
                    body: "Cuando un anunciante solicite uno de tus espectaculares, podrás aprobarlo o rechazarlo aquí.",
                  }
                : {
                    title: "Aún no solicitas campañas",
                    body: "Elige un espectacular y envía tu solicitud al propietario.",
                    action: { label: "Explorar espectaculares", onPress: () => router.navigate("/") },
                  }
            }
          />
        )
      }
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ ...readable, gap: space.item, paddingHorizontal: space.margin, ...padding }}
    />
  );
}
