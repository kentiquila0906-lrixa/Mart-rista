import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Keyboard,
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
import { BackButton } from '../components/BackButton';
import { api } from '../services/api';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { College, DevUser } from '../types';

interface Props {
  onAuthenticated: (token: string, user: DevUser, isNewUser: boolean) => void;
}

type AuthStep = 'welcome' | 'signup' | 'signin' | 'otp';

interface FieldErrors {
  fullName?: string;
  programCourse?: string;
  college?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  otp?: string;
}

const NDMU_EMAIL_REGEX = /^[a-z0-9._%+-]+@ndmu\.edu\.ph$/i;
const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'] as const;
const RESEND_COOLDOWN_SECONDS = 30;

export const LoginScreen: React.FC<Props> = ({ onAuthenticated }) => {
  const [step, setStep] = useState<AuthStep>('welcome');
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [signInMethod, setSignInMethod] = useState<'password' | 'otp'>('password');

  // Student Sign Up fields
  const [fullName, setFullName] = useState('');
  const [programCourse, setProgramCourse] = useState('');
  const [yearLevel, setYearLevel] = useState<string>('1st Year');
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string | undefined>(undefined);
  const [yearDropdownOpen, setYearDropdownOpen] = useState(false);
  const [collegeDropdownOpen, setCollegeDropdownOpen] = useState(false);

  // Shared Email + Password + OTP fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  // Inline validation & feedback
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (step === 'welcome') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      resetMessages();
      if (step === 'otp') {
        setStep(authMode);
        setOtp('');
      } else {
        setStep('welcome');
      }
      return true;
    });
    return () => sub.remove();
  }, [step, authMode]);

  useEffect(() => {
    api
      .getColleges()
      .then((res) => setColleges(res.colleges))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const clearError = (key: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (formError) setFormError(null);
  };

  const resetMessages = () => {
    setFieldErrors({});
    setFormError(null);
    setInfoBanner(null);
  };

  const validateSignupFields = (): FieldErrors => {
    const cleanedEmail = email.trim().toLowerCase();
    const errors: FieldErrors = {};

    if (!fullName.trim()) errors.fullName = 'Please enter your full name.';
    if (!programCourse.trim()) errors.programCourse = 'Please enter your course or program.';
    if (colleges.length > 0 && !selectedCollegeId) {
      errors.college = 'Please select your NDMU college.';
    }
    if (!cleanedEmail) {
      errors.email = 'Please enter your @ndmu.edu.ph email address.';
    } else if (!NDMU_EMAIL_REGEX.test(cleanedEmail)) {
      errors.email = 'Must be an official @ndmu.edu.ph email address.';
    }
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return errors;
  };

  const sendOtp = async (mode: 'signup' | 'signin') => {
    const cleanedEmail = email.trim().toLowerCase();
    let errors: FieldErrors = {};

    if (mode === 'signup') {
      errors = validateSignupFields();
    } else {
      if (!cleanedEmail) {
        errors.email = 'Please enter your @ndmu.edu.ph email address.';
      } else if (!NDMU_EMAIL_REGEX.test(cleanedEmail)) {
        errors.email = 'Must be an official @ndmu.edu.ph email address.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(null);
      return;
    }

    setBusy(true);
    setFieldErrors({});
    setFormError(null);
    setInfoBanner(null);

    try {
      const res = await api.requestOtp(cleanedEmail, mode);
      setEmail(cleanedEmail);
      setAuthMode(mode);
      setStep('otp');
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      setInfoBanner(res.message);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleManualVerificationFallback = async () => {
    const errors = validateSignupFields();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setStep('signup');
      return;
    }

    setBusy(true);
    setFormError(null);
    setInfoBanner(null);
    try {
      const res = await api.signupManual({
        email: email.trim().toLowerCase(),
        password,
        full_name: fullName.trim(),
        program_course: programCourse.trim(),
        year_level: yearLevel,
        college_id: selectedCollegeId,
      });
      setStep('signin');
      setSignInMethod('password');
      setInfoBanner(res.message);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not submit manual verification.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSignIn = async () => {
    const cleanedEmail = email.trim().toLowerCase();
    const errors: FieldErrors = {};
    if (!cleanedEmail) {
      errors.email = 'Please enter your @ndmu.edu.ph email address.';
    } else if (!NDMU_EMAIL_REGEX.test(cleanedEmail)) {
      errors.email = 'Must be an official @ndmu.edu.ph email address.';
    }
    if (password.length < 8) {
      errors.password = 'Enter your password (at least 8 characters).';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(null);
      return;
    }

    setBusy(true);
    setFieldErrors({});
    setFormError(null);
    try {
      const res = await api.loginWithPassword(cleanedEmail, password);
      onAuthenticated(res.token, res.user, false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendSeconds > 0 || busy) return;
    setBusy(true);
    setFormError(null);
    try {
      const res = await api.requestOtp(email.trim().toLowerCase(), authMode);
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      setInfoBanner(res.message);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to resend OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanedOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setFieldErrors({ otp: 'Enter the 6-digit numeric code sent to your @ndmu.edu.ph email.' });
      return;
    }

    setBusy(true);
    setFieldErrors({});
    setFormError(null);
    try {
      const payload =
        authMode === 'signup'
          ? {
              email: email.trim().toLowerCase(),
              otp: cleanedOtp,
              full_name: fullName.trim(),
              program_course: programCourse.trim(),
              year_level: yearLevel,
              college_id: selectedCollegeId,
              password,
            }
          : {
              email: email.trim().toLowerCase(),
              otp: cleanedOtp,
            };

      const res = await api.verifyOtp(payload);
      const shouldShowBriefing = authMode === 'signup' || res.is_new_user;
      onAuthenticated(res.token, res.user, shouldShowBriefing);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Invalid or expired OTP.');
    } finally {
      setBusy(false);
    }
  };

  const selectedCollege = colleges.find((c) => c.college_id === selectedCollegeId);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          keyboardHeight > 0 && {
            justifyContent: 'flex-start',
            paddingBottom: keyboardHeight + 48,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        {/* Official NDMU Hero Header */}
        <View style={[styles.heroCard, keyboardHeight > 0 && styles.heroCardCompact]}>
          <Image
            source={require('../../assets/icon.png')}
            style={[styles.heroLogo, keyboardHeight > 0 && styles.heroLogoCompact]}
            resizeMode="cover"
          />
          <Text style={styles.brand}>Mart-rista</Text>
          <Text style={styles.school}>Notre Dame of Marbel University</Text>
          {keyboardHeight === 0 ? (
            <View style={styles.goldTag}>
              <Text style={styles.goldTagText}>Closed-Loop @ndmu.edu.ph Marketplace</Text>
            </View>
          ) : null}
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
                resetMessages();
                setAuthMode('signup');
                setStep('signup');
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Sign Up</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                resetMessages();
                setAuthMode('signin');
                setStep('signin');
              }}
              style={styles.outlineBtn}
            >
              <Text style={styles.outlineBtnText}>Sign In</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 2A: SIGN UP */}
        {step === 'signup' ? (
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <BackButton
                onPress={() => {
                  resetMessages();
                  setStep('welcome');
                }}
              />
              <Text style={styles.heading}>Create Student Account</Text>
            </View>
            <Text style={styles.sub}>
              Enter your NDMU student details and set a password. We'll send a 6-digit OTP to verify your institutional email.
            </Text>

            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={fullName}
              onChangeText={(val) => {
                setFullName(val);
                clearError('fullName');
              }}
              placeholder="e.g. Juan M. Dela Cruz Jr."
              placeholderTextColor={NDMU_COLORS.textMuted}
              style={[styles.input, fieldErrors.fullName && styles.inputError]}
            />
            {fieldErrors.fullName ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.fullName}</Text>
            ) : null}

            <Text style={styles.label}>Course / Program</Text>
            <TextInput
              value={programCourse}
              onChangeText={(val) => {
                setProgramCourse(val);
                clearError('programCourse');
              }}
              placeholder="e.g. BS Computer Science, BS Nursing, BSA"
              placeholderTextColor={NDMU_COLORS.textMuted}
              style={[styles.input, fieldErrors.programCourse && styles.inputError]}
            />
            {fieldErrors.programCourse ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.programCourse}</Text>
            ) : null}

            <Text style={styles.label}>Year Level</Text>
            <Pressable
              onPress={() => {
                setYearDropdownOpen((prev) => !prev);
                setCollegeDropdownOpen(false);
              }}
              style={styles.dropdownTrigger}
            >
              <Text style={styles.dropdownValue}>{yearLevel}</Text>
              <Ionicons
                name={yearDropdownOpen ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={NDMU_COLORS.textSecondary}
              />
            </Pressable>
            {yearDropdownOpen ? (
              <View style={styles.dropdownMenu}>
                {YEAR_LEVELS.map((yr) => {
                  const active = yearLevel === yr;
                  return (
                    <Pressable
                      key={yr}
                      onPress={() => {
                        setYearLevel(yr);
                        setYearDropdownOpen(false);
                      }}
                      style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                    >
                      <Text style={[styles.dropdownItemText, active && styles.dropdownItemTextActive]}>
                        {yr}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {colleges.length > 0 ? (
              <>
                <Text style={styles.label}>NDMU College</Text>
                <Pressable
                  onPress={() => {
                    setCollegeDropdownOpen((prev) => !prev);
                    setYearDropdownOpen(false);
                  }}
                  style={[styles.dropdownTrigger, fieldErrors.college && styles.inputError]}
                >
                  <Text
                    style={selectedCollege ? styles.dropdownValue : styles.dropdownPlaceholder}
                    numberOfLines={1}
                  >
                    {selectedCollege
                      ? `${selectedCollege.college_code} — ${selectedCollege.college_name}`
                      : 'Select your NDMU College'}
                  </Text>
                  <Ionicons
                    name={collegeDropdownOpen ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={fieldErrors.college ? NDMU_COLORS.dangerBorder : NDMU_COLORS.textSecondary}
                  />
                </Pressable>
                {fieldErrors.college ? (
                  <Text style={styles.fieldErrorText}>{fieldErrors.college}</Text>
                ) : null}
                {collegeDropdownOpen ? (
                  <View style={styles.dropdownMenu}>
                    {colleges.map((c) => {
                      const active = selectedCollegeId === c.college_id;
                      return (
                        <Pressable
                          key={c.college_id}
                          onPress={() => {
                            setSelectedCollegeId(c.college_id);
                            setCollegeDropdownOpen(false);
                            clearError('college');
                          }}
                          style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                        >
                          <Text
                            style={[
                              styles.dropdownItemText,
                              active && styles.dropdownItemTextActive,
                            ]}
                          >
                            {c.college_code} — {c.college_name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </>
            ) : null}

            <Text style={styles.label}>Institutional Email (@ndmu.edu.ph)</Text>
            <TextInput
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                clearError('email');
              }}
              placeholder="firstname.lastname@ndmu.edu.ph"
              placeholderTextColor={NDMU_COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, fieldErrors.email && styles.inputError]}
            />
            {fieldErrors.email ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.email}</Text>
            ) : null}

            <Text style={styles.label}>Password (min. 8 characters)</Text>
            <View style={[styles.passwordWrap, fieldErrors.password && styles.inputError]}>
              <TextInput
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  clearError('password');
                }}
                placeholder="Create a strong password"
                placeholderTextColor={NDMU_COLORS.textMuted}
                secureTextEntry={!showPassword}
                style={styles.passwordInput}
              />
              <Pressable onPress={() => setShowPassword((s) => !s)} hitSlop={8}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={NDMU_COLORS.textSecondary}
                />
              </Pressable>
            </View>
            {fieldErrors.password ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.password}</Text>
            ) : null}

            <Text style={styles.label}>Confirm Password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={(val) => {
                setConfirmPassword(val);
                clearError('confirmPassword');
              }}
              placeholder="Re-enter your password"
              placeholderTextColor={NDMU_COLORS.textMuted}
              secureTextEntry={!showPassword}
              style={[styles.input, fieldErrors.confirmPassword && styles.inputError]}
            />
            {fieldErrors.confirmPassword ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.confirmPassword}</Text>
            ) : null}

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

            <Pressable
              onPress={handleManualVerificationFallback}
              disabled={busy}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>
                OTP not working? Request OSAS Manual Verification
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 2B: SIGN IN (Password OR 6-Digit OTP) */}
        {step === 'signin' ? (
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <BackButton
                onPress={() => {
                  resetMessages();
                  setStep('welcome');
                }}
              />
              <Text style={styles.heading}>Welcome Back</Text>
            </View>
            <Text style={styles.sub}>Sign in with your @ndmu.edu.ph password or a 6-digit email OTP.</Text>

            <View style={styles.modeRow}>
              <Pressable
                onPress={() => {
                  resetMessages();
                  setSignInMethod('password');
                }}
                style={[styles.modeBtn, signInMethod === 'password' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, signInMethod === 'password' && styles.modeTextActive]}>
                  Password
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  resetMessages();
                  setSignInMethod('otp');
                }}
                style={[styles.modeBtn, signInMethod === 'otp' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, signInMethod === 'otp' && styles.modeTextActive]}>
                  6-Digit OTP
                </Text>
              </Pressable>
            </View>

            {infoBanner ? (
              <View style={styles.infoBanner}>
                <Text style={styles.infoBannerText}>{infoBanner}</Text>
              </View>
            ) : null}

            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Institutional Email</Text>
            <TextInput
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                clearError('email');
              }}
              placeholder="firstname.lastname@ndmu.edu.ph"
              placeholderTextColor={NDMU_COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, fieldErrors.email && styles.inputError]}
            />
            {fieldErrors.email ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.email}</Text>
            ) : null}

            {signInMethod === 'password' ? (
              <>
                <Text style={styles.label}>Password</Text>
                <View style={[styles.passwordWrap, fieldErrors.password && styles.inputError]}>
                  <TextInput
                    value={password}
                    onChangeText={(val) => {
                      setPassword(val);
                      clearError('password');
                    }}
                    placeholder="Enter your password"
                    placeholderTextColor={NDMU_COLORS.textMuted}
                    secureTextEntry={!showPassword}
                    style={styles.passwordInput}
                  />
                  <Pressable onPress={() => setShowPassword((s) => !s)} hitSlop={8}>
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={NDMU_COLORS.textSecondary}
                    />
                  </Pressable>
                </View>
                {fieldErrors.password ? (
                  <Text style={styles.fieldErrorText}>{fieldErrors.password}</Text>
                ) : null}

                <Pressable
                  onPress={handlePasswordSignIn}
                  disabled={busy}
                  style={[styles.primaryBtn, busy && styles.disabled]}
                >
                  {busy ? (
                    <ActivityIndicator color={NDMU_COLORS.white} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Sign In</Text>
                  )}
                </Pressable>
              </>
            ) : (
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
            )}

            <Pressable
              onPress={() => {
                resetMessages();
                setAuthMode('signup');
                setStep('signup');
              }}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>New to Mart-rista? Create an account</Text>
            </Pressable>
          </View>
        ) : null}

        {/* STEP 3: 6-DIGIT OTP VERIFICATION + 30s RESEND + OSAS FALLBACK */}
        {step === 'otp' ? (
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <BackButton
                onPress={() => {
                  resetMessages();
                  setStep(authMode);
                  setOtp('');
                }}
              />
              <Text style={styles.heading}>Verify Your NDMU Email</Text>
            </View>
            <Text style={styles.sub}>
              We sent a 6-digit code to <Text style={styles.bold}>{email}</Text>. Enter it below to continue.
            </Text>

            {infoBanner ? (
              <View style={styles.infoBanner}>
                <Text style={styles.infoBannerText}>{infoBanner}</Text>
              </View>
            ) : null}

            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>6-Digit Verification Code</Text>
            <TextInput
              value={otp}
              onChangeText={(val) => {
                setOtp(val);
                clearError('otp');
              }}
              placeholder="123456"
              placeholderTextColor={NDMU_COLORS.textMuted}
              keyboardType="number-pad"
              maxLength={6}
              style={[styles.input, styles.otpInput, fieldErrors.otp && styles.inputError]}
            />
            {fieldErrors.otp ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.otp}</Text>
            ) : null}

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

            {authMode === 'signup' ? (
              <Pressable
                onPress={handleManualVerificationFallback}
                disabled={busy}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>
                  Still no OTP? Request OSAS Manual Verification
                </Text>
              </Pressable>
            ) : null}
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
  heroCardCompact: {
    paddingVertical: 12,
    marginBottom: 10,
  },
  heroLogo: {
    width: 68,
    height: 68,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: NDMU_COLORS.goldBright,
    marginBottom: 8,
  },
  heroLogoCompact: {
    width: 44,
    height: 44,
    borderRadius: 11,
    marginBottom: 4,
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  heading: { color: NDMU_COLORS.primary, fontSize: 18, fontWeight: '800', flex: 1 },
  sub: { color: NDMU_COLORS.textSecondary, fontSize: 12, marginTop: 4, lineHeight: 18 },
  bold: { fontWeight: '700', color: NDMU_COLORS.textPrimary },
  featureList: { marginTop: 16, gap: 10 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { color: NDMU_COLORS.textPrimary, fontSize: 13, fontWeight: '600', flex: 1 },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: NDMU_RADIUS.sm,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    backgroundColor: NDMU_COLORS.background,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: NDMU_COLORS.primary,
    borderColor: NDMU_COLORS.primary,
  },
  modeText: { color: NDMU_COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  modeTextActive: { color: NDMU_COLORS.white },
  errorBanner: {
    marginTop: 12,
    backgroundColor: NDMU_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: NDMU_COLORS.dangerBorder,
    borderRadius: NDMU_RADIUS.sm,
    padding: 10,
  },
  errorBannerText: { color: NDMU_COLORS.dangerText, fontSize: 12, fontWeight: '600' },
  infoBanner: {
    marginTop: 12,
    backgroundColor: NDMU_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.primary,
    borderRadius: NDMU_RADIUS.sm,
    padding: 10,
  },
  infoBannerText: { color: NDMU_COLORS.primary, fontSize: 12, fontWeight: '600' },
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
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NDMU_COLORS.background,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    color: NDMU_COLORS.textPrimary,
  },
  inputError: {
    borderColor: NDMU_COLORS.dangerBorder,
    backgroundColor: NDMU_COLORS.dangerBg,
  },
  fieldErrorText: {
    color: NDMU_COLORS.dangerText,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  otpInput: {
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 8,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: NDMU_COLORS.background,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownValue: {
    flex: 1,
    fontSize: 13,
    color: NDMU_COLORS.textPrimary,
    fontWeight: '600',
  },
  dropdownPlaceholder: {
    flex: 1,
    fontSize: 13,
    color: NDMU_COLORS.textMuted,
  },
  dropdownMenu: {
    marginTop: 4,
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: NDMU_COLORS.background,
  },
  dropdownItemActive: {
    backgroundColor: NDMU_COLORS.primarySoft,
  },
  dropdownItemText: {
    fontSize: 12,
    color: NDMU_COLORS.textPrimary,
  },
  dropdownItemTextActive: {
    color: NDMU_COLORS.primary,
    fontWeight: '700',
  },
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
  secondaryBtnText: { color: NDMU_COLORS.primary, fontSize: 12, fontWeight: '700', textAlign: 'center' },
});
