import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { DevUser, ListingSummary, Transaction } from '../types';

interface Props {
  authToken: string;
  currentUser: DevUser;
  onOpenListing: (listingId: string) => void;
}

export const MyActivityScreen: React.FC<Props> = ({ authToken, currentUser, onOpenListing }) => {
  const [subTab, setSubTab] = useState<'listings' | 'meetups'>('listings');
  const [myListings, setMyListings] = useState<ListingSummary[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, tRes] = await Promise.all([
        api.getListings({ seller_id: currentUser.user_id, limit: 20 }, authToken),
        api.getTransactions(authToken),
      ]);
      setMyListings(lRes.listings);
      setTransactions(tRes.transactions);
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [authToken, currentUser.user_id]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const handleDeleteListing = (item: ListingSummary) => {
    Alert.alert('Delete Listing', `Remove "${item.title}" from Mart-rista?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteListing(item.listing_id, authToken);
            await loadActivity();
          } catch (err: unknown) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Could not delete listing.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={22} color={NDMU_COLORS.goldBright} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{currentUser.full_name}</Text>
            <Text style={styles.email}>{currentUser.email}</Text>
            {currentUser.program_course || currentUser.year_level ? (
              <Text style={styles.email}>
                {[currentUser.program_course, currentUser.year_level].filter(Boolean).join(' • ')}
              </Text>
            ) : null}
          </View>
          <View style={styles.credBadge}>
            <Text style={styles.credText}>★ {Number(currentUser.credibility_score).toFixed(2)}</Text>
          </View>
        </View>
        <View style={styles.metaRow}>
          <View style={styles.verifiedChip}>
            <Ionicons name="checkmark-circle" size={13} color={NDMU_COLORS.primary} />
            <Text style={styles.verifiedText}>Verified NDMU Student</Text>
          </View>
          {currentUser.college_code ? (
            <View style={styles.collegeChip}>
              <Text style={styles.collegeText}>{currentUser.college_code}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setSubTab('listings')}
          style={[styles.segmentBtn, subTab === 'listings' && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, subTab === 'listings' && styles.segmentTextActive]}>
            My Listings ({myListings.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('meetups')}
          style={[styles.segmentBtn, subTab === 'meetups' && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, subTab === 'meetups' && styles.segmentTextActive]}>
            My Meetups ({transactions.length})
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={NDMU_COLORS.primary} />
        </View>
      ) : subTab === 'listings' ? (
        <FlatList
          data={myListings}
          keyExtractor={(i) => i.listing_id}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.itemCard}>
              <Pressable style={{ flex: 1 }} onPress={() => onOpenListing(item.listing_id)}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.itemMeta}>
                  PHP {Number(item.price).toFixed(2)} • {item.condition_tag} •{' '}
                  {(item.status || 'available').toUpperCase()}
                </Text>
              </Pressable>
              <Pressable onPress={() => handleDeleteListing(item)} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={16} color={NDMU_COLORS.dangerText} />
              </Pressable>
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>You haven't posted any active listings yet.</Text>
          }
        />
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(t) => t.transaction_id}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable style={styles.itemCard} onPress={() => onOpenListing(item.listing_id)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {item.listing_title || 'Campus Meetup'}
                </Text>
                <Text style={styles.itemMeta}>
                  {item.meetup_zone} • {item.payment_mode}
                </Text>
                <Text style={styles.statusText}>
                  {item.status.toUpperCase()} • Buyer: {item.buyer_confirmed ? 'Confirmed' : 'Pending'} | Seller:{' '}
                  {item.seller_confirmed ? 'Confirmed' : 'Pending'}
                </Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No scheduled campus meetups yet.</Text>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: NDMU_COLORS.background },
  profileCard: {
    margin: NDMU_SPACING.md,
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: NDMU_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: NDMU_COLORS.textPrimary, fontWeight: '800', fontSize: 15 },
  email: { color: NDMU_COLORS.textSecondary, fontSize: 11 },
  credBadge: {
    backgroundColor: NDMU_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
  },
  credText: { color: '#855D00', fontWeight: '800', fontSize: 12 },
  metaRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NDMU_COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NDMU_RADIUS.pill,
  },
  verifiedText: { color: NDMU_COLORS.primary, fontSize: 10, fontWeight: '700' },
  collegeChip: {
    backgroundColor: NDMU_COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NDMU_RADIUS.pill,
  },
  collegeText: { color: NDMU_COLORS.white, fontSize: 10, fontWeight: '700' },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: NDMU_RADIUS.sm,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    backgroundColor: NDMU_COLORS.surface,
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: NDMU_COLORS.primary, borderColor: NDMU_COLORS.primary },
  segmentText: { color: NDMU_COLORS.textSecondary, fontWeight: '700', fontSize: 12 },
  segmentTextActive: { color: NDMU_COLORS.white },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: NDMU_SPACING.md, paddingBottom: 24 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    padding: NDMU_SPACING.md,
    marginBottom: 8,
  },
  itemTitle: { color: NDMU_COLORS.textPrimary, fontWeight: '700', fontSize: 13 },
  itemMeta: { color: NDMU_COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  statusText: { color: NDMU_COLORS.primary, fontSize: 10, fontWeight: '700', marginTop: 4 },
  deleteBtn: {
    padding: 8,
    borderRadius: NDMU_RADIUS.sm,
    backgroundColor: NDMU_COLORS.dangerBg,
  },
  emptyText: {
    color: NDMU_COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 28,
  },
});
