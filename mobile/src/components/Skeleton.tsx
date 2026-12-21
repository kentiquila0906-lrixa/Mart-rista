import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';

interface BoxProps {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBox: React.FC<BoxProps> = ({
  width = '100%',
  height,
  radius = NDMU_RADIUS.sm,
  style,
}) => {
  const { isDark } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: isDark ? '#24352C' : '#E2E8E4',
          opacity,
        },
        style,
      ]}
    />
  );
};

export const CatalogSkeleton: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={styles.listPad}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <View
          key={idx}
          style={[
            styles.cardRow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <SkeletonBox width={96} height={112} radius={0} />
          <View style={styles.cardBody}>
            <View style={styles.tagRow}>
              <SkeletonBox width={46} height={18} radius={999} />
              <SkeletonBox width={58} height={18} radius={999} />
            </View>
            <SkeletonBox width="90%" height={16} style={{ marginTop: 8 }} />
            <SkeletonBox width="60%" height={14} style={{ marginTop: 6 }} />
            <View style={styles.footerRow}>
              <SkeletonBox width={84} height={16} />
              <SkeletonBox width={52} height={20} radius={999} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

export const ListingDetailSkeleton: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={[styles.detailPad, { backgroundColor: colors.background }]}>
      <SkeletonBox width="100%" height={240} radius={NDMU_RADIUS.md} />
      <View
        style={[
          styles.detailCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.tagRow}>
          <SkeletonBox width={52} height={20} radius={999} />
          <SkeletonBox width={68} height={20} radius={999} />
          <SkeletonBox width={64} height={20} radius={999} />
        </View>
        <SkeletonBox width="85%" height={22} style={{ marginTop: 12 }} />
        <SkeletonBox width={120} height={24} style={{ marginTop: 10 }} />
        <SkeletonBox width="100%" height={14} style={{ marginTop: 14 }} />
        <SkeletonBox width="92%" height={14} style={{ marginTop: 6 }} />
        <SkeletonBox width="70%" height={14} style={{ marginTop: 6 }} />
        <SkeletonBox width="100%" height={44} style={{ marginTop: 20 }} />
      </View>
    </View>
  );
};

export const ChatsListSkeleton: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={styles.listPad}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <View
          key={idx}
          style={[
            styles.chatRow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <SkeletonBox width={48} height={48} radius={24} />
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonBox width="72%" height={14} />
            <SkeletonBox width="55%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
};

export const ProfileSkeleton: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={[styles.detailPad, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.detailCard,
          { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 0 },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <SkeletonBox width={54} height={54} radius={27} />
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonBox width="65%" height={18} />
            <SkeletonBox width="45%" height={12} />
          </View>
        </View>
      </View>
      <View style={{ marginTop: 14 }}>
        <CatalogSkeleton />
      </View>
    </View>
  );
};

export const ActivityListSkeleton: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View style={styles.listPad}>
      {[0, 1, 2, 3].map((idx) => (
        <View
          key={idx}
          style={[
            styles.chatRow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonBox width="70%" height={15} />
            <SkeletonBox width="50%" height={12} />
          </View>
          <SkeletonBox width={34} height={34} radius={8} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  listPad: { paddingHorizontal: NDMU_SPACING.md, paddingTop: NDMU_SPACING.sm },
  detailPad: { flex: 1, padding: NDMU_SPACING.md },
  cardRow: {
    flexDirection: 'row',
    borderRadius: NDMU_RADIUS.md,
    borderWidth: 1,
    marginBottom: NDMU_SPACING.md,
    overflow: 'hidden',
  },
  cardBody: { flex: 1, padding: NDMU_SPACING.sm, justifyContent: 'space-between' },
  tagRow: { flexDirection: 'row', gap: 6 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  detailCard: {
    marginTop: NDMU_SPACING.md,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
  },
});
