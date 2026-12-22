import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadState } from "@/components/LoadState";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { blockUser, listBlockedUsers, unblockUser, type ListBlockedUsersOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type BlockedUser = ListBlockedUsersOutput["users"][number];

export default function BlockedUsersScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data, setData, status, reload } = useLoad(async () => (await listBlockedUsers()).users);
  const users = data ?? [];

  const unblock = async (user: BlockedUser) => {
    setData((current) => (current ?? []).filter((item) => item.userId !== user.userId));
    try {
      await unblockUser({ userId: user.userId });
      toast.show({
        message: `Desbloqueaste a ${user.name}`,
        action: {
          label: "Deshacer",
          onPress: () => {
            void blockUser({ userId: user.userId }).then(reload, reload);
          },
        },
      });
    } catch {
      toast.show({ message: "No pudimos desbloquear. Inténtalo de nuevo." });
      void reload();
    }
  };

  return (
    <FlatList
      data={users}
      keyExtractor={(item) => item.userId}
      renderItem={({ item, index }) => (
        <View
          className="min-h-[56px] flex-row items-center gap-item"
          style={index === users.length - 1 ? undefined : { borderBottomWidth: hairline, borderBottomColor: colors.border }}
        >
          <Text className="flex-1 text-[17px]">{item.name}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Desbloquear a ${item.name}`}
            onPress={() => void unblock(item)}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control bg-secondary px-item active:opacity-80"
          >
            <Text weight="semibold" className="text-[15px]">
              Desbloquear
            </Text>
          </Pressable>
        </View>
      )}
      ListEmptyComponent={
        <LoadState
          status={status}
          what="la lista"
          retry={() => void reload()}
          empty={{
            title: "No has bloqueado a nadie",
            body: "Puedes bloquear a una persona desde su conversación; dejarás de ver sus mensajes.",
          }}
        />
      }
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        ...readable,
        paddingHorizontal: space.margin,
        paddingTop: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    />
  );
}
