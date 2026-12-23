import { Link, router, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { ConfirmButtons } from "@/components/ConfirmButtons";
import { Notice } from "@/components/Notice";
import { RolePicker } from "@/components/RolePicker";
import { ScreenTitle } from "@/components/ScreenTitle";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { deleteMyAccount } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { hairline, space, useThemeColors } from "@/lib/theme";

function LinkRow({
  href,
  icon,
  label,
  last,
}: {
  href: Href;
  icon: SFSymbol;
  label: string;
  last?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <Link href={href} asChild>
      <Pressable
        className="min-h-[52px] flex-row items-center gap-item active:opacity-70"
        style={
          last
            ? undefined
            : { borderBottomWidth: hairline, borderBottomColor: colors.border }
        }
      >
        <SymbolView
          {...symbolProps(icon)}
          size={22}
          tintColor={colors.primary}
        />
        <Text className="flex-1 text-[17px]">{label}</Text>
        <SymbolView
          {...symbolProps("chevron.right")}
          size={16}
          tintColor={colors.mutedForeground}
        />
      </Pressable>
    </Link>
  );
}

export default function AccountScreen() {
  const colors = useThemeColors();
  const padding = useTabScreenPadding();
  const toast = useToast();
  const { session, loading, account, needsRole, reload } = useAccount();
  const [deleteFailed, setDeleteFailed] = useState(false);

  const removeAccount = async () => {
    setDeleteFailed(false);
    try {
      await deleteMyAccount();
      await signOut();
      toast.show({ message: "Tu cuenta fue eliminada" });
    } catch {
      setDeleteFailed(true);
    }
  };

  const name =
    account?.companyName || account?.fullName || "Tu cuenta de Maddi";
  const roleLabel =
    account?.role === "owner"
      ? "Propietario"
      : account?.role === "business"
        ? "Anunciante"
        : account?.isAdmin
          ? "Administración"
          : null;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        ...readable,
        gap: space.group,
        paddingHorizontal: space.margin,
        ...padding,
      }}
    >
      <ScreenTitle>Cuenta</ScreenTitle>

      {loading ? (
        <View className="gap-stack">
          <View className="h-[24px] w-1/2 rounded-control bg-muted" />
          <View className="h-[16px] w-2/3 rounded-control bg-muted" />
        </View>
      ) : !session ? (
        <Notice
          title="Entra a tu cuenta de Maddi"
          body="Usa la misma cuenta del sitio para guardar favoritos, solicitar campañas y hablar con propietarios."
          action={{
            label: "Iniciar sesión o crear cuenta",
            onPress: () => router.push("/sign-in"),
          }}
        />
      ) : !account ? (
        <Notice
          title="No pudimos cargar tu cuenta"
          body="Revisa tu conexión e inténtalo de nuevo."
          action={{ label: "Reintentar", onPress: () => void reload() }}
        />
      ) : needsRole ? (
        <RolePicker />
      ) : (
        <View className="gap-inline">
          <Text weight="semibold" className="text-[22px] leading-[28px]">
            {name}
          </Text>
          <Text className="text-[15px] text-muted-foreground">
            {[roleLabel, session.user.email].filter(Boolean).join(" · ")}
          </Text>
        </View>
      )}

      <View>
        {account?.role === "owner" ? (
          <LinkRow
            href="/my-billboards"
            icon="photo.on.rectangle"
            label="Mis espectaculares"
          />
        ) : null}
        {account?.role === "owner" ? (
          <LinkRow href="/verification" icon="doc.text" label="Verificación de identidad" />
        ) : null}
        {account?.role ? <LinkRow href="/stats" icon="chart.bar" label="Estadísticas" /> : null}
        {session ? (
          <LinkRow
            href="/blocked-users"
            icon="person.2"
            label="Personas bloqueadas"
          />
        ) : null}
        <LinkRow href="/privacy" icon="lock" label="Privacidad" last />
      </View>

      {session ? (
        <View className="gap-group">
          <Pressable
            accessibilityRole="button"
            onPress={() => void signOut()}
            className="min-h-[48px] items-center justify-center rounded-control bg-secondary active:opacity-80"
          >
            <Text weight="semibold" className="text-[17px]">
              Cerrar sesión
            </Text>
          </Pressable>

          {account?.isAdmin ? null : (
            <View className="gap-item">
              <Text className="text-[13px] leading-[18px] text-muted-foreground">
                Eliminar tu cuenta borra tu perfil, tus espectaculares,
                reservas, favoritos y conversaciones. No se puede deshacer.
              </Text>
              <ConfirmButtons
                actions={[
                  {
                    label: "Eliminar mi cuenta",
                    question:
                      "¿Eliminar tu cuenta y todos tus datos de Maddi para siempre?",
                    confirmLabel: "Sí, eliminar",
                    tone: "destructive",
                    onConfirm: removeAccount,
                  },
                ]}
              />
              {deleteFailed ? (
                <Text className="text-[15px] text-destructive">
                  No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos
                  minutos.
                </Text>
              ) : null}
            </View>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}
