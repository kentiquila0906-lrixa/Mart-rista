import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Socket } from 'socket.io-client';
import { SafetyWarningBanner } from '../components/SafetyWarningBanner';
import { api } from '../services/api';
import { createChatSocket } from '../services/socket';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { ChatMessage, ChatRoom, SafetyWarningEvent } from '../types';

interface Props {
  room: ChatRoom;
  listingTitle: string;
  authToken: string;
  currentUserId: string;
  onBack: () => void;
}

export const ChatScreen: React.FC<Props> = ({
  room,
  listingTitle,
  authToken,
  currentUserId,
  onBack,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [warningText, setWarningText] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let mounted = true;
    api
      .getRoomMessages(room.room_id, authToken, 20, 0)
      .then((res) => {
        if (!mounted) return;
        setMessages(res.messages);
        if (res.messages.some((m) => m.safety_flagged)) {
          setWarningText(
            'Safety Advisory: A message in this thread was flagged for off-platform contact details. Keep negotiations inside Mart-rista and meet on campus.'
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const socket = createChatSocket(authToken);
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join_room', { room_id: room.room_id });
    });

    socket.on('new_message', (msg: ChatMessage) => {
      if (msg.room_id === room.room_id) {
        setMessages((prev) => [...prev, msg]);
      }
    });

    socket.on('safety_warning', (event: SafetyWarningEvent) => {
      if (event.room_id === room.room_id) {
        setWarningText(event.warning);
      }
    });

    return () => {
      mounted = false;
      socket.disconnect();
    };
  }, [room.room_id, authToken]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || !socketRef.current) return;
    socketRef.current.emit('send_message', {
      room_id: room.room_id,
      content: trimmed,
    });
    setInput('');
  };

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const isMine = item.sender_id === currentUserId;
      return (
        <View style={[styles.bubbleWrap, isMine ? styles.alignRight : styles.alignLeft]}>
          <View style={[styles.bubble, isMine ? styles.myBubble : styles.peerBubble]}>
            <Text style={[styles.senderLabel, isMine && styles.mySenderLabel]}>{item.sender_name}</Text>
            <Text style={[styles.msgText, isMine && styles.myMsgText]}>{item.content}</Text>
            {item.safety_flagged ? (
              <Text style={styles.flaggedTag}>Flagged: Off-platform contact detected</Text>
            ) : null}
          </View>
        </View>
      );
    },
    [currentUserId]
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.chatHeader}>
        <Pressable onPress={onBack}>
          <Text style={styles.backLink}>← Back</Text>
        </Pressable>
        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {listingTitle}
          </Text>
          <Text style={styles.headerSub}>Listing-Bound Campus Chat</Text>
        </View>
      </View>

      {warningText ? <SafetyWarningBanner message={warningText} /> : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={NDMU_COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(m) => m.message_id}
          renderItem={renderMessage}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Start negotiating your NDMU campus meetup here. Avoid sharing phone numbers or external links.
            </Text>
          }
        />
      )}

      <View style={styles.composer}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Type a message..."
          placeholderTextColor={NDMU_COLORS.textMuted}
          style={styles.input}
        />
        <Pressable onPress={handleSend} style={styles.sendBtn}>
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: NDMU_COLORS.background },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: 10,
    backgroundColor: NDMU_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: NDMU_COLORS.border,
  },
  backLink: { color: NDMU_COLORS.primary, fontWeight: '700', fontSize: 13 },
  headerMeta: { flex: 1 },
  headerTitle: { color: NDMU_COLORS.textPrimary, fontWeight: '700', fontSize: 13 },
  headerSub: { color: NDMU_COLORS.textMuted, fontSize: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: NDMU_SPACING.md },
  emptyText: { color: NDMU_COLORS.textMuted, fontSize: 12, textAlign: 'center', marginTop: 24 },
  bubbleWrap: { marginBottom: 10, flexDirection: 'row' },
  alignRight: { justifyContent: 'flex-end' },
  alignLeft: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    padding: 10,
    borderRadius: NDMU_RADIUS.md,
    borderWidth: 1,
  },
  myBubble: {
    backgroundColor: NDMU_COLORS.primary,
    borderColor: NDMU_COLORS.primary,
  },
  peerBubble: {
    backgroundColor: NDMU_COLORS.surface,
    borderColor: NDMU_COLORS.border,
  },
  senderLabel: { fontSize: 10, fontWeight: '700', color: NDMU_COLORS.textSecondary, marginBottom: 2 },
  mySenderLabel: { color: NDMU_COLORS.goldBright },
  msgText: { fontSize: 13, color: NDMU_COLORS.textPrimary, lineHeight: 18 },
  myMsgText: { color: NDMU_COLORS.white },
  flaggedTag: {
    marginTop: 6,
    fontSize: 10,
    fontWeight: '700',
    color: NDMU_COLORS.warningBorder,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: NDMU_SPACING.sm,
    backgroundColor: NDMU_COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: NDMU_COLORS.border,
  },
  input: {
    flex: 1,
    height: 40,
    backgroundColor: NDMU_COLORS.background,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.pill,
    paddingHorizontal: 14,
    fontSize: 13,
    color: NDMU_COLORS.textPrimary,
  },
  sendBtn: {
    backgroundColor: NDMU_COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: NDMU_RADIUS.pill,
  },
  sendText: { color: NDMU_COLORS.white, fontWeight: '700', fontSize: 13 },
});
