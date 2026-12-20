import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { api } from '../services/api';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { ChatRoom } from '../types';

interface Props {
  authToken: string;
  currentUserId: string;
  onOpenChat: (room: ChatRoom, listingTitle: string) => void;
}

export const ChatsListScreen: React.FC<Props> = ({ authToken, currentUserId, onOpenChat }) => {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRooms = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await api.getChatRooms(authToken);
        setRooms(res.rooms);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authToken]
  );

  useEffect(() => {
    loadRooms(false);
  }, [loadRooms]);

  const renderRoom = useCallback(
    ({ item }: { item: ChatRoom }) => {
      const amBuyer = item.buyer_id === currentUserId;
      const peerLabel = amBuyer ? `Seller: ${item.seller_name}` : `Buyer: ${item.buyer_name}`;
      const timeLabel = item.last_message_at
        ? new Date(item.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';

      return (
        <Pressable
          style={styles.card}
          onPress={() => onOpenChat(item, item.listing_title || 'NDMU Listing')}
        >
          <View style={styles.topRow}>
            <Text style={styles.title} numberOfLines={1}>
              {item.listing_title || 'Listing Chat'}
            </Text>
            {timeLabel ? <Text style={styles.time}>{timeLabel}</Text> : null}
          </View>

          <View style={styles.peerRow}>
            <View style={[styles.rolePill, amBuyer ? styles.buyerPill : styles.sellerPill]}>
              <Text style={styles.roleText}>{amBuyer ? 'BUYING' : 'SELLING'}</Text>
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              {peerLabel}
            </Text>
            {(item.flagged_count || 0) > 0 ? (
              <View style={styles.flagPill}>
                <Text style={styles.flagText}>Safety Notice</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.preview} numberOfLines={1}>
            {item.last_message || 'No messages yet — tap to start campus negotiation'}
          </Text>

          <Text style={styles.price}>
            PHP {Number(item.listing_price || 0).toFixed(2)} • {(item.listing_status || '').toUpperCase()}
          </Text>
        </Pressable>
      );
    },
    [onOpenChat, currentUserId]
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={NDMU_COLORS.primary} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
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
          colors={[NDMU_COLORS.primary]}
        />
      }
      ListEmptyComponent={
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No listing chats yet</Text>
          <Text style={styles.emptySub}>
            Open any listing in the catalog and tap "Message Seller" to start an isolated listing-bound chat.
          </Text>
        </View>
      }
    />
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: NDMU_COLORS.background },
  content: { padding: NDMU_SPACING.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.md,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: NDMU_COLORS.textPrimary, fontWeight: '700', fontSize: 14 },
  time: { color: NDMU_COLORS.textMuted, fontSize: 10 },
  peerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  rolePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  buyerPill: { backgroundColor: NDMU_COLORS.goldSoft },
  sellerPill: { backgroundColor: NDMU_COLORS.primarySoft },
  roleText: { fontSize: 9, fontWeight: '800', color: NDMU_COLORS.primaryDark },
  meta: { flex: 1, color: NDMU_COLORS.textSecondary, fontSize: 11 },
  flagPill: {
    backgroundColor: NDMU_COLORS.warningBg,
    borderWidth: 1,
    borderColor: NDMU_COLORS.warningBorder,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  flagText: { fontSize: 9, fontWeight: '700', color: NDMU_COLORS.warningText },
  preview: { color: NDMU_COLORS.textPrimary, fontSize: 12, marginTop: 6 },
  price: { color: NDMU_COLORS.primary, fontWeight: '700', fontSize: 11, marginTop: 6 },
  emptyTitle: { color: NDMU_COLORS.textPrimary, fontWeight: '700', fontSize: 15 },
  emptySub: { color: NDMU_COLORS.textMuted, fontSize: 12, marginTop: 6, textAlign: 'center' },
});
