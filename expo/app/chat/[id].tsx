import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScreen } from "@/components/KeyboardScreen";
import { HeaderActions } from "@/components/native";
import { Notice } from "@/components/Notice";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { apiReason } from "@/lib/api-reason";
import {
  blockUser,
  listConversations,
  listMessages,
  reportMessage,
  sendMessage,
  type ListMessagesOutput,
} from "@/lib/api.gen";
import { formatMoment } from "@/lib/dates";
import { font } from "@/lib/fonts";
import { formatPrice } from "@/lib/format";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { hairline, radius, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Message = ListMessagesOutput["messages"][number];

function Bubble({
  message,
  open,
  onToggle,
  onReport,
}: {
  message: Message;
  open: boolean;
  onToggle: () => void;
  onReport: () => void;
}) {
  const colors = useThemeColors();
  const body = message.booking ? (
    <View className="gap-inline">
      <Text weight="semibold" className={cn("text-[13px]", message.mine ? "text-primary-foreground" : "text-primary")}>
        Solicitud de reserva
      </Text>
      <Text weight="semibold" className={cn("text-[15px]", message.mine && "text-primary-foreground")}>
        {message.booking.billboardTitle}
      </Text>
      <Text className={cn("text-[15px]", message.mine && "text-primary-foreground")} style={{ fontVariant: ["tabular-nums"] }}>
        {message.booking.startDate} – {message.booking.endDate} · {formatPrice(message.booking.totalPrice)}
      </Text>
    </View>
  ) : (
    <Text className={cn("text-[15px] leading-[22px]", message.mine && "text-primary-foreground")}>{message.text}</Text>
  );

  const box = {
    maxWidth: "82%",
    borderRadius: radius.card,
    paddingHorizontal: space.inset,
    paddingVertical: space.item,
  } as const;

  if (message.mine) {
    return (
      <View className="items-end gap-inline">
        <View className="bg-primary" style={box}>
          {body}
        </View>
        <Text className="text-[13px] text-muted-foreground">{formatMoment(message.createdAt)}</Text>
      </View>
    );
  }

  return (
    <View className="items-start gap-inline">
      <Pressable
        accessibilityHint="Muestra la opción de reportar este mensaje"
        onPress={onToggle}
        className="bg-card active:opacity-80"
        style={{ ...box, borderWidth: hairline, borderColor: colors.border }}
      >
        {body}
      </Pressable>
      <View className="flex-row items-center gap-item">
        <Text className="text-[13px] text-muted-foreground">{formatMoment(message.createdAt)}</Text>
        {open ? (
          <Pressable
            accessibilityRole="button"
            onPress={onReport}
            className="min-h-[44px] min-w-[44px] justify-center active:opacity-60"
          >
            <Text weight="medium" className="text-[13px] text-destructive">
              Reportar mensaje
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const list = useRef<FlatList<Message>>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [other, setOther] = useState<{ userId: string; name: string } | null>(null);
  const [askBlock, setAskBlock] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await listMessages({ id });
      setMessages(result.messages);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);

  // New messages arrive while the chat is open; nothing runs once it is left.
  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => void load(), 6000);
      return () => clearInterval(timer);
    }, [load]),
  );

  useEffect(() => {
    listConversations().then(
      ({ conversations }) => {
        const found = conversations.find((conversation) => conversation.id === id);
        if (found) setOther({ userId: found.otherUserId, name: found.otherName });
      },
      () => undefined,
    );
  }, [id]);

  const count = messages?.length ?? 0;
  useEffect(() => {
    if (count > 0) list.current?.scrollToEnd({ animated: false });
  }, [count]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft("");
    try {
      const sent = await sendMessage({ id, text });
      setMessages((current) => [...(current ?? []), sent]);
    } catch (error) {
      // What was typed is never lost.
      setDraft(text);
      toast.show({ message: apiReason(error) ?? "No pudimos enviar tu mensaje. Inténtalo de nuevo." });
    } finally {
      setSending(false);
    }
  };

  const report = async (message: Message) => {
    setOpenId(null);
    try {
      await reportMessage({ messageId: message.id });
      toast.show({ message: "Mensaje reportado. El equipo de Maddi lo revisará." });
    } catch {
      toast.show({ message: "No pudimos enviar el reporte. Inténtalo de nuevo." });
    }
  };

  const block = async () => {
    if (!other) return;
    try {
      await blockUser({ userId: other.userId });
      toast.show({ message: `Bloqueaste a ${other.name}` });
      router.back();
    } catch {
      setAskBlock(false);
      toast.show({ message: "No pudimos bloquear. Inténtalo de nuevo." });
    }
  };

  const title = other?.name ?? name ?? "Chat";

  return (
    <KeyboardScreen offset={insets.top + 44}>
      <Stack.Screen options={{ title }} />
      {other ? (
        <HeaderActions
          tint={colors.primary}
          actions={[
            {
              icon: "ellipsis.circle",
              label: "Más opciones",
              menu: [
                { label: `Bloquear a ${other.name}`, destructive: true, onPress: () => setAskBlock(true) },
              ],
            },
          ]}
        />
      ) : null}
      <View className="flex-1 bg-background">
        {askBlock && other ? (
          <View
            className="gap-item bg-card px-margin py-item"
            style={{ borderBottomWidth: hairline, borderBottomColor: colors.border }}
          >
            <Text className="text-[15px] leading-[22px]">
              ¿Bloquear a {other.name}? Dejarás de ver esta conversación y no podrás escribirle.
            </Text>
            <View className="flex-row gap-stack">
              <Pressable
                accessibilityRole="button"
                onPress={() => setAskBlock(false)}
                className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-secondary active:opacity-80"
              >
                <Text weight="semibold" className="text-[15px]">
                  Volver
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void block()}
                className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive active:opacity-80"
              >
                <Text weight="semibold" className="text-[15px] text-destructive-foreground">
                  Sí, bloquear
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <FlatList
          ref={list}
          data={messages ?? []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Bubble
              message={item}
              open={openId === item.id}
              onToggle={() => setOpenId((current) => (current === item.id ? null : item.id))}
              onReport={() => void report(item)}
            />
          )}
          ListEmptyComponent={
            failed ? (
              <Notice
                title="No pudimos cargar esta conversación"
                body="Revisa tu conexión e inténtalo de nuevo."
                action={{ label: "Reintentar", onPress: () => void load() }}
              />
            ) : messages ? (
              <Notice title="Escribe el primer mensaje" body="Pregunta por disponibilidad, medidas o ubicación." />
            ) : (
              <View className="gap-item">
                <View className="h-[44px] w-2/3 rounded-card bg-muted" />
                <View className="h-[44px] w-1/2 self-end rounded-card bg-muted" />
              </View>
            )
          }
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ ...readable, gap: space.item, padding: space.margin }}
        />

        <View
          className="flex-row items-end gap-stack bg-background px-margin pt-stack"
          style={{
            paddingBottom: insets.bottom + space.stack,
            borderTopWidth: hairline,
            borderTopColor: colors.border,
          }}
        >
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder="Mensaje"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Mensaje"
            multiline
            maxLength={2000}
            className="max-h-[120px] flex-1"
            style={{ fontFamily: font.regular }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enviar mensaje"
            disabled={!draft.trim() || sending}
            onPress={() => void send()}
            className="h-[44px] w-[44px] items-center justify-center rounded-full bg-primary active:opacity-80"
            style={{ opacity: draft.trim() ? 1 : 0.45 }}
          >
            <SymbolView {...symbolProps("arrow.up")} size={22} tintColor={colors.primaryForeground} />
          </Pressable>
        </View>
      </View>
    </KeyboardScreen>
  );
}
