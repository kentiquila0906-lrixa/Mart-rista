import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../services/api';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { ChatRoom } from '../types';

interface Props {
  authToken: string;
  onOpenChat: (room: ChatRoom, listingTitle: string) => void;
}

export const ChatsListScreen: React.FC<Props> = ({ authToken, onOpenChat }) => {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getChatRooms(authToken);
      setRooms(res.rooms);
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const renderRoom = useCallback(
    ({ item }: { item: ChatRoom }) => (
      <Pressable
        style={styles.card}
        onPress={() => onOpenChat(item, item.listing_title || 'NDMU Listing')}
      >
        <Text style={styles.title} numberOfLines={1}>
          {item.listing_title || 'Listing Chat'}
        </Text>
        <Text style={styles.meta}>
          Buyer: {item.buyer_name} • Seller: {item.seller_name}
        </Text>
        <Text style={styles.price}>
          PHP {Number(item.listing_price || 0).toFixed(2)} • {(item.listing_status || '').toUpperCase()}
        </Text>
      </Pressable>
    ),
    [onOpenChat]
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
      ListEmptyComponent={
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No listing chats yet</Text>
          <Text style={styles.emptySub}>
            Open any listing in the catalog and tap "Message Seller" to start a listing-bound chat.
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
  title: { color: NDMU_COLORS.textPrimary, fontWeight: '700', fontSize: 14 },
  meta: { color: NDMU_COLORS.textSecondary, fontSize: 11, marginTop: 4 },
  price: { color: NDMU_COLORS.primary, fontWeight: '700', fontSize: 12, marginTop: 6 },
  emptyTitle: { color: NDMU_COLORS.textPrimary, fontWeight: '700', fontSize: 15 },
  emptySub: { color: NDMU_COLORS.textMuted, fontSize: 12, marginTop: 6, textAlign: 'center' },
});
