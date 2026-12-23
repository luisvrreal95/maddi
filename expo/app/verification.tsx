import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScreen } from "@/components/KeyboardScreen";
import { LoadState } from "@/components/LoadState";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { apiReason } from "@/lib/api-reason";
import { getVerification, submitVerification, uploadVerificationDocument } from "@/lib/api.gen";
import { font } from "@/lib/fonts";
import { readable } from "@/lib/layout";
import { pickPictures } from "@/lib/pick-pictures";
import { symbolProps } from "@/lib/symbols";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Kind = "ine-front" | "ine-back" | "address";

const DOCUMENTS: { kind: Kind; label: string; detail: string }[] = [
  { kind: "ine-front", label: "INE, frente", detail: "Obligatorio" },
  { kind: "ine-back", label: "INE, reverso", detail: "Obligatorio" },
  { kind: "address", label: "Comprobante de domicilio", detail: "Opcional" },
];

export default function VerificationScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { data, setData, status, reload } = useLoad(getVerification);
  const [paths, setPaths] = useState<Partial<Record<Kind, string>>>({});
  const [uploading, setUploading] = useState<Kind | null>(null);
  const [rfc, setRfc] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const attach = async (kind: Kind, source: "library" | "camera") => {
    setProblem(null);
    const picked = await pickPictures(source);
    if ("problem" in picked) return setProblem(picked.problem);
    const picture = picked.pictures[0];
    if (!picture) return;
    setUploading(kind);
    try {
      const { path } = await uploadVerificationDocument({ kind, ...picture });
      setPaths((current) => ({ ...current, [kind]: path }));
    } catch (error) {
      setProblem(apiReason(error) ?? "No pudimos subir el documento. Inténtalo de nuevo.");
    } finally {
      setUploading(null);
    }
  };

  const submit = async () => {
    const front = paths["ine-front"];
    const back = paths["ine-back"];
    if (!front || !back) return setProblem("Sube el frente y el reverso de tu INE.");
    setBusy(true);
    setProblem(null);
    try {
      const address = paths.address;
      const code = rfc.trim();
      setData(
        await submitVerification({
          ineFrontPath: front,
          ineBackPath: back,
          ...(address ? { addressProofPath: address } : {}),
          ...(code ? { rfc: code } : {}),
        }),
      );
    } catch (error) {
      setProblem(apiReason(error) ?? "No pudimos enviar tu solicitud. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <View className="flex-1 bg-background px-margin">
        <LoadState status={status} what="tu verificación" retry={() => void reload()} empty={{ title: "", body: "" }} />
      </View>
    );
  }

  if (data.status === "approved" || data.status === "pending") {
    const approved = data.status === "approved";
    return (
      <View className="flex-1 justify-center bg-background px-margin" style={{ paddingBottom: insets.bottom }}>
        <View className="items-center">
          <View className={approved ? "h-[72px] w-[72px] items-center justify-center rounded-full bg-primary" : "h-[72px] w-[72px] items-center justify-center rounded-full bg-secondary"}>
            <SymbolView
              {...symbolProps(approved ? "checkmark" : "doc.text")}
              size={34}
              tintColor={approved ? colors.primaryForeground : colors.foreground}
            />
          </View>
        </View>
        <Notice
          title={approved ? "Tu identidad está verificada" : "Estamos revisando tus documentos"}
          body={
            approved
              ? "Los anunciantes ven tu cuenta como propietario verificado."
              : "Te avisaremos por correo cuando termine la revisión."
          }
        />
      </View>
    );
  }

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
        <View className="gap-stack">
          <Text weight="semibold" className="text-[22px] leading-[28px]">
            Verifica tu identidad
          </Text>
          <Text className="text-[15px] leading-[22px] text-muted-foreground">
            Sube fotos claras de tu identificación oficial. Solo el equipo de Maddi las ve.
          </Text>
          {data.status === "rejected" ? (
            <Text className="text-[15px] leading-[22px] text-destructive">
              Tu solicitud anterior no fue aprobada{data.notes ? `: ${data.notes}` : "."} Puedes enviarla de nuevo.
            </Text>
          ) : null}
        </View>

        <View>
          {DOCUMENTS.map((document) => {
            const done = Boolean(paths[document.kind]);
            return (
              <View
                key={document.kind}
                className="gap-stack py-item"
                style={{ borderBottomWidth: hairline, borderBottomColor: colors.border }}
              >
                <View className="flex-row items-center gap-item">
                  <View className="flex-1">
                    <Text weight="medium" className="text-[17px] leading-[22px]">
                      {document.label}
                    </Text>
                    <Text className="text-[13px] leading-[18px] text-muted-foreground">
                      {done ? "Listo" : document.detail}
                    </Text>
                  </View>
                  {uploading === document.kind ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : done ? (
                    <SymbolView {...symbolProps("checkmark.circle")} size={24} tintColor={colors.primary} />
                  ) : null}
                </View>
                <View className="flex-row gap-stack">
                  <Button
                    variant="tinted"
                    className="flex-1"
                    disabled={uploading !== null}
                    accessibilityLabel={`Elegir foto de ${document.label}`}
                    onPress={() => void attach(document.kind, "library")}
                  >
                    {done ? "Cambiar foto" : "Elegir foto"}
                  </Button>
                  <Button
                    variant="tinted"
                    className="flex-1"
                    disabled={uploading !== null}
                    accessibilityLabel={`Tomar foto de ${document.label}`}
                    onPress={() => void attach(document.kind, "camera")}
                  >
                    Tomar foto
                  </Button>
                </View>
              </View>
            );
          })}
        </View>

        <View className="gap-inline">
          <Text className="text-[13px] leading-[18px] text-muted-foreground">RFC (opcional)</Text>
          <Input
            value={rfc}
            onChangeText={setRfc}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={13}
            accessibilityLabel="RFC"
            placeholderTextColor={colors.mutedForeground}
            style={{ fontFamily: font.regular }}
          />
        </View>

        <View className="gap-item">
          {problem ? <Text className="text-[15px] leading-[22px] text-destructive">{problem}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={busy || uploading !== null}
            onPress={() => void submit()}
            className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
            style={busy || uploading !== null ? { opacity: 0.6 } : undefined}
          >
            {busy ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <Text weight="semibold" className="text-[17px] text-primary-foreground">
                Enviar a revisión
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
}
