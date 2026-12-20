import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NDMU_COLORS } from '../theme/ndmuTheme';

interface Props {
  onPress: () => void;
  overlay?: boolean;
}

export const BackButton: React.FC<Props> = ({ onPress, overlay = false }) => (
  <Pressable
    onPress={onPress}
    hitSlop={8}
    accessibilityRole="button"
    accessibilityLabel="Go back"
    style={({ pressed }) => [
      styles.btn,
      overlay ? styles.overlayBtn : styles.solidBtn,
      pressed && styles.pressed,
    ]}
  >
    <Ionicons
      name="chevron-back"
      size={20}
      color={overlay ? NDMU_COLORS.white : NDMU_COLORS.primary}
    />
  </Pressable>
);

const styles = StyleSheet.create({
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidBtn: {
    backgroundColor: NDMU_COLORS.primarySoft,
  },
  // Translucent background so it doesn't block the photo, while the chevron icon stays 100% opaque
  overlayBtn: {
    backgroundColor: 'rgba(18, 46, 34, 0.45)',
  },
  pressed: {
    opacity: 0.75,
  },
});
