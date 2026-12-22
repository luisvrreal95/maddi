import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { ZoomLink } from "@/components/ui/ZoomLink";
import type { Billboard } from "@/lib/billboards-store";
import { formatPrice, groupThousands, typeLabel } from "@/lib/format";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, useThemeColors } from "@/lib/theme";

import { Viewfinder } from "./Viewfinder";

/** `linked` is false for a billboard that has no public page, such as an owner's paused one. */
export function BillboardCard({ billboard, linked = true }: { billboard: Billboard; linked?: boolean }) {
  const body = <CardBody billboard={billboard} />;
  if (!linked) return <View>{body}</View>;
  return (
    <ZoomLink
      href={{ pathname: "/billboard/[id]", params: { id: billboard.id } }}
      accessibilityLabel={`${billboard.title}, ${formatPrice(billboard.pricePerMonth)} al mes`}
    >
      {body}
    </ZoomLink>
  );
}

function CardBody({ billboard }: { billboard: Billboard }) {
  const colors = useThemeColors();
  const photo = billboard.photos[0];
  return (
    <>
      <View
        className="bg-muted"
        style={{
          aspectRatio: 4 / 3,
          borderRadius: radius.card,
          borderWidth: hairline,
          borderColor: colors.border,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {photo ? (
          <Image
            source={{ uri: photo }}
            style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
            contentFit="cover"
            transition={200}
            accessible={false}
          />
        ) : (
          <SymbolView {...symbolProps("photo")} size={32} tintColor={colors.mutedForeground} />
        )}
        <Viewfinder />
        <View
          className="absolute right-item top-item rounded-full bg-background px-item py-inline"
          style={{ borderWidth: hairline, borderColor: colors.border }}
        >
          <Text weight="semibold" className="text-[13px] text-primary">
            {typeLabel(billboard.type)}
          </Text>
        </View>
      </View>

      <View className="mt-item gap-inline">
        <Text weight="semibold" className="text-[17px] leading-[22px]">
          {billboard.title}
        </Text>
        <Text className="text-[13px] leading-[18px] text-muted-foreground" numberOfLines={2}>
          {billboard.address}
        </Text>
      </View>

      <View className="mt-stack flex-row flex-wrap items-center justify-between gap-stack">
        <View className="flex-row items-baseline gap-inline">
          <Text weight="bold" className="text-[22px] leading-[28px]" style={{ fontVariant: ["tabular-nums"] }}>
            {formatPrice(billboard.pricePerMonth)}
          </Text>
          <Text className="text-[13px] text-muted-foreground">/mes</Text>
        </View>
        {billboard.dailyImpressions ? (
          <View className="rounded-control bg-primary px-item py-inline">
            <Text weight="semibold" className="text-[13px] leading-[20px] text-primary-foreground">
              +{groupThousands(billboard.dailyImpressions)} al día
            </Text>
          </View>
        ) : null}
      </View>
    </>
  );
}
