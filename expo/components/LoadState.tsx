import type { ReactElement } from "react";
import { View } from "react-native";

import { Notice, RowSkeleton } from "@/components/Notice";
import type { LoadStatus } from "@/lib/use-load";

/** What a list shows while it has no rows: the shape of what is coming, what failed, or what will appear here. */
export function LoadState({
  status,
  what,
  retry,
  empty,
}: {
  status: LoadStatus;
  /** What is being read, such as "tus reservas". */
  what: string;
  retry: () => void;
  empty: { title: string; body: string; action?: { label: string; onPress: () => void } };
}): ReactElement {
  if (status === "error") {
    return (
      <Notice
        title={`No pudimos cargar ${what}`}
        body="Revisa tu conexión e inténtalo de nuevo."
        action={{ label: "Reintentar", onPress: retry }}
      />
    );
  }
  if (status === "unavailable") {
    return <Notice title="Sin conexión con Maddi en esta vista" body="Ábrela desde el proyecto principal." />;
  }
  if (status === "ready") return <Notice {...empty} />;
  return (
    <View>
      <RowSkeleton />
      <RowSkeleton />
      <RowSkeleton />
    </View>
  );
}
