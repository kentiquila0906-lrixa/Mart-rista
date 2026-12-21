import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { DevUser, ListingSummary, Transaction } from '../types';

interface Props {
  authToken: string;
  currentUser: DevUser;
  onOpenListing: (listingId: string) => void;
  onEditListing?: (listingId: string) => void;
  onOpenSettings: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export const MyActivityScreen: React.FC<Props> = ({
  authToken,
  currentUser,
  onOpenListing,
  onEditListing,
  onOpenSettings,
  onNotify,
}) => {
  const { colors } = useTheme();
  const [subTab, setSubTab] = useState<'listings' | 'to_pay' | 'completed'>('listings');
  const [myListings, setMyListings] = useState<ListingSummary[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const pendingOrders = transactions.filter((t) => t.status === 'pending');
  const completedOrders = transactions.filter((t) => t.status === 'completed');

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

  const handleDeleteListing = async (item: ListingSummary) => {
    if (confirmDeleteId !== item.listing_id) {
      setConfirmDeleteId(item.listing_id);
      onNotify(`Tap delete again to remove "${item.title}".`, 'info');
      return;
    }
    try {
      await api.deleteListing(item.listing_id, authToken);
      setConfirmDeleteId(null);
      onNotify(`Deleted "${item.title}".`, 'success');
      await loadActivity();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not delete listing.', 'error');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.profileCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.profileTop}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Ionicons name="person" size={22} color={colors.goldBright} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: colors.textPrimary }]}>{currentUser.full_name}</Text>
            <Text style={[styles.email, { color: colors.textSecondary }]}>{currentUser.email}</Text>
            {currentUser.program_course || currentUser.year_level ? (
              <Text style={[styles.email, { color: colors.textMuted }]}>
                {[currentUser.program_course, currentUser.year_level].filter(Boolean).join(' • ')}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={onOpenSettings}
            hitSlop={8}
            accessibilityLabel="Open Settings"
            style={[
              styles.settingsBtn,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Ionicons name="settings-outline" size={20} color={colors.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.metaRow}>
          <View style={[styles.verifiedChip, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="checkmark-circle" size={13} color={colors.primary} />
            <Text style={[styles.verifiedText, { color: colors.primary }]}>Verified NDMU</Text>
          </View>
          {currentUser.college_code ? (
            <View style={[styles.collegeChip, { backgroundColor: colors.primary }]}>
              <Text style={styles.collegeText}>{currentUser.college_code}</Text>
            </View>
          ) : null}
          <View
            style={[
              styles.credBadge,
              { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
            ]}
          >
            <Text style={[styles.credText, { color: colors.gold }]}>
              ★ {Number(currentUser.credibility_score).toFixed(2)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setSubTab('listings')}
          style={[
            styles.segmentBtn,
            {
              backgroundColor: subTab === 'listings' ? colors.primary : colors.surface,
              borderColor: subTab === 'listings' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: subTab === 'listings' ? '#FFFFFF' : colors.textSecondary },
            ]}
            numberOfLines={1}
          >
            Listings ({myListings.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('to_pay')}
          style={[
            styles.segmentBtn,
            {
              backgroundColor: subTab === 'to_pay' ? colors.primary : colors.surface,
              borderColor: subTab === 'to_pay' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: subTab === 'to_pay' ? '#FFFFFF' : colors.textSecondary },
            ]}
            numberOfLines={1}
          >
            To Pay ({pendingOrders.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('completed')}
          style={[
            styles.segmentBtn,
            {
              backgroundColor: subTab === 'completed' ? colors.primary : colors.surface,
              borderColor: subTab === 'completed' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: subTab === 'completed' ? '#FFFFFF' : colors.textSecondary },
            ]}
            numberOfLines={1}
          >
            Completed ({completedOrders.length})
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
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
            <View
              style={[
                styles.itemCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Pressable style={{ flex: 1 }} onPress={() => onOpenListing(item.listing_id)}>
                <Text style={[styles.itemTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                  {Number(item.price).toFixed(2)} PHP • Qty: {item.quantity ?? 1} • {item.condition_tag} •{' '}
                  {(item.status || 'available').toUpperCase()}
                </Text>
              </Pressable>
              {onEditListing && item.status !== 'sold' && item.status !== 'removed' ? (
                <Pressable
                  onPress={() => onEditListing(item.listing_id)}
                  style={[styles.deleteBtn, { backgroundColor: colors.primarySoft, marginRight: 6 }]}
                >
                  <Ionicons name="create-outline" size={16} color={colors.primary} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => handleDeleteListing(item)}
                style={[styles.deleteBtn, { backgroundColor: colors.dangerBg }]}
              >
                <Ionicons name="trash-outline" size={16} color={colors.dangerText} />
              </Pressable>
            </View>
          )}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              You haven't posted any active listings yet.
            </Text>
          }
        />
      ) : subTab === 'to_pay' ? (
        <FlatList
          data={pendingOrders}
          keyExtractor={(t) => t.transaction_id}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.itemCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => onOpenListing(item.listing_id)}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.listing_title || 'Campus Meetup'}
                </Text>
                <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                  {item.meetup_zone} • {item.payment_mode}
                </Text>
                <Text style={[styles.statusText, { color: colors.gold }]}>
                  PENDING • Buyer: {item.buyer_confirmed ? 'Confirmed' : 'Pending'} | Seller:{' '}
                  {item.seller_confirmed ? 'Confirmed' : 'Pending'}
                </Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              No pending items to pay right now.
            </Text>
          }
        />
      ) : (
        <FlatList
          data={completedOrders}
          keyExtractor={(t) => t.transaction_id}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.itemCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => onOpenListing(item.listing_id)}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.listing_title || 'Completed Order'}
                </Text>
                <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                  {item.meetup_zone} • {item.payment_mode}
                  {typeof item.listing_price === 'number'
                    ? ` • PHP ${Number(item.listing_price).toFixed(2)}`
                    : ''}
                </Text>
                <Text style={[styles.statusText, { color: colors.primary }]}>
                  COMPLETED
                  {item.completed_at
                    ? ` • ${new Date(item.completed_at).toLocaleDateString()}`
                    : ''}
                </Text>
              </View>
              <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              No completed orders yet.
            </Text>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  profileCard: {
    margin: NDMU_SPACING.md,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontWeight: '800', fontSize: 15 },
  email: { fontSize: 11 },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
  },
  verifiedText: { fontSize: 10, fontWeight: '700' },
  collegeChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
  },
  collegeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  credBadge: {
    marginLeft: 'auto',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NDMU_RADIUS.pill,
  },
  credText: { fontWeight: '800', fontSize: 11 },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: NDMU_RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  segmentText: { fontWeight: '700', fontSize: 11 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: NDMU_SPACING.md, paddingBottom: 24 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    padding: NDMU_SPACING.md,
    marginBottom: 8,
  },
  itemTitle: { fontWeight: '700', fontSize: 13 },
  itemMeta: { fontSize: 11, marginTop: 2 },
  statusText: { fontSize: 10, fontWeight: '700', marginTop: 4 },
  deleteBtn: { padding: 8, borderRadius: NDMU_RADIUS.sm },
  emptyText: { fontSize: 12, textAlign: 'center', marginTop: 28 },
});
