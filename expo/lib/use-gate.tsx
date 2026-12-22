import { router } from "expo-router";
import type { ReactElement } from "react";
import { View } from "react-native";

import { Notice, RowSkeleton } from "@/components/Notice";
import { RolePicker } from "@/components/RolePicker";
import { useAccount } from "@/lib/account";

/**
 * What a signed-in-only place shows instead of its content: a skeleton while the session is read, the way to sign
 * in for a guest, or the role question for a new account. Null when the person can use the place.
 */
export function useGate(guest: { title: string; body: string }): ReactElement | null {
  const { session, loading, account, needsRole, reload } = useAccount();
  if (loading) {
    return (
      <View>
        <RowSkeleton />
        <RowSkeleton />
        <RowSkeleton />
      </View>
    );
  }
  if (!session) {
    return (
      <Notice
        title={guest.title}
        body={guest.body}
        action={{ label: "Iniciar sesión", onPress: () => router.push("/sign-in") }}
      />
    );
  }
  if (!account) {
    return (
      <Notice
        title="No pudimos cargar tu cuenta"
        body="Revisa tu conexión e inténtalo de nuevo."
        action={{ label: "Reintentar", onPress: () => void reload() }}
      />
    );
  }
  if (account.isAdmin && !account.role) {
    return (
      <Notice
        title="Cuenta de administración"
        body="Administras Maddi desde el sitio web. Esta sección es para anunciantes y propietarios."
      />
    );
  }
  if (needsRole) return <RolePicker />;
  return null;
}
