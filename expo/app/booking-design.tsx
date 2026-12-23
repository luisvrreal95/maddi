import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadState } from "@/components/LoadState";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { apiReason } from "@/lib/api-reason";
import { addBookingDesign, getBookingDesigns } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { pickPictures } from "@/lib/pick-pictures";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function BookingDesignScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { data, status, reload, refresh, refreshing } = useLoad(() => getBookingDesigns({ id }));
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const add = async () => {
    setProblem(null);
    const picked = await pickPictures("library");
    if ("problem" in picked) return setProblem(picked.problem);
    const picture = picked.pictures[0];
    if (!picture) return;
    setUploading(true);
    try {
      await addBookingDesign({ id, ...picture });
      await reload();
    } catch (error) {
      setProblem(apiReason(error) ?? "No pudimos subir el diseño. Inténtalo de nuevo.");
    } finally {
      setUploading(false);
    }
  };

  if (!data) {
    return (
      <View className="flex-1 bg-background px-margin">
        <LoadState status={status} what="el diseño" retry={() => void reload()} empty={{ title: "", body: "" }} />
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        ...readable,
        gap: space.inset,
        paddingHorizontal: space.margin,
        paddingTop: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    >
      {title ? (
        <Text weight="semibold" className="text-[22px] leading-[28px]">
          {title}
        </Text>
      ) : null}
      {data.designs.length === 0 ? (
        <Notice
          title="Aún no hay diseño"
          body={
            data.canAdd
              ? "Sube el arte de tu anuncio para que el propietario lo revise con tu solicitud."
              : "El anunciante no ha enviado el arte de esta campaña."
          }
        />
      ) : (
        data.designs.map((design, index) => (
          <View
            key={design}
            className="bg-muted"
            style={{ aspectRatio: 4 / 3, borderRadius: radius.card, overflow: "hidden", borderWidth: hairline, borderColor: colors.border }}
          >
            <Image
              source={{ uri: design }}
              style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
              contentFit="contain"
              transition={200}
              accessibilityLabel={`Diseño ${index + 1} de ${data.designs.length}`}
            />
          </View>
        ))
      )}
      {problem ? <Text className="text-[15px] leading-[22px] text-destructive">{problem}</Text> : null}
      {uploading ? (
        <View className="flex-row items-center gap-stack">
          <ActivityIndicator color={colors.primary} />
          <Text className="flex-1 text-[15px] text-muted-foreground">Subiendo diseño…</Text>
        </View>
      ) : data.canAdd ? (
        <Button onPress={() => void add()}>{data.designs.length > 0 ? "Agregar otro diseño" : "Subir diseño"}</Button>
      ) : null}
    </ScrollView>
  );
}
