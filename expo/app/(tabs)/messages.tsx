import { Image } from "expo-image";
import { Link } from "expo-router";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { LoadState } from "@/components/LoadState";
import { ScreenTitle } from "@/components/ScreenTitle";
import { Text } from "@/components/ui/Text";
import { listConversations, type ListConversationsOutput } from "@/lib/api.gen";
import { formatMoment } from "@/lib/dates";
import { readable } from "@/lib/layout";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { useGate } from "@/lib/use-gate";
import { useLoad } from "@/lib/use-load";

type Conversation = ListConversationsOutput["conversations"][number];

function ConversationRow({ conversation, last }: { conversation: Conversation; last: boolean }) {
  const colors = useThemeColors();
  return (
    <Link href={{ pathname: "/chat/[id]", params: { id: conversation.id, name: conversation.otherName } }} asChild>
      <Pressable
        accessibilityLabel={`${conversation.otherName}, ${conversation.billboardTitle}${
          conversation.unread ? `, ${conversation.unread} sin leer` : ""
        }`}
        className="min-h-[72px] flex-row items-center gap-item py-item active:opacity-70"
        style={last ? undefined : { borderBottomWidth: hairline, borderBottomColor: colors.border }}
      >
        <View className="h-[52px] w-[52px] overflow-hidden rounded-control bg-muted">
          {conversation.billboardPhoto ? (
            <Image
              source={{ uri: conversation.billboardPhoto }}
              style={{ width: 52, height: 52 }}
              contentFit="cover"
              accessible={false}
            />
          ) : null}
        </View>
        <View className="flex-1 gap-inline">
          <View className="flex-row items-baseline gap-stack">
            <Text weight="semibold" className="flex-1 text-[17px]" numberOfLines={1}>
              {conversation.otherName}
            </Text>
            <Text className="text-[13px] text-muted-foreground">{formatMoment(conversation.lastMessageAt)}</Text>
          </View>
          <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
            {conversation.billboardTitle}
          </Text>
          <View className="flex-row items-center gap-stack">
            <Text
              weight={conversation.unread ? "medium" : "regular"}
              className={conversation.unread ? "flex-1 text-[15px]" : "flex-1 text-[15px] text-muted-foreground"}
              numberOfLines={1}
            >
              {conversation.lastMessage ?? "Sin mensajes todavía"}
            </Text>
            {conversation.unread ? (
              <View className="min-w-[22px] items-center rounded-full bg-primary px-stack">
                <Text weight="semibold" className="text-[13px] leading-[22px] text-primary-foreground">
                  {conversation.unread}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

export default function MessagesScreen() {
  const colors = useThemeColors();
  const padding = useTabScreenPadding();
  const gate = useGate({
    title: "Habla con propietarios y anunciantes",
    body: "Inicia sesión para ver tus conversaciones.",
  });
  const { data, status, reload, refresh, refreshing } = useLoad(
    async () => (await listConversations()).conversations,
    !gate,
  );
  const conversations = gate ? [] : (data ?? []);

  return (
    <FlatList
      data={conversations}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <ConversationRow conversation={item} last={index === conversations.length - 1} />
      )}
      ListHeaderComponent={
        <View style={{ paddingBottom: space.item }}>
          <ScreenTitle>Mensajes</ScreenTitle>
        </View>
      }
      ListEmptyComponent={
        gate ?? (
          <LoadState
            status={status}
            what="tus mensajes"
            retry={() => void reload()}
            empty={{
              title: "Aún no tienes conversaciones",
              body: "Empiezan al escribirle a un propietario desde un espectacular o al solicitar una reserva.",
            }}
          />
        )
      }
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, ...padding }}
    />
  );
}
