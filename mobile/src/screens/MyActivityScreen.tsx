import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ActivityListSkeleton, FadeInView } from '../components/Skeleton';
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
  const [subTab, setSubTab] = useState<'listings' | 'transactions' | 'completed'>('listings');
  const [myListings, setMyListings] = useState<ListingSummary[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuListing, setMenuListing] = useState<ListingSummary | null>(null);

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
    setMenuListing(null);
    try {
      await api.deleteListing(item.listing_id, authToken);
      onNotify(`Removed "${item.title}" from catalog.`, 'success');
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
        {(
          [
            { key: 'listings', label: 'Listings', count: myListings.length, badgeColor: '#22C55E' },
            { key: 'transactions', label: 'Transactions', count: pendingOrders.length, badgeColor: colors.badgeRed },
            { key: 'completed', label: 'Completed', count: completedOrders.length, badgeColor: '#22C55E' },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setSubTab(tab.key)}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? '#FFFFFF' : colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
              {tab.count > 0 ? (
                <View style={[styles.tabBadge, { backgroundColor: tab.badgeColor }]}>
                  <Text style={styles.tabBadgeText}>
                    {tab.count > 99 ? '99+' : tab.count}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <ActivityListSkeleton />
      ) : subTab === 'listings' ? (
        <FadeInView>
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
                <Pressable
                  onPress={() => setMenuListing(item)}
                  hitSlop={10}
                  accessibilityLabel="Listing options"
                  style={styles.moreBtn}
                >
                  <Ionicons name="ellipsis-vertical" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
            )}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                You haven't posted any active listings yet.
              </Text>
            }
          />
        </FadeInView>
      ) : subTab === 'transactions' ? (
        <FadeInView>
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
              No pending transactions right now.
            </Text>
          }
        />
        </FadeInView>
      ) : (
        <FadeInView>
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
                      ? ` • ${Number(item.listing_price).toFixed(2)} PHP`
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
        </FadeInView>
      )}

      {/* 3-Vertical-Dots Listing Action Sheet */}
      <Modal
        visible={Boolean(menuListing)}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuListing(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuListing(null)}>
          <Pressable
            style={[
              styles.sheetCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() => {}}
          >
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {menuListing?.title}
            </Text>
            <Text style={[styles.sheetSub, { color: colors.textMuted }]}>
              Manage your listing
            </Text>

            {onEditListing && menuListing && menuListing.status !== 'sold' && menuListing.status !== 'removed' ? (
              <Pressable
                onPress={() => {
                  const id = menuListing.listing_id;
                  setMenuListing(null);
                  onEditListing(id);
                }}
                style={[styles.sheetRow, { borderTopColor: colors.border }]}
              >
                <View style={[styles.sheetIconBox, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="create-outline" size={18} color={colors.primary} />
                </View>
                <Text style={[styles.sheetRowText, { color: colors.textPrimary }]}>
                  Update Listing
                </Text>
              </Pressable>
            ) : null}

            {menuListing ? (
              <Pressable
                onPress={() => handleDeleteListing(menuListing)}
                style={[styles.sheetRow, { borderTopColor: colors.border }]}
              >
                <View style={[styles.sheetIconBox, { backgroundColor: colors.dangerBg }]}>
                  <Ionicons name="trash-outline" size={18} color={colors.dangerText} />
                </View>
                <Text style={[styles.sheetRowText, { color: colors.dangerText }]}>
                  Delete Listing
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => setMenuListing(null)}
              style={[styles.sheetCancelBtn, { backgroundColor: colors.background }]}
            >
              <Text style={[styles.sheetCancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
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
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: NDMU_RADIUS.sm,
    borderWidth: 1,
  },
  segmentText: { fontWeight: '700', fontSize: 11 },
  tabBadge: {
    position: 'absolute',
    top: -7,
    right: -5,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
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
  moreBtn: { padding: 6, borderRadius: NDMU_RADIUS.sm },
  emptyText: { fontSize: 12, textAlign: 'center', marginTop: 28 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
    padding: NDMU_SPACING.md,
  },
  sheetCard: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.lg,
    padding: NDMU_SPACING.md,
  },
  sheetTitle: { fontSize: 15, fontWeight: '800' },
  sheetSub: { fontSize: 11, marginTop: 2, marginBottom: 10 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  sheetIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetRowText: { fontSize: 14, fontWeight: '700' },
  sheetCancelBtn: {
    marginTop: 8,
    borderRadius: NDMU_RADIUS.sm,
    paddingVertical: 11,
    alignItems: 'center',
  },
  sheetCancelText: { fontSize: 13, fontWeight: '700' },
});
