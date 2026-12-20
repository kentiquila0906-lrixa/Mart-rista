import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { DevUser, ListingSummary, Transaction } from '../types';

interface Props {
  authToken: string;
  currentUser: DevUser;
  onOpenListing: (listingId: string) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export const MyActivityScreen: React.FC<Props> = ({
  authToken,
  currentUser,
  onOpenListing,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'listings' | 'meetups' | 'security'>('listings');
  const [myListings, setMyListings] = useState<ListingSummary[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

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
      onNotify(`Tap the red delete button again to remove "${item.title}".`, 'info');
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

  const handleChangePassword = async () => {
    setPwError(null);
    setPwSuccess(null);
    if (newPw.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwBusy(true);
    try {
      const res = await api.changePassword(
        {
          current_password: currentPw || undefined,
          new_password: newPw,
        },
        authToken
      );
      setPwSuccess(res.message);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err: unknown) {
      setPwError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setPwBusy(false);
    }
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
            Meetups ({transactions.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('security')}
          style={[styles.segmentBtn, subTab === 'security' && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, subTab === 'security' && styles.segmentTextActive]}>
            Password
          </Text>
        </Pressable>
      </View>

      {subTab === 'security' ? (
        <View style={styles.pwCard}>
          <Text style={styles.pwHeading}>
            {currentUser.has_password ? 'Change Password' : 'Set Account Password'}
          </Text>
          <Text style={styles.pwSub}>
            {currentUser.has_password
              ? 'Update your password for quick @ndmu.edu.ph sign-in.'
              : 'Your account currently uses OTP only. Set a password so you can also sign in anytime even if email OTP is unavailable.'}
          </Text>
          {pwError ? (
            <View style={styles.pwErrBox}>
              <Text style={styles.pwErrText}>{pwError}</Text>
            </View>
          ) : null}
          {pwSuccess ? (
            <View style={styles.pwOkBox}>
              <Text style={styles.pwOkText}>{pwSuccess}</Text>
            </View>
          ) : null}
          {currentUser.has_password ? (
            <TextInput
              value={currentPw}
              onChangeText={setCurrentPw}
              placeholder="Current password"
              placeholderTextColor={NDMU_COLORS.textMuted}
              secureTextEntry
              style={styles.pwInput}
            />
          ) : null}
          <TextInput
            value={newPw}
            onChangeText={setNewPw}
            placeholder="New password (min. 8 characters)"
            placeholderTextColor={NDMU_COLORS.textMuted}
            secureTextEntry
            style={styles.pwInput}
          />
          <TextInput
            value={confirmPw}
            onChangeText={setConfirmPw}
            placeholder="Confirm new password"
            placeholderTextColor={NDMU_COLORS.textMuted}
            secureTextEntry
            style={styles.pwInput}
          />
          <Pressable
            onPress={handleChangePassword}
            disabled={pwBusy}
            style={[styles.pwBtn, pwBusy && { opacity: 0.6 }]}
          >
            {pwBusy ? (
              <ActivityIndicator color={NDMU_COLORS.white} />
            ) : (
              <Text style={styles.pwBtnText}>
                {currentUser.has_password ? 'Update Password' : 'Save Password'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : loading ? (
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
  pwCard: {
    marginHorizontal: NDMU_SPACING.md,
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.lg,
  },
  pwHeading: { color: NDMU_COLORS.primary, fontWeight: '800', fontSize: 15 },
  pwSub: { color: NDMU_COLORS.textSecondary, fontSize: 12, marginTop: 4, marginBottom: 10 },
  pwInput: {
    backgroundColor: NDMU_COLORS.background,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: NDMU_COLORS.textPrimary,
    marginTop: 8,
  },
  pwBtn: {
    marginTop: 14,
    backgroundColor: NDMU_COLORS.primary,
    paddingVertical: 12,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  pwBtnText: { color: NDMU_COLORS.white, fontWeight: '700', fontSize: 13 },
  pwErrBox: {
    backgroundColor: NDMU_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: NDMU_COLORS.dangerBorder,
    borderRadius: NDMU_RADIUS.sm,
    padding: 8,
    marginBottom: 6,
  },
  pwErrText: { color: NDMU_COLORS.dangerText, fontSize: 12, fontWeight: '600' },
  pwOkBox: {
    backgroundColor: NDMU_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.primary,
    borderRadius: NDMU_RADIUS.sm,
    padding: 8,
    marginBottom: 6,
  },
  pwOkText: { color: NDMU_COLORS.primary, fontSize: 12, fontWeight: '600' },
});
