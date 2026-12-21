import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { BackButton } from '../components/BackButton';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { compressAndUploadImage } from '../services/cloudinary';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { ThemeMode, useTheme } from '../theme/ThemeContext';
import { DevUser } from '../types';

interface Props {
  authToken: string;
  currentUser: DevUser;
  onBack: () => void;
  onUserUpdated?: (user: DevUser) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
  onSignOut: () => void;
}

interface BlockedUserItem {
  user_id: string;
  full_name: string;
  email: string;
  college_code: string | null;
  created_at: string;
}

const THEME_OPTIONS: { key: ThemeMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'system', label: 'Auto', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Light', icon: 'sunny-outline' },
  { key: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export const SettingsScreen: React.FC<Props> = ({
  authToken,
  currentUser,
  onBack,
  onUserUpdated,
  onNotify,
  onSignOut,
}) => {
  const { colors, mode, setMode } = useTheme();
  const [pwOpen, setPwOpen] = useState(false);
  const [blocksOpen, setBlocksOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(currentUser.qr_ph_image_url || null);
  const [qrBusy, setQrBusy] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(false);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const loadBlockedUsers = useCallback(async () => {
    setLoadingBlocks(true);
    try {
      const res = await api.getBlockedUsers(authToken);
      setBlockedUsers(res.blocked_users);
    } catch {
      // Non-fatal
    } finally {
      setLoadingBlocks(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadBlockedUsers();
  }, [loadBlockedUsers]);

  const handleUnblock = async (user: BlockedUserItem) => {
    try {
      await api.unblockUser(user.user_id, authToken);
      setBlockedUsers((prev) => prev.filter((u) => u.user_id !== user.user_id));
      onNotify(`Unblocked ${user.full_name}.`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not unblock user.', 'error');
    }
  };

  const handleUploadQrPh = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      onNotify('Please allow photo access to upload your QR Ph code.', 'error');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.9,
    });
    if (picked.canceled || !picked.assets[0]?.uri) return;

    setQrBusy(true);
    try {
      const uploaded = await compressAndUploadImage(picked.assets[0].uri, authToken);
      await api.updateQrPh(uploaded, authToken);
      setQrUrl(uploaded);
      onUserUpdated?.({ ...currentUser, qr_ph_image_url: uploaded });
      onNotify('Your QR Ph code is now saved for campus meetups!', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not upload QR Ph code.', 'error');
    } finally {
      setQrBusy(false);
    }
  };

  const handleRemoveQrPh = async () => {
    setQrBusy(true);
    try {
      await api.updateQrPh(null, authToken);
      setQrUrl(null);
      onUserUpdated?.({ ...currentUser, qr_ph_image_url: null });
      onNotify('QR Ph code removed.', 'info');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not remove QR Ph code.', 'error');
    } finally {
      setQrBusy(false);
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
      setPwOpen(false);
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
          styles.headerBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <BackButton onPress={onBack} />
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Account Info */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Account</Text>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Full Name</Text>
            <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
              {currentUser.full_name}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Email</Text>
            <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
              {currentUser.email}
            </Text>
          </View>
          {currentUser.college_code ? (
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>College</Text>
              <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
                {currentUser.college_code}
              </Text>
            </View>
          ) : null}
          {currentUser.program_course || currentUser.year_level ? (
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Program</Text>
              <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
                {[currentUser.program_course, currentUser.year_level].filter(Boolean).join(' • ')}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Seller QR Ph Code (GCash / Maya P2P Settlement) */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => setQrOpen((prev) => !prev)}
            style={styles.dropdownHeader}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: colors.primary }]}>
                My QR Ph Code (GCash / Maya)
              </Text>
              <Text style={[styles.subText, { color: colors.textSecondary, marginTop: 2 }]}>
                {qrUrl
                  ? 'Active — buyers can scan your QR Ph during campus meetups.'
                  : 'Upload your personal QR Ph image for 0% commission P2P transfers.'}
              </Text>
            </View>
            <Ionicons
              name={qrOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {qrOpen ? (
            <View style={{ marginTop: 12 }}>
              {qrUrl ? (
                <Image
                  source={{ uri: qrUrl }}
                  style={{
                    width: 190,
                    height: 190,
                    borderRadius: NDMU_RADIUS.md,
                    alignSelf: 'center',
                    borderWidth: 1,
                    borderColor: colors.goldBorder,
                    marginBottom: 12,
                  }}
                  resizeMode="contain"
                />
              ) : null}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={handleUploadQrPh}
                  disabled={qrBusy}
                  style={[
                    styles.primaryBtn,
                    { flex: 1, marginTop: 0, backgroundColor: colors.primary },
                    qrBusy && { opacity: 0.55 },
                  ]}
                >
                  {qrBusy ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {qrUrl ? 'Replace QR Ph' : 'Upload QR Ph'}
                    </Text>
                  )}
                </Pressable>
                {qrUrl ? (
                  <Pressable
                    onPress={handleRemoveQrPh}
                    disabled={qrBusy}
                    style={{
                      paddingHorizontal: 14,
                      justifyContent: 'center',
                      borderRadius: NDMU_RADIUS.sm,
                      backgroundColor: colors.dangerBg,
                      borderWidth: 1,
                      borderColor: colors.dangerBorder,
                    }}
                  >
                    <Text style={{ color: colors.dangerText, fontWeight: '700', fontSize: 12 }}>
                      Remove
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>

        {/* Appearance */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Appearance</Text>
          <Text style={[styles.subText, { color: colors.textSecondary }]}>
            Choose Light, Dark, or Auto to follow your phone's system theme.
          </Text>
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
                    size={15}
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

        {/* Password Management (Collapsible Dropdown) */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => setPwOpen((prev) => !prev)}
            style={styles.dropdownHeader}
          >
            <View style={styles.dropdownLeft}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.primary} />
              <Text style={[styles.dropdownTitle, { color: colors.textPrimary }]}>
                {currentUser.has_password ? 'Change Password' : 'Set Account Password'}
              </Text>
            </View>
            <Ionicons
              name={pwOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {pwOpen ? (
            <View style={styles.dropdownBody}>
              <Text style={[styles.subText, { color: colors.textSecondary }]}>
                {currentUser.has_password
                  ? 'Update your password for quick @ndmu.edu.ph sign-in.'
                  : 'Set a password so you can sign in anytime even if email OTP is unavailable.'}
              </Text>

              {pwError ? (
                <View
                  style={[
                    styles.errBox,
                    { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
                  ]}
                >
                  <Text style={[styles.errText, { color: colors.dangerText }]}>{pwError}</Text>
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
                    styles.input,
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
                  styles.input,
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
                  styles.input,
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
                style={[
                  styles.primaryBtn,
                  { backgroundColor: colors.primary },
                  pwBusy && { opacity: 0.6 },
                ]}
              >
                {pwBusy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {currentUser.has_password ? 'Update Password' : 'Save Password'}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Blocked Users (Collapsible Dropdown) */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => {
              const next = !blocksOpen;
              setBlocksOpen(next);
              if (next) loadBlockedUsers();
            }}
            style={styles.dropdownHeader}
          >
            <View style={styles.dropdownLeft}>
              <Ionicons name="ban-outline" size={18} color={colors.dangerText} />
              <Text style={[styles.dropdownTitle, { color: colors.textPrimary }]}>
                Blocked Users ({blockedUsers.length})
              </Text>
            </View>
            <Ionicons
              name={blocksOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {blocksOpen ? (
            <View style={styles.dropdownBody}>
              {loadingBlocks ? (
                <ActivityIndicator color={colors.primary} style={{ marginVertical: 10 }} />
              ) : blockedUsers.length === 0 ? (
                <Text style={[styles.subText, { color: colors.textMuted, marginBottom: 0 }]}>
                  You haven't blocked any users.
                </Text>
              ) : (
                blockedUsers.map((u) => (
                  <View
                    key={u.user_id}
                    style={[styles.blockedRow, { borderTopColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.blockedName, { color: colors.textPrimary }]}>
                        {u.full_name}
                      </Text>
                      <Text style={[styles.blockedEmail, { color: colors.textSecondary }]}>
                        {u.email}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => handleUnblock(u)}
                      style={[
                        styles.unblockBtn,
                        { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                      ]}
                    >
                      <Text style={[styles.unblockText, { color: colors.primary }]}>Unblock</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          ) : null}
        </View>

        {/* Sign Out (Exclusive to Settings) */}
        <Pressable
          onPress={onSignOut}
          style={[
            styles.signOutBtn,
            { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
          ]}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.dangerText} />
          <Text style={[styles.signOutText, { color: colors.dangerText }]}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  content: { padding: NDMU_SPACING.md, paddingBottom: 32 },
  card: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.lg,
    marginBottom: NDMU_SPACING.md,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: 6 },
  subText: { fontSize: 12, marginBottom: 10, lineHeight: 17 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
  },
  infoLabel: { fontSize: 12, fontWeight: '600' },
  infoValue: { fontSize: 12, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  themePills: { flexDirection: 'row', gap: 8 },
  themePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    paddingVertical: 10,
    borderRadius: NDMU_RADIUS.sm,
  },
  themePillText: { fontSize: 12, fontWeight: '700' },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dropdownTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  dropdownBody: {
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginTop: 8,
  },
  errBox: { borderWidth: 1, borderRadius: NDMU_RADIUS.sm, padding: 8, marginBottom: 6 },
  errText: { fontSize: 12, fontWeight: '600' },
  primaryBtn: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  blockedName: { fontSize: 13, fontWeight: '700' },
  blockedEmail: { fontSize: 11, marginTop: 2 },
  unblockBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: NDMU_RADIUS.pill,
  },
  unblockText: { fontSize: 11, fontWeight: '700' },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    paddingVertical: 13,
    marginTop: 4,
  },
  signOutText: { fontSize: 14, fontWeight: '800' },
});
