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
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { ThemeMode, useTheme } from '../theme/ThemeContext';
import { DevUser, ListingSummary, Transaction } from '../types';

interface Props {
  authToken: string;
  currentUser: DevUser;
  onOpenListing: (listingId: string) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
  onSignOut: () => void;
}

const THEME_OPTIONS: { key: ThemeMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'system', label: 'Auto', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Light', icon: 'sunny-outline' },
  { key: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export const MyActivityScreen: React.FC<Props> = ({
  authToken,
  currentUser,
  onOpenListing,
  onNotify,
  onSignOut,
}) => {
  const { colors, mode, setMode } = useTheme();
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

  const handleChangePassword = async () => {
    setPwError(null);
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
        { current_password: currentPw || undefined, new_password: newPw },
        authToken
      );
      onNotify(res.message, 'success');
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
          <Pressable
            onPress={onSignOut}
            style={[
              styles.signOutBtn,
              { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
            ]}
          >
            <Ionicons name="log-out-outline" size={13} color={colors.dangerText} />
            <Text style={[styles.signOutText, { color: colors.dangerText }]}>Sign Out</Text>
          </Pressable>
        </View>

        {/* Appearance Selector: Auto (System) / Light / Dark */}
        <View style={[styles.themeRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.themeLabel, { color: colors.textSecondary }]}>Appearance</Text>
          <View style={styles.themePills}>
            {THEME_OPTIONS.map((opt) => {
              const active = mode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setMode(opt.key)}
                  style={[
                    styles.themePill,
                    {
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primary : colors.background,
                    },
                  ]}
                >
                  <Ionicons
                    name={opt.icon}
                    size={12}
                    color={active ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.themePillText,
                      { color: active ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.segmentRow}>
        {(
          [
            { key: 'listings', label: `Listings (${myListings.length})` },
            { key: 'meetups', label: `Meetups (${transactions.length})` },
            { key: 'security', label: 'Password' },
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
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {subTab === 'security' ? (
        <View
          style={[
            styles.pwCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.pwHeading, { color: colors.primary }]}>
            {currentUser.has_password ? 'Change Password' : 'Set Account Password'}
          </Text>
          <Text style={[styles.pwSub, { color: colors.textSecondary }]}>
            {currentUser.has_password
              ? 'Update your password for quick @ndmu.edu.ph sign-in.'
              : 'Set a password so you can sign in anytime even if email OTP is unavailable.'}
          </Text>
          {pwError ? (
            <View
              style={[
                styles.pwErrBox,
                { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
              ]}
            >
              <Text style={[styles.pwErrText, { color: colors.dangerText }]}>{pwError}</Text>
            </View>
          ) : null}
          {currentUser.has_password ? (
            <TextInput
              value={currentPw}
              onChangeText={setCurrentPw}
              placeholder="Current password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={[
                styles.pwInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
          ) : null}
          <TextInput
            value={newPw}
            onChangeText={setNewPw}
            placeholder="New password (min. 8 characters)"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.pwInput,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textPrimary,
              },
            ]}
          />
          <TextInput
            value={confirmPw}
            onChangeText={setConfirmPw}
            placeholder="Confirm new password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.pwInput,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textPrimary,
              },
            ]}
          />
          <Pressable
            onPress={handleChangePassword}
            disabled={pwBusy}
            style={[styles.pwBtn, { backgroundColor: colors.primary }, pwBusy && { opacity: 0.6 }]}
          >
            {pwBusy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.pwBtnText}>
                {currentUser.has_password ? 'Update Password' : 'Save Password'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : loading ? (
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
                  PHP {Number(item.price).toFixed(2)} • {item.condition_tag} •{' '}
                  {(item.status || 'available').toUpperCase()}
                </Text>
              </Pressable>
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
      ) : (
        <FlatList
          data={transactions}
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
                <Text style={[styles.statusText, { color: colors.primary }]}>
                  {item.status.toUpperCase()} • Buyer: {item.buyer_confirmed ? 'Confirmed' : 'Pending'} | Seller:{' '}
                  {item.seller_confirmed ? 'Confirmed' : 'Pending'}
                </Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              No scheduled campus meetups yet.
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
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontWeight: '800', fontSize: 15 },
  email: { fontSize: 11 },
  credBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
  },
  credText: { fontWeight: '800', fontSize: 12 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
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
  signOutBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
  },
  signOutText: { fontSize: 11, fontWeight: '700' },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  themeLabel: { fontSize: 12, fontWeight: '700' },
  themePills: { flexDirection: 'row', gap: 6 },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: NDMU_RADIUS.pill,
  },
  themePillText: { fontSize: 11, fontWeight: '700' },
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
    alignItems: 'center',
  },
  segmentText: { fontWeight: '700', fontSize: 12 },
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
  pwCard: {
    marginHorizontal: NDMU_SPACING.md,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.lg,
  },
  pwHeading: { fontWeight: '800', fontSize: 15 },
  pwSub: { fontSize: 12, marginTop: 4, marginBottom: 10 },
  pwInput: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginTop: 8,
  },
  pwBtn: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  pwBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  pwErrBox: { borderWidth: 1, borderRadius: NDMU_RADIUS.sm, padding: 8, marginBottom: 6 },
  pwErrText: { fontSize: 12, fontWeight: '600' },
});
