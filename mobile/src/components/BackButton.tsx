import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NDMU_COLORS } from '../theme/ndmuTheme';

interface Props {
  onPress: () => void;
}

export const BackButton: React.FC<Props> = ({ onPress }) => (
  <Pressable
    onPress={onPress}
    hitSlop={8}
    accessibilityRole="button"
    accessibilityLabel="Go back"
    style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
  >
    <Ionicons name="chevron-back" size={20} color={NDMU_COLORS.primary} />
  </Pressable>
);

const styles = StyleSheet.create({
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NDMU_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
