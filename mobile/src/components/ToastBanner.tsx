import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';

export type ToastTone = 'success' | 'info' | 'error';

export interface ToastData {
  id: number;
  message: string;
  tone: ToastTone;
}

interface Props {
  toast: ToastData | null;
  onDismiss: () => void;
  bottomOffset?: number;
}

export const ToastBanner: React.FC<Props> = ({ toast, onDismiss, bottomOffset = 66 }) => {
  const translateY = useRef(new Animated.Value(40)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toast) return;

    translateY.setValue(30);
    opacity.setValue(0);

    Animated.parallel([
      Animated.timing(translateY, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, { toValue: 24, duration: 180, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start(() => onDismiss());
    }, 3200);

    return () => clearTimeout(timer);
  }, [toast, onDismiss, translateY, opacity]);

  if (!toast) return null;

  const iconName: keyof typeof Ionicons.glyphMap =
    toast.tone === 'error'
      ? 'alert-circle'
      : toast.tone === 'info'
      ? 'information-circle'
      : 'checkmark-circle';

  const bgStyle =
    toast.tone === 'error'
      ? styles.errorBg
      : toast.tone === 'info'
      ? styles.infoBg
      : styles.successBg;

  const textColor = toast.tone === 'info' ? NDMU_COLORS.primaryDark : NDMU_COLORS.white;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        { bottom: bottomOffset, opacity, transform: [{ translateY }] },
      ]}
      pointerEvents="box-none"
    >
      <Pressable onPress={onDismiss} style={[styles.banner, bgStyle]}>
        <Ionicons name={iconName} size={18} color={textColor} />
        <Text style={[styles.text, { color: textColor }]} numberOfLines={3}>
          {toast.message}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: NDMU_SPACING.md,
    right: NDMU_SPACING.md,
    zIndex: 100,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: NDMU_RADIUS.md,
    borderWidth: 1,
  },
  successBg: {
    backgroundColor: NDMU_COLORS.primary,
    borderColor: NDMU_COLORS.goldBright,
  },
  infoBg: {
    backgroundColor: NDMU_COLORS.goldSoft,
    borderColor: NDMU_COLORS.gold,
  },
  errorBg: {
    backgroundColor: '#B91C1C',
    borderColor: '#FCA5A5',
  },
  text: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
});
