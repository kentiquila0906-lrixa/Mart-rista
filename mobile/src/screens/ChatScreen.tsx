import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Socket } from 'socket.io-client';
import { BackButton } from '../components/BackButton';
import { SafetyWarningBanner } from '../components/SafetyWarningBanner';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { createChatSocket } from '../services/socket';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { ChatMessage, ChatRoom, SafetyWarningEvent } from '../types';

interface Props {
  room: ChatRoom;
  listingTitle: string;
  authToken: string;
  currentUserId: string;
  onBack: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export const ChatScreen: React.FC<Props> = ({
  room,
  listingTitle,
  authToken,
  currentUserId,
  onBack,
  onNotify,
}) => {
  const { colors } = useTheme();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [warningText, setWarningText] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [isBlockedByMe, setIsBlockedByMe] = useState(Boolean(room.is_blocked_by_me));
  const [isBlockedByPeer, setIsBlockedByPeer] = useState(Boolean(room.is_blocked_by_peer));
  const socketRef = useRef<Socket | null>(null);
  const listRef = useRef<FlatList<ChatMessage> | null>(null);

  const amBuyer = room.buyer_id === currentUserId;
  const peerId = room.peer_id || (amBuyer ? room.seller_id : room.buyer_id);
  const peerName = room.peer_name || (amBuyer ? room.seller_name : room.buyer_name) || 'NDMU Student';

  useEffect(() => {
    let mounted = true;
    api
      .getRoomMessages(room.room_id, authToken, 30, 0)
      .then((res) => {
        if (!mounted) return;
        setMessages(res.messages);
        setIsBlockedByMe(res.is_blocked_by_me);
        setIsBlockedByPeer(res.is_blocked_by_peer);
        if (res.messages.some((m) => m.safety_flagged)) {
          setWarningText(
            'Safety Advisory: A message in this thread was flagged for off-platform contact details. Keep negotiations inside Mart-rista and meet on campus.'
          );
        }
        api.markRoomRead(room.room_id, authToken).catch(() => {});
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const socket = createChatSocket(authToken);
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join_room', { room_id: room.room_id }, () => {
        socket.emit('mark_read', { room_id: room.room_id });
      });
    });

    socket.on('new_message', (msg: ChatMessage) => {
      if (msg.room_id !== room.room_id) return;
      setMessages((prev) => {
        // Avoid duplicates when optimistic message is already replaced via ack
        if (prev.some((m) => m.message_id === msg.message_id)) return prev;
        return [...prev, msg];
      });
      if (msg.sender_id !== currentUserId) {
        socket.emit('mark_read', { room_id: room.room_id });
      }
    });

    socket.on('messages_read', (evt: { room_id: string; reader_id: string; read_at: string }) => {
      if (evt.room_id !== room.room_id || evt.reader_id === currentUserId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.sender_id === currentUserId && !m.read_at ? { ...m, read_at: evt.read_at } : m
        )
      );
    });

