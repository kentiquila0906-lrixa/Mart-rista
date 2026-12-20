import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

interface Props {
  onPress: () => void;
  overlay?: boolean;
}

export const BackButton: React.FC<Props> = ({ onPress, overlay = false }) => {
  const { colors, isDark } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={({ pressed }) => [
        styles.btn,
        overlay
          ? styles.overlayBtn
          : { backgroundColor: colors.primarySoft },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons
        name="chevron-back"
        size={20}
        color={overlay ? '#FFFFFF' : isDark ? colors.textPrimary : colors.primary}
      />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayBtn: {
    backgroundColor: 'rgba(18, 46, 34, 0.45)',
  },
  pressed: {
    opacity: 0.75,
  },
});
