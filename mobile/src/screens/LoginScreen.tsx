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
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { College, DevUser } from '../types';

interface Props {
  onAuthenticated: (token: string, user: DevUser, isNewUser: boolean) => void;
}

type AuthStep = 'welcome' | 'signup' | 'signin' | 'otp';

const NDMU_EMAIL_REGEX = /^[a-z0-9._%+-]+@ndmu\.edu\.ph$/i;
const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'] as const;
const RESEND_COOLDOWN_SECONDS = 30;

export const LoginScreen: React.FC<Props> = ({ onAuthenticated }) => {
  const [step, setStep] = useState<AuthStep>('welcome');
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');

  // Student Sign Up fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [programCourse, setProgramCourse] = useState('');
  const [yearLevel, setYearLevel] = useState<string>('1st Year');
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string | undefined>(undefined);

  // Shared Email + OTP fields
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .getColleges()
      .then((res) => setColleges(res.colleges))
      .catch(() => {});
  }, []);

  // 30-second countdown timer for Resend OTP
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const sendOtp = async (mode: 'signup' | 'signin') => {
    const cleanedEmail = email.trim().toLowerCase();
    if (!NDMU_EMAIL_REGEX.test(cleanedEmail)) {
      Alert.alert(
        'NDMU Email Required',
        'Please enter your official Notre Dame of Marbel University (@ndmu.edu.ph) email.'
      );
      return;
    }

    if (mode === 'signup') {
      if (!firstName.trim() || !lastName.trim() || !programCourse.trim()) {
        Alert.alert(
          'Complete Your Profile',
          'Please fill in your First Name, Last Name, and Course/Program before continuing.'
        );
        return;
      }
    }

    setBusy(true);
    try {
      const res = await api.requestOtp(cleanedEmail, mode);
      setEmail(cleanedEmail);
      setAuthMode(mode);
      setStep('otp');
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      Alert.alert('6-Digit OTP Sent', res.message);
    } catch (err: unknown) {
      Alert.alert('Could Not Send OTP', err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendSeconds > 0 || busy) return;
    setBusy(true);
    try {
      const res = await api.requestOtp(email.trim().toLowerCase(), authMode);
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      Alert.alert('New OTP Sent', res.message);
    } catch (err: unknown) {
      Alert.alert('Resend Failed', err instanceof Error ? err.message : 'Unable to resend OTP.');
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
      const payload =
        authMode === 'signup'
          ? {
              email: email.trim().toLowerCase(),
              otp: cleanedOtp,
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              program_course: programCourse.trim(),
              year_level: yearLevel,
              college_id: selectedCollegeId,
            }
          : {
              email: email.trim().toLowerCase(),
              otp: cleanedOtp,
            };

      const res = await api.verifyOtp(payload);
      // Show App Briefing ONLY for newly signed-up students; returning Sign In goes straight in
      const shouldShowBriefing = authMode === 'signup' || res.is_new_user;
      onAuthenticated(res.token, res.user, shouldShowBriefing);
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
        {/* Official NDMU Hero Header */}
        <View style={styles.heroCard}>
          <Text style={styles.brand}>Mart-rista</Text>
          <Text style={styles.school}>Notre Dame of Marbel University</Text>
          <View style={styles.goldTag}>
            <Text style={styles.goldTagText}>Closed-Loop @ndmu.edu.ph Marketplace</Text>
          </View>
        </View>

        {/* STEP 1: WELCOME */}
        {step === 'welcome' ? (
          <View style={styles.card}>
            <Text style={styles.heading}>Welcome, Marist Student!</Text>
            <Text style={styles.sub}>
              Buy, sell, and trade course materials and campus essentials exclusively with verified NDMU students.
            </Text>

            <View style={styles.featureList}>
              <View style={styles.featureRow}>
                <Ionicons name="shield-checkmark" size={18} color={NDMU_COLORS.primary} />
                <Text style={styles.featureText}>100% verified @ndmu.edu.ph community</Text>
              </View>
              <View style={styles.featureRow}>
                <Ionicons name="sparkles" size={18} color={NDMU_COLORS.gold} />
                <Text style={styles.featureText}>AI semantic search for books, tools & campus items</Text>
              </View>
              <View style={styles.featureRow}>
                <Ionicons name="location" size={18} color={NDMU_COLORS.primary} />
                <Text style={styles.featureText}>0% commission on-campus meetups</Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                setAuthMode('signup');
                setStep('signup');
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Sign Up</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setAuthMode('signin');
                setStep('signin');
              }}
              style={styles.outlineBtn}
            >
              <Text style={styles.outlineBtnText}>Sign In</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 2A: SIGN UP (NEW STUDENT) */}
        {step === 'signup' ? (
          <View style={styles.card}>
            <Pressable onPress={() => setStep('welcome')} style={styles.backRow}>
              <Text style={styles.backText}>← Back to Welcome</Text>
            </Pressable>

            <Text style={styles.heading}>Create Student Account</Text>
            <Text style={styles.sub}>
              Enter your NDMU student details. We'll automatically send a 6-digit OTP to verify your institutional email.
            </Text>

            <View style={styles.nameRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>First Name *</Text>
                <TextInput
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Juan"
                  placeholderTextColor={NDMU_COLORS.textMuted}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Last Name *</Text>
                <TextInput
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder="Dela Cruz"
                  placeholderTextColor={NDMU_COLORS.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.label}>Course / Program *</Text>
            <TextInput
              value={programCourse}
              onChangeText={setProgramCourse}
              placeholder="e.g. BS Computer Science, BS Nursing, BSA"
              placeholderTextColor={NDMU_COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Year Level *</Text>
            <View style={styles.chipWrap}>
              {YEAR_LEVELS.map((yr) => {
                const active = yearLevel === yr;
                return (
                  <Pressable
                    key={yr}
                    onPress={() => setYearLevel(yr)}
                    style={[styles.chip, active && styles.chipGoldActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipGoldTextActive]}>{yr}</Text>
                  </Pressable>
                );
              })}
            </View>

            {colleges.length > 0 ? (
              <>
                <Text style={styles.label}>NDMU College</Text>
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

            <Text style={styles.label}>Institutional Email (@ndmu.edu.ph) *</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="firstname.lastname@ndmu.edu.ph"
              placeholderTextColor={NDMU_COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />

            <Pressable
              onPress={() => sendOtp('signup')}
              disabled={busy}
              style={[styles.primaryBtn, busy && styles.disabled]}
            >
              {busy ? (
                <ActivityIndicator color={NDMU_COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Verify Email & Send 6-Digit OTP</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* STEP 2B: SIGN IN (RETURNING STUDENT) */}
        {step === 'signin' ? (
          <View style={styles.card}>
            <Pressable onPress={() => setStep('welcome')} style={styles.backRow}>
              <Text style={styles.backText}>← Back to Welcome</Text>
            </Pressable>

            <Text style={styles.heading}>Welcome Back</Text>
            <Text style={styles.sub}>
              Enter your registered @ndmu.edu.ph email to receive a 6-digit sign-in code.
            </Text>

            <Text style={styles.label}>Institutional Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="firstname.lastname@ndmu.edu.ph"
              placeholderTextColor={NDMU_COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />

            <Pressable
              onPress={() => sendOtp('signin')}
              disabled={busy}
              style={[styles.primaryBtn, busy && styles.disabled]}
            >
              {busy ? (
                <ActivityIndicator color={NDMU_COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Send 6-Digit Sign-In OTP</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                setAuthMode('signup');
                setStep('signup');
              }}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>New to Mart-rista? Create an account</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 3: 6-DIGIT OTP VERIFICATION + 30s RESEND */}
        {step === 'otp' ? (
          <View style={styles.card}>
            <Text style={styles.heading}>Verify Your NDMU Email</Text>
            <Text style={styles.sub}>
              We sent a 6-digit code to <Text style={styles.bold}>{email}</Text>. Enter it below to continue.
            </Text>

            <Text style={styles.label}>6-Digit Verification Code</Text>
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
                <Text style={styles.primaryBtnText}>
                  {authMode === 'signup' ? 'Verify & Complete Sign Up' : 'Verify & Sign In'}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={handleResendOtp}
              disabled={resendSeconds > 0 || busy}
              style={[styles.outlineBtn, resendSeconds > 0 && styles.disabled]}
            >
              <Text style={styles.outlineBtnText}>
                {resendSeconds > 0
                  ? `Resend new 6-digit OTP in ${resendSeconds}s`
                  : 'Didn’t receive it? Resend 6-Digit OTP'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setStep(authMode);
                setOtp('');
              }}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>Change @ndmu.edu.ph email</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: NDMU_COLORS.background },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: NDMU_SPACING.lg,
    paddingVertical: 24,
  },
  heroCard: {
    backgroundColor: NDMU_COLORS.primary,
    borderRadius: NDMU_RADIUS.lg,
    borderBottomWidth: 3,
    borderBottomColor: NDMU_COLORS.goldBright,
    padding: NDMU_SPACING.lg,
    alignItems: 'center',
    marginBottom: NDMU_SPACING.md,
  },
  brand: { color: NDMU_COLORS.white, fontSize: 25, fontWeight: '800' },
  school: { color: '#CBE3D5', fontSize: 12, marginTop: 2 },
  goldTag: {
    marginTop: 10,
    backgroundColor: NDMU_COLORS.primaryDark,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBright,
    borderRadius: NDMU_RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  goldTagText: { color: NDMU_COLORS.goldBright, fontSize: 10, fontWeight: '700' },
  card: {
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.lg,
  },
  backRow: { marginBottom: 10 },
  backText: { color: NDMU_COLORS.primary, fontSize: 12, fontWeight: '700' },
  heading: { color: NDMU_COLORS.primary, fontSize: 18, fontWeight: '800' },
  sub: { color: NDMU_COLORS.textSecondary, fontSize: 12, marginTop: 4, lineHeight: 18 },
  bold: { fontWeight: '700', color: NDMU_COLORS.textPrimary },
  featureList: { marginTop: 16, gap: 10 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { color: NDMU_COLORS.textPrimary, fontSize: 13, fontWeight: '600', flex: 1 },
  nameRow: { flexDirection: 'row', gap: 10 },
  label: {
    color: NDMU_COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 5,
  },
  input: {
    backgroundColor: NDMU_COLORS.background,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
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
  chipGoldActive: { backgroundColor: NDMU_COLORS.goldSoft, borderColor: NDMU_COLORS.gold },
  chipText: { color: NDMU_COLORS.textSecondary, fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: NDMU_COLORS.white },
  chipGoldTextActive: { color: '#855D00' },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: NDMU_COLORS.primary,
    paddingVertical: 13,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  outlineBtn: {
    marginTop: 10,
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.primary,
    paddingVertical: 12,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  outlineBtnText: { color: NDMU_COLORS.primary, fontWeight: '700', fontSize: 13 },
  disabled: { opacity: 0.55 },
  primaryBtnText: { color: NDMU_COLORS.white, fontWeight: '800', fontSize: 14 },
  secondaryBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 6 },
  secondaryBtnText: { color: NDMU_COLORS.primary, fontSize: 12, fontWeight: '700' },
});
