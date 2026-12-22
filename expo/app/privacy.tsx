import { useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getLinks } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";

const sections = [
  {
    title: "Qué guarda Maddi",
    body: "Tu nombre, correo y, si lo indicas, tu empresa; los espectaculares que guardas como favoritos; las reservas que solicitas o recibes y los mensajes que intercambias con otras personas en Maddi.",
  },
  {
    title: "Para qué se usa",
    body: "Para mostrarte tu cuenta en el sitio y en la app, poner en contacto a anunciantes y propietarios, y avisarte por correo de tus solicitudes de reserva.",
  },
  {
    title: "Quién lo ve",
    body: "El propietario o anunciante con quien tienes una reserva o una conversación ve tu nombre o el de tu empresa. El equipo de Maddi revisa los mensajes que alguien reporta.",
  },
  {
    title: "Tus opciones",
    body: "Puedes bloquear a una persona, reportar un mensaje y eliminar tu cuenta con todos tus datos desde Cuenta.",
  },
];

export default function PrivacyScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);

  const openFull = async () => {
    setFailed(false);
    try {
      const { privacyUrl } = await getLinks();
      await Linking.openURL(privacyUrl);
    } catch {
      setFailed(true);
    }
  };

  return (
    <ScrollView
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
      {sections.map((section) => (
        <View key={section.title} className="gap-stack">
          <Text weight="semibold" className="text-[17px]">
            {section.title}
          </Text>
          <Text className="text-[15px] leading-[22px] text-muted-foreground">{section.body}</Text>
        </View>
      ))}
      <View className="gap-item">
        <Button variant="tinted" onPress={() => void openFull()}>
          Leer el aviso de privacidad completo
        </Button>
        {failed ? (
          <Text className="text-[15px] text-destructive">No pudimos abrir el aviso. Inténtalo de nuevo.</Text>
        ) : null}
      </View>
    </ScrollView>
  );
}
