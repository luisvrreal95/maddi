import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadState } from "@/components/LoadState";
import { Notice } from "@/components/Notice";
import { Text } from "@/components/ui/Text";
import { getMyStats } from "@/lib/api.gen";
import { todayDateOnly } from "@/lib/dates";
import { formatPrice, groupThousands } from "@/lib/format";
import { readable } from "@/lib/layout";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

function Tile({ label, value, note, wide }: { label: string; value: string; note?: string; wide?: boolean }) {
  const colors = useThemeColors();
  return (
    <View
      className="gap-inline bg-card p-inset"
      style={{
        borderRadius: radius.card,
        borderWidth: hairline,
        borderColor: colors.border,
        flexBasis: wide ? "100%" : "45%",
        flexGrow: 1,
      }}
    >
      <Text className="text-[13px] leading-[18px] text-muted-foreground">{label}</Text>
      <Text weight="bold" className="text-[28px] leading-[34px]" style={{ fontVariant: ["tabular-nums"], letterSpacing: -0.5 }}>
        {value}
      </Text>
      {note ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{note}</Text> : null}
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" weight="semibold" className="text-[20px] leading-[26px]">
      {children}
    </Text>
  );
}

export default function StatsScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { data, status, reload, refresh, refreshing } = useLoad(() => getMyStats({ today: todayDateOnly() }));

  if (!data) {
    return (
      <View className="flex-1 bg-background px-margin">
        <LoadState status={status} what="tus estadísticas" retry={() => void reload()} empty={{ title: "", body: "" }} />
      </View>
    );
  }
  const { owner, business } = data;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        ...readable,
        gap: space.group,
        paddingHorizontal: space.margin,
        paddingTop: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    >
      {!owner && !business ? (
        <Notice title="Aún no hay estadísticas" body="Aparecerán cuando elijas cómo usas Maddi en tu cuenta." />
      ) : null}

      {owner ? (
        <View className="gap-item">
          <Heading>Tus espectaculares</Heading>
          <View className="flex-row flex-wrap gap-item">
            <Tile
              wide
              label="Impresiones promedio diarias"
              value={groupThousands(owner.dailyImpressions)}
              note={`${groupThousands(owner.monthlyImpressions)} al mes estimadas (diarias × 30)`}
            />
            <Tile label="Publicados" value={String(owner.billboards)} note={`${owner.availableBillboards} disponibles`} />
            <Tile label="Ocupación" value={`${owner.occupancyPercent}%`} note={`${owner.activeCampaigns} campañas activas`} />
            <Tile label="Solicitudes pendientes" value={String(owner.pendingRequests)} />
            <Tile label="Campañas aprobadas" value={String(owner.approvedCampaigns)} note={formatPrice(owner.approvedValue)} />
          </View>
          {owner.top.length > 0 ? (
            <View className="mt-stack">
              <Text weight="semibold" className="pb-stack text-[17px]">
                Con más tráfico
              </Text>
              {owner.top.map((billboard) => (
                <View
                  key={billboard.id}
                  className="min-h-[52px] flex-row items-center gap-item py-stack"
                  style={{ borderTopWidth: hairline, borderTopColor: colors.border }}
                >
                  <View className="flex-1">
                    <Text weight="medium" className="text-[15px] leading-[20px]" numberOfLines={1}>
                      {billboard.title}
                    </Text>
                    <Text className="text-[13px] leading-[18px] text-muted-foreground">
                      {billboard.campaigns} campañas aprobadas
                    </Text>
                  </View>
                  <Text weight="semibold" className="text-[15px]" style={{ fontVariant: ["tabular-nums"] }}>
                    {groupThousands(billboard.dailyImpressions)} al día
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {business ? (
        <View className="gap-item">
          <Heading>Tus campañas</Heading>
          <View className="flex-row flex-wrap gap-item">
            <Tile
              wide
              label="Impresiones acumuladas"
              value={groupThousands(business.impressions)}
              note={`En ${business.activeDays} días de campaña ya transcurridos`}
            />
            <Tile label="Inversión" value={formatPrice(business.invested)} note={`${business.startedCampaigns} campañas iniciadas`} />
            <Tile
              label="Costo por impresión"
              value={business.costPerImpression === null ? "—" : `$${business.costPerImpression}`}
            />
            <Tile label="Activas hoy" value={String(business.activeCampaigns)} note={`${business.scheduledCampaigns} programadas`} />
            <Tile label="Solicitudes pendientes" value={String(business.pendingRequests)} />
          </View>
          <Text className="text-[13px] leading-[18px] text-muted-foreground">
            Las cifras cuentan solo las campañas que ya iniciaron.
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}
