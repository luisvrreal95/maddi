import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScreen } from "@/components/KeyboardScreen";
import { LoadState } from "@/components/LoadState";
import { DateField } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { apiReason } from "@/lib/api-reason";
import { blockDates, listBlockedDates, unblockDates, type ListBlockedDatesOutput } from "@/lib/api.gen";
import { formatDateOnly, toDateOnly } from "@/lib/dates";
import { font } from "@/lib/fonts";
import { readable } from "@/lib/layout";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Block = ListBlockedDatesOutput["blocks"][number];

const byStart = (a: Block, b: Block) => a.startDate.localeCompare(b.startDate);

export default function BillboardDatesScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data, setData, status, reload, refresh, refreshing } = useLoad(
    async () => (await listBlockedDates({ billboardId: id })).blocks,
  );
  const [start, setStart] = useState(() => new Date());
  const [end, setEnd] = useState(() => new Date());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const add = async (startDate: string, endDate: string, why: string) => {
    const block = await blockDates({ billboardId: id, startDate, endDate, ...(why ? { reason: why } : {}) });
    setData((current) => [...(current ?? []), block].sort(byStart));
  };

  const submit = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await add(toDateOnly(start), toDateOnly(end), reason.trim());
      setReason("");
      toast.show({ message: "Fechas bloqueadas" });
    } catch (error) {
      setProblem(apiReason(error) ?? "No pudimos bloquear las fechas. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  // Removing a block is undone by blocking the same dates again.
  const remove = async (block: Block) => {
    setData((current) => (current ?? []).filter((item) => item.id !== block.id));
    try {
      await unblockDates({ id: block.id });
      toast.show({
        message: "Fechas liberadas",
        action: {
          label: "Deshacer",
          onPress: () => void add(block.startDate, block.endDate, block.reason ?? "").catch(() => void reload()),
        },
      });
    } catch {
      toast.show({ message: "No pudimos liberar las fechas. Inténtalo de nuevo." });
      void reload();
    }
  };

  return (
    <KeyboardScreen offset={insets.top + 44}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View
            className="flex-row items-center gap-item py-stack"
            style={{ borderBottomWidth: hairline, borderBottomColor: colors.border }}
          >
            <View className="flex-1 gap-inline">
              <Text weight="medium" className="text-[15px] leading-[22px]" style={{ fontVariant: ["tabular-nums"] }}>
                {item.startDate === item.endDate
                  ? formatDateOnly(item.startDate)
                  : `${formatDateOnly(item.startDate)} – ${formatDateOnly(item.endDate)}`}
              </Text>
              {item.reason ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{item.reason}</Text> : null}
            </View>
            <Button variant="ghost" accessibilityLabel={`Liberar ${formatDateOnly(item.startDate)}`} onPress={() => void remove(item)}>
              Liberar
            </Button>
          </View>
        )}
        ListHeaderComponent={
          <View className="gap-item pb-inset">
            {title ? (
              <Text weight="semibold" className="text-[22px] leading-[28px]">
                {title}
              </Text>
            ) : null}
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              En las fechas bloqueadas nadie puede solicitar este espectacular.
            </Text>
            <DateField label="Desde" value={start} onChange={(date) => { setStart(date); if (date > end) setEnd(date); }} />
            <DateField label="Hasta" value={end} onChange={setEnd} />
            <Input
              value={reason}
              onChangeText={setReason}
              placeholder="Motivo (opcional)"
              placeholderTextColor={colors.mutedForeground}
              accessibilityLabel="Motivo del bloqueo"
              maxLength={200}
              style={{ fontFamily: font.regular }}
            />
            {problem ? <Text className="text-[15px] leading-[22px] text-destructive">{problem}</Text> : null}
            <Button onPress={() => void submit()} disabled={busy}>
              {busy ? "Bloqueando…" : "Bloquear fechas"}
            </Button>
            <Text accessibilityRole="header" weight="semibold" className="mt-inset text-[17px]">
              Fechas bloqueadas
            </Text>
          </View>
        }
        ListEmptyComponent={
          <LoadState
            status={status}
            what="las fechas bloqueadas"
            retry={() => void reload()}
            empty={{ title: "Sin fechas bloqueadas", body: "Este espectacular se puede solicitar cualquier día." }}
          />
        }
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          ...readable,
          paddingHorizontal: space.margin,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
      />
    </KeyboardScreen>
  );
}
