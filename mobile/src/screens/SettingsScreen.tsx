import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BackButton } from '../components/BackButton';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { ThemeMode, useTheme } from '../theme/ThemeContext';
import { DevUser } from '../types';

interface Props {
  authToken: string;
  currentUser: DevUser;
  onBack: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
  onSignOut: () => void;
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
  onNotify,
  onSignOut,
}) => {
  const { colors, mode, setMode } = useTheme();
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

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
          styles.headerBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <BackButton onPress={onBack} />
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Account Management */}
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

        {/* Password Management */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>
            {currentUser.has_password ? 'Change Password' : 'Set Account Password'}
          </Text>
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
            style={[styles.primaryBtn, { backgroundColor: colors.primary }, pwBusy && { opacity: 0.6 }]}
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
  subText: { fontSize: 12, marginBottom: 12, lineHeight: 17 },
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
