import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { DevUser } from '../types';

interface Props {
  users: DevUser[];
  activeUser: DevUser;
  onSelectUser: (user: DevUser) => void;
}

/**
 * Temporary Phase 4 Dev User Switcher pill (toggles x-dev-user-id between seeded Buyer & Seller).
 * Removed in Phase 6 when @ndmu.edu.ph OTP + expo-secure-store JWT lock-in is implemented.
 */
export const DevUserSwitcher: React.FC<Props> = ({ users, activeUser, onSelectUser }) => {
  const studentUsers = users.filter((u) => u.role === 'student');
  if (studentUsers.length < 2) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>DEV MODE</Text>
      <View style={styles.pillRow}>
        {studentUsers.map((u, idx) => {
          const isActive = u.user_id === activeUser.user_id;
          const shortRole = idx === 0 ? 'Buyer' : 'Seller';
          const firstName = u.full_name.split(' ')[0];
          return (
            <Pressable
              key={u.user_id}
              onPress={() => onSelectUser(u)}
              style={[styles.pill, isActive && styles.pillActive]}
            >
              <Text style={[styles.pillText, isActive && styles.pillTextActive]} numberOfLines={1}>
                {firstName} ({shortRole})
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: NDMU_COLORS.primaryDark,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: 6,
  },
  label: {
    color: NDMU_COLORS.goldBright,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
    borderWidth: 1,
    borderColor: '#3B6E57',
    backgroundColor: 'transparent',
  },
  pillActive: {
    backgroundColor: NDMU_COLORS.goldBright,
    borderColor: NDMU_COLORS.goldBright,
  },
  pillText: {
    color: '#D5E5DC',
    fontSize: 11,
    fontWeight: '600',
  },
  pillTextActive: {
    color: NDMU_COLORS.primaryDark,
    fontWeight: '700',
  },
});
