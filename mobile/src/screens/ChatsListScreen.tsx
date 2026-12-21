import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ChatsListSkeleton, FadeInView } from '../components/Skeleton';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { ChatRoom } from '../types';

interface Props {
  authToken: string;
  currentUserId: string;
  onOpenChat: (room: ChatRoom, listingTitle: string) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
  onUnreadChange?: (totalUnread: number) => void;
}

export const ChatsListScreen: React.FC<Props> = ({
  authToken,
  currentUserId,
  onOpenChat,
  onNotify,
  onUnreadChange,
}) => {
  const { colors } = useTheme();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);

  const loadRooms = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await api.getChatRooms(authToken);
        setRooms(res.rooms);
        const total = res.rooms.reduce((acc, r) => acc + (r.unread_count || 0), 0);
        onUnreadChange?.(total);
      } catch (err: unknown) {
        onNotify(err instanceof Error ? err.message : 'Failed to load chats.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authToken, onNotify, onUnreadChange]
  );

  useEffect(() => {
    loadRooms(false);
  }, [loadRooms]);

  const handleDeleteRoom = async (room: ChatRoom) => {
    if (confirmDeleteRoomId !== room.room_id) {
      setConfirmDeleteRoomId(room.room_id);
      onNotify('Tap trash again to delete this conversation.', 'info');
      return;
    }
    try {
      await api.deleteChatRoom(room.room_id, authToken);
      setConfirmDeleteRoomId(null);
      onNotify('Conversation deleted.', 'success');
      await loadRooms(true);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not delete conversation.', 'error');
    }
  };

  const renderRoom = useCallback(
    ({ item }: { item: ChatRoom }) => {
      const amBuyer = item.buyer_id === currentUserId;
      const peerName = item.peer_name || (amBuyer ? item.seller_name : item.buyer_name) || 'NDMU Student';
      const listingTitle = item.listing_title || 'NDMU Listing';
      const unread = item.unread_count || 0;
      const timeLabel = item.last_message_at
        ? new Date(item.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';

      let previewText = 'No messages yet';
      if (item.is_blocked_by_me) {
        previewText = 'You blocked this user';
      } else if (item.last_message) {
        const senderPrefix =
          item.last_message_sender_id === currentUserId ? 'YOU' : peerName;
        previewText = `${senderPrefix}: ${item.last_message}`;
      }

      return (
        <Pressable
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => onOpenChat(item, listingTitle)}
        >
          {/* Listed ITEM photo as chat profile picture with Sold/Bought/Unavailable indicator */}
          <View style={styles.avatarWrap}>
            {item.listing_image_url ? (
              <Image
                source={{ uri: item.listing_image_url }}
                style={[styles.itemAvatar, { borderColor: colors.border }]}
                resizeMode="cover"
              />
            ) : (
              <View style={[styles.itemAvatarPlaceholder, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="bag-handle-outline" size={20} color={colors.primary} />
              </View>
            )}
            {item.is_bought ? (
              <View style={[styles.statusDot, styles.statusDotBought, { borderColor: colors.surface }]}>
                <Ionicons name="checkmark" size={11} color="#FFFFFF" />
              </View>
            ) : item.listing_status === 'removed' || item.listing_status === 'sold' ? (
              <View style={[styles.statusDot, styles.statusDotUnavailable, { borderColor: colors.surface }]}>
                <Text style={styles.statusDotExcl}>!</Text>
              </View>
            ) : null}
          </View>

          <View style={{ flex: 1 }}>
            <View style={styles.topRow}>
              <Text
                style={[
                  styles.headerLine,
                  { color: colors.textPrimary },
                  unread > 0 && { fontWeight: '800' },
                ]}
                numberOfLines={1}
              >
                {peerName} | {listingTitle}
              </Text>
              {timeLabel ? (
                <Text style={[styles.time, { color: colors.textMuted }]}>{timeLabel}</Text>
              ) : null}
            </View>

            <View style={styles.bottomRow}>
              <Text
                style={[
                  styles.preview,
                  {
                    color: unread > 0 ? colors.textPrimary : colors.textSecondary,
                    fontWeight: unread > 0 ? '700' : '400',
                    fontStyle: item.last_message_unsent ? 'italic' : 'normal',
                  },
                ]}
                numberOfLines={1}
              >
                {previewText}
              </Text>

              {unread > 0 ? (
                <View style={[styles.unreadBadge, { backgroundColor: colors.badgeRed }]}>
                  <Text style={styles.unreadText}>{unread > 99 ? '99+' : unread}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={() => handleDeleteRoom(item)}
                hitSlop={8}
                style={styles.trashBtn}
              >
                <Ionicons
                  name="trash-outline"
                  size={15}
                  color={
                    confirmDeleteRoomId === item.room_id ? colors.dangerText : colors.textMuted
                  }
                />
              </Pressable>
            </View>
          </View>
        </Pressable>
      );
    },
    [onOpenChat, currentUserId, colors, confirmDeleteRoomId]
  );

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.titleBar, { borderBottomColor: colors.border }]}>
          <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>Messages</Text>
        </View>
        <ChatsListSkeleton />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.titleBar, { borderBottomColor: colors.border }]}>
        <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>Messages</Text>
      </View>
      <FadeInView>
        <FlatList
          data={rooms}
          keyExtractor={(r) => r.room_id}
          renderItem={renderRoom}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadRooms(true)}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No conversations yet</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Open any listing in the catalog and tap "Message Seller" to start chatting.
              </Text>
            </View>
          }
        />
      </FadeInView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  titleBar: {
    paddingHorizontal: NDMU_SPACING.lg,
    paddingVertical: NDMU_SPACING.md,
    borderBottomWidth: 1,
  },
  screenTitle: { fontSize: 19, fontWeight: '800' },
  content: { padding: NDMU_SPACING.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
  },
  avatarWrap: {
    position: 'relative',
    width: 48,
    height: 48,
  },
  itemAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
  },
  itemAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotBought: {
    backgroundColor: '#16A34A',
  },
  statusDotUnavailable: {
    backgroundColor: '#FACC15',
  },
  statusDotExcl: {
    color: '#1E293B',
    fontSize: 11,
    fontWeight: '900',
    lineHeight: 13,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  headerLine: { flex: 1, fontSize: 13, fontWeight: '700' },
  time: { fontSize: 10 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  preview: { flex: 1, fontSize: 12 },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  trashBtn: { padding: 4 },
  emptyTitle: { fontWeight: '700', fontSize: 15 },
  emptySub: { fontSize: 12, marginTop: 6, textAlign: 'center' },
});