    socket.on(
      'message_unsent',
      (evt: { room_id: string; message_id: string; content: string; unsent_at: string }) => {
        if (evt.room_id !== room.room_id) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.message_id === evt.message_id
              ? { ...m, content: evt.content, unsent_at: evt.unsent_at }
              : m
          )
        );
      }
    );

    socket.on('safety_warning', (event: SafetyWarningEvent) => {
      if (event.room_id === room.room_id) {
        setWarningText(event.warning);
      }
    });

    return () => {
      mounted = false;
      socket.disconnect();
    };
  }, [room.room_id, authToken, currentUserId]);

  const sendContent = (textToSend: string, retryTempId?: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    const tempId = retryTempId || `temp-${Date.now()}`;
    if (retryTempId) {
      setMessages((prev) =>
        prev.map((m) => (m.message_id === retryTempId ? { ...m, local_status: 'sending' } : m))
      );
    } else {
      const optimistic: ChatMessage = {
        message_id: tempId,
        room_id: room.room_id,
        sender_id: currentUserId,
        sender_name: 'You',
        content: trimmed,
        safety_flagged: false,
        created_at: new Date().toISOString(),
        local_status: 'sending',
      };
      setMessages((prev) => [...prev, optimistic]);
      setInput('');
    }

    if (!socketRef.current || !socketRef.current.connected) {
      setMessages((prev) =>
        prev.map((m) => (m.message_id === tempId ? { ...m, local_status: 'not_sent' } : m))
      );
      onNotify('Not sent — check your network connection.', 'error');
      return;
    }

    socketRef.current.emit(
      'send_message',
      { room_id: room.room_id, content: trimmed },
      (ack?: { ok: boolean; message?: ChatMessage; error?: string }) => {
        if (ack?.ok && ack.message) {
          setMessages((prev) => {
            const withoutTemp = prev.filter((m) => m.message_id !== tempId);
            if (withoutTemp.some((m) => m.message_id === ack.message!.message_id)) {
              return withoutTemp;
            }
            return [...withoutTemp, ack.message!];
          });
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.message_id === tempId ? { ...m, local_status: 'not_sent' } : m))
          );
          onNotify(ack?.error || 'Message could not be sent.', 'error');
        }
      }
    );
  };

  const handleUnsend = async (msg: ChatMessage) => {
    setSelectedMsgId(null);
    try {
      if (socketRef.current?.connected) {
        socketRef.current.emit('unsend_message', {
          room_id: room.room_id,
          message_id: msg.message_id,
        });
      } else {
        await api.unsendMessage(msg.message_id, authToken);
        setMessages((prev) =>
          prev.map((m) =>
            m.message_id === msg.message_id
              ? { ...m, content: 'Message unsent', unsent_at: new Date().toISOString() }
              : m
          )
        );
      }
      onNotify('Message unsent.', 'info');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not unsend message.', 'error');
    }
  };

  const handleDeleteConvo = async () => {
    setMenuOpen(false);
    try {
      await api.deleteChatRoom(room.room_id, authToken);
      onNotify('Conversation deleted.', 'success');
      onBack();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not delete conversation.', 'error');
    }
  };

  const handleToggleBlock = async () => {
    setMenuOpen(false);
    try {
      if (isBlockedByMe) {
        await api.unblockUser(peerId, authToken);
        setIsBlockedByMe(false);
        onNotify(`Unblocked ${peerName}.`, 'success');
      } else {
        await api.blockUser(peerId, authToken);
        setIsBlockedByMe(true);
        onNotify(`Blocked ${peerName}. They can no longer message you.`, 'info');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not update block status.', 'error');
    }
  };

  const getStatusLabel = (item: ChatMessage): { label: string; isError?: boolean } => {
    if (item.local_status === 'sending') return { label: 'Sending...' };
    if (item.local_status === 'not_sent') return { label: 'Not sent • Tap to retry', isError: true };
    if (item.unsent_at) return { label: 'Unsent' };
    if (item.read_at) return { label: 'Seen' };
    return { label: 'Delivered' };
  };

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const isMine = item.sender_id === currentUserId;
      const isUnsent = Boolean(item.unsent_at);
      const status = isMine ? getStatusLabel(item) : null;
      const isSelected = selectedMsgId === item.message_id;

      return (
        <View style={[styles.bubbleWrap, isMine ? styles.alignRight : styles.alignLeft]}>
          <View style={{ maxWidth: '82%' }}>
            <Pressable
              onPress={() => {
                if (item.local_status === 'not_sent') {
                  sendContent(item.content, item.message_id);
                  return;
                }
                if (isMine && !isUnsent && !item.local_status) {
                  setSelectedMsgId(isSelected ? null : item.message_id);
                }
              }}
              style={[
                styles.bubble,
                isMine
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
                isUnsent && { opacity: 0.65 },
              ]}
            >
              <Text
                style={[
                  styles.msgText,
                  { color: isMine ? '#FFFFFF' : colors.textPrimary },
                  isUnsent && { fontStyle: 'italic' },
                ]}
              >
                {isUnsent ? 'Message unsent' : item.content}
              </Text>
              {item.safety_flagged && !isUnsent ? (
                <Text style={[styles.flaggedTag, { color: colors.warningBorder }]}>
                  Flagged: Off-platform contact
                </Text>
              ) : null}
            </Pressable>

            {isSelected ? (
              <Pressable
                onPress={() => handleUnsend(item)}
                style={[
                  styles.unsendPill,
                  { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
                ]}
              >
                <Ionicons name="arrow-undo-outline" size={12} color={colors.dangerText} />
                <Text style={[styles.unsendText, { color: colors.dangerText }]}>Unsend</Text>
              </Pressable>
            ) : null}

            {status ? (
              <Text
                style={[
                  styles.statusLine,
                  { color: status.isError ? colors.dangerText : colors.textMuted },
                ]}
              >
                {status.label}
              </Text>
            ) : null}
          </View>
        </View>
      );
    },
    [currentUserId, colors, selectedMsgId]
  );

  const isBlocked = isBlockedByMe || isBlockedByPeer;

  if (menuOpen) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.chatHeader,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <BackButton onPress={() => setMenuOpen(false)} />
          <Text style={[styles.headerTitle, { color: colors.textPrimary, fontSize: 16 }]}>
            Chat Settings
          </Text>
        </View>

        <View style={styles.settingsContent}>
          <View
            style={[
              styles.settingsProfileCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {room.listing_image_url ? (
              <Image
                source={{ uri: room.listing_image_url }}
                style={[styles.introAvatar, { borderColor: colors.border }]}
                resizeMode="cover"
              />
            ) : (
              <View style={[styles.introAvatarFallback, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="bag-handle-outline" size={28} color={colors.primary} />
              </View>
            )}
            <Text style={[styles.introTitle, { color: colors.textPrimary }]}>{peerName}</Text>
            <Text style={[styles.headerSub, { color: colors.primary, marginTop: 2 }]}>
              {listingTitle}
              {typeof room.listing_price === 'number'
                ? ` • PHP ${Number(room.listing_price).toFixed(2)}`
                : ''}
            </Text>
          </View>

          <View
            style={[
              styles.settingsGroup,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.settingsGroupTitle, { color: colors.textSecondary }]}>
              Privacy & Conversation Controls
            </Text>

            <Pressable
              onPress={handleToggleBlock}
              style={[styles.settingsRow, { borderTopColor: colors.border }]}
            >
              <View style={[styles.settingsIconBox, { backgroundColor: colors.warningBg }]}>
                <Ionicons name="ban-outline" size={18} color={colors.warningText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingsRowTitle, { color: colors.textPrimary }]}>
                  {isBlockedByMe ? `Unblock ${peerName}` : `Block ${peerName}`}
                </Text>
                <Text style={[styles.settingsRowSub, { color: colors.textSecondary }]}>
                  {isBlockedByMe
                    ? 'Allow this student to message you again.'
                    : 'Prevent this student from sending you messages.'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>

            <Pressable
              onPress={handleDeleteConvo}
              style={[styles.settingsRow, { borderTopColor: colors.border }]}
            >
              <View style={[styles.settingsIconBox, { backgroundColor: colors.dangerBg }]}>
                <Ionicons name="trash-outline" size={18} color={colors.dangerText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingsRowTitle, { color: colors.dangerText }]}>
                  Delete Conversation
                </Text>
                <Text style={[styles.settingsRowSub, { color: colors.textSecondary }]}>
                  Removes this chat thread from your inbox.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 24}
    >
      <View
        style={[
          styles.chatHeader,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <BackButton onPress={onBack} />
        {room.listing_image_url ? (
          <Image
            source={{ uri: room.listing_image_url }}
            style={[styles.headerAvatar, { borderColor: colors.border }]}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.headerAvatarFallback, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="bag-handle-outline" size={16} color={colors.primary} />
          </View>
        )}
        <View style={styles.headerMeta}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            {peerName} | {listingTitle}
          </Text>
          {typeof room.listing_price === 'number' ? (
            <Text style={[styles.headerSub, { color: colors.primary }]} numberOfLines={1}>
              PHP {Number(room.listing_price).toFixed(2)} • NDMU Campus Chat
            </Text>
          ) : null}
        </View>
        <Pressable onPress={() => setMenuOpen(true)} hitSlop={8} style={styles.menuBtn}>
          <Ionicons name="ellipsis-vertical" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>

      {warningText ? <SafetyWarningBanner message={warningText} /> : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.message_id}
          renderItem={renderMessage}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <View style={styles.introCard}>
              {room.listing_image_url ? (
                <Image
                  source={{ uri: room.listing_image_url }}
                  style={[styles.introAvatar, { borderColor: colors.border }]}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.introAvatarFallback, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="bag-handle-outline" size={28} color={colors.primary} />
                </View>
              )}
              <Text style={[styles.introTitle, { color: colors.textPrimary }]}>
                {peerName} | {listingTitle}
              </Text>
              <Text style={[styles.introSub, { color: colors.textMuted }]}>
                NDMU Marketplace listing-bound chat • Tap any sent message to unsend
              </Text>
            </View>
          }
        />
      )}

      {isBlocked ? (
        <View
          style={[
            styles.blockedBar,
            { backgroundColor: colors.dangerBg, borderTopColor: colors.dangerBorder },
          ]}
        >
          <Text style={[styles.blockedText, { color: colors.dangerText }]}>
            {isBlockedByMe
              ? `You blocked ${peerName}. Unblock from the menu (⋮) to message again.`
              : 'You cannot send messages in this conversation.'}
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.composer,
            { backgroundColor: colors.surface, borderTopColor: colors.border },
          ]}
        >
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Message..."
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textPrimary,
              },
            ]}
          />
          <Pressable
            onPress={() => sendContent(input)}
            style={[styles.sendBtn, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="send" size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
  },
  headerAvatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: { flex: 1 },
  headerTitle: { fontWeight: '800', fontSize: 13 },
  headerSub: { fontSize: 11, fontWeight: '600' },
  menuBtn: { padding: 6 },
  settingsContent: { padding: NDMU_SPACING.md },
  settingsProfileCard: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.lg,
    marginBottom: NDMU_SPACING.md,
  },
  settingsGroup: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    overflow: 'hidden',
  },
  settingsGroupTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: 10,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  settingsIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsRowTitle: { fontSize: 14, fontWeight: '700' },
  settingsRowSub: { fontSize: 11, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Bottom-oriented conversation layout (newest messages sit right above the composer)
  listContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    padding: NDMU_SPACING.md,
  },
  introCard: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  introAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    marginBottom: 10,
  },
  introAvatarFallback: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  introTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  introSub: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
  bubbleWrap: { marginBottom: 10, flexDirection: 'row' },
  alignRight: { justifyContent: 'flex-end' },
  alignLeft: { justifyContent: 'flex-start' },
  bubble: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: NDMU_RADIUS.md,
    borderWidth: 1,
  },
  msgText: { fontSize: 13, lineHeight: 18 },
  flaggedTag: { marginTop: 4, fontSize: 10, fontWeight: '700' },
  statusLine: { fontSize: 10, marginTop: 3, textAlign: 'right', fontWeight: '600' },
  unsendPill: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
    borderWidth: 1,
  },
  unsendText: { fontSize: 11, fontWeight: '700' },
  blockedBar: {
    padding: NDMU_SPACING.md,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  blockedText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: NDMU_SPACING.sm,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.pill,
    paddingHorizontal: 14,
    fontSize: 13,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
