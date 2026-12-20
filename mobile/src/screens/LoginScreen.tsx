import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { api } from '../services/api';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { College, DevUser } from '../types';

interface Props {
  onAuthenticated: (token: string, user: DevUser) => void;
}

const NDMU_EMAIL_REGEX = /^[a-z0-9._%+-]+@ndmu\.edu\.ph$/i;

export const LoginScreen: React.FC<Props> = ({ onAuthenticated }) => {
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .getColleges()
      .then((res) => setColleges(res.colleges))
      .catch(() => {});
  }, []);

  const handleRequestOtp = async () => {
    const cleaned = email.trim().toLowerCase();
    if (!NDMU_EMAIL_REGEX.test(cleaned)) {
      Alert.alert(
        'NDMU Email Required',
        'Mart-rista is a closed-loop campus marketplace. Please use your official @ndmu.edu.ph email.'
      );
      return;
    }

    setBusy(true);
    try {
      const res = await api.requestOtp(cleaned);
      setEmail(cleaned);
      setStep('otp');
      Alert.alert('Verification Code Sent', res.message);
    } catch (err: unknown) {
      Alert.alert('Request Failed', err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanedOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      Alert.alert('Invalid Code', 'Enter the 6-digit numeric code sent to your @ndmu.edu.ph email.');
      return;
    }

    setBusy(true);
    try {
      const res = await api.verifyOtp({
        email: email.trim().toLowerCase(),
        otp: cleanedOtp,
        full_name: fullName.trim() || undefined,
        college_id: selectedCollegeId,
      });
      onAuthenticated(res.token, res.user);
    } catch (err: unknown) {
      Alert.alert('Verification Failed', err instanceof Error ? err.message : 'Invalid or expired OTP.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroCard}>
          <Text style={styles.brand}>Mart-rista</Text>
          <Text style={styles.school}>Notre Dame of Marbel University</Text>
          <View style={styles.goldTag}>
            <Text style={styles.goldTagText}>Closed-Loop @ndmu.edu.ph Access</Text>
          </View>
        </View>

        <View style={styles.card}>
          {step === 'email' ? (
            <>
              <Text style={styles.heading}>Student Sign In</Text>
              <Text style={styles.sub}>
                Enter your official NDMU email address to receive a 6-digit One-Time Password.
              </Text>

              <Text style={styles.label}>Official NDMU Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="firstname.lastname@ndmu.edu.ph"
                placeholderTextColor={NDMU_COLORS.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />

              <Text style={styles.label}>Full Name (First-time students, optional)</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g. Juan Dela Cruz"
                placeholderTextColor={NDMU_COLORS.textMuted}
                style={styles.input}
              />

              {colleges.length > 0 ? (
                <>
                  <Text style={styles.label}>NDMU College (Optional)</Text>
                  <View style={styles.chipWrap}>
                    {colleges.map((c) => {
                      const active = selectedCollegeId === c.college_id;
                      return (
                        <Pressable
                          key={c.college_id}
                          onPress={() => setSelectedCollegeId(active ? undefined : c.college_id)}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {c.college_code}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              <Pressable
                onPress={handleRequestOtp}
                disabled={busy}
                style={[styles.primaryBtn, busy && styles.disabled]}
              >
                {busy ? (
                  <ActivityIndicator color={NDMU_COLORS.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Send 6-Digit OTP</Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.heading}>Enter Verification Code</Text>
              <Text style={styles.sub}>
                We emailed a 6-digit code to <Text style={styles.bold}>{email}</Text>. It expires in 10 minutes.
              </Text>

              <Text style={styles.label}>6-Digit OTP</Text>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="123456"
                placeholderTextColor={NDMU_COLORS.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                style={[styles.input, styles.otpInput]}
              />

              <Pressable
                onPress={handleVerifyOtp}
                disabled={busy}
                style={[styles.primaryBtn, busy && styles.disabled]}
              >
                {busy ? (
                  <ActivityIndicator color={NDMU_COLORS.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Verify & Enter Marketplace</Text>
                )}
              </Pressable>

              <Pressable
                onPress={() => {
                  setStep('email');
                  setOtp('');
                }}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Use a different @ndmu.edu.ph email</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: NDMU_COLORS.background },
  scrollContent: { padding: NDMU_SPACING.lg, paddingTop: 32 },
  heroCard: {
    backgroundColor: NDMU_COLORS.primary,
    borderRadius: NDMU_RADIUS.lg,
    borderBottomWidth: 3,
    borderBottomColor: NDMU_COLORS.goldBright,
    padding: NDMU_SPACING.xl,
    alignItems: 'center',
    marginBottom: NDMU_SPACING.lg,
  },
  brand: { color: NDMU_COLORS.white, fontSize: 26, fontWeight: '800' },
  school: { color: '#CBE3D5', fontSize: 12, marginTop: 4 },
  goldTag: {
    marginTop: 12,
    backgroundColor: NDMU_COLORS.primaryDark,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBright,
    borderRadius: NDMU_RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  goldTagText: { color: NDMU_COLORS.goldBright, fontSize: 11, fontWeight: '700' },
  card: {
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.lg,
  },
  heading: { color: NDMU_COLORS.primary, fontSize: 18, fontWeight: '800' },
  sub: { color: NDMU_COLORS.textSecondary, fontSize: 12, marginTop: 4, lineHeight: 18 },
  bold: { fontWeight: '700', color: NDMU_COLORS.textPrimary },
  label: {
    color: NDMU_COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    backgroundColor: NDMU_COLORS.background,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: NDMU_COLORS.textPrimary,
  },
  otpInput: {
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 8,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NDMU_RADIUS.pill,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    backgroundColor: NDMU_COLORS.surface,
  },
  chipActive: { backgroundColor: NDMU_COLORS.primary, borderColor: NDMU_COLORS.primary },
  chipText: { color: NDMU_COLORS.textSecondary, fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: NDMU_COLORS.white },
  primaryBtn: {
    marginTop: 20,
    backgroundColor: NDMU_COLORS.primary,
    paddingVertical: 13,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  disabled: { opacity: 0.6 },
  primaryBtnText: { color: NDMU_COLORS.white, fontWeight: '800', fontSize: 14 },
  secondaryBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 8 },
  secondaryBtnText: { color: NDMU_COLORS.primary, fontSize: 12, fontWeight: '700' },
});
