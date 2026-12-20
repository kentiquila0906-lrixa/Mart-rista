import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { ListingSummary } from '../types';

interface Props {
  item: ListingSummary;
  onPress: (item: ListingSummary) => void;
}

export const ListingCard: React.FC<Props> = React.memo(({ item, onPress }) => {
  return (
    <Pressable style={styles.card} onPress={() => onPress(item)}>
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.thumbnail} resizeMode="cover" />
      ) : (
        <View style={styles.placeholderBox}>
          <Text style={styles.placeholderCode}>{item.course_code || item.college_code || 'NDMU'}</Text>
          <Text style={styles.placeholderSub}>NDMU Campus Item</Text>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.tagRow}>
          {item.college_code ? (
            <View style={styles.collegeBadge}>
              <Text style={styles.collegeBadgeText}>{item.college_code}</Text>
            </View>
          ) : null}
          {item.course_code ? (
            <View style={styles.courseBadge}>
              <Text style={styles.courseBadgeText}>{item.course_code}</Text>
            </View>
          ) : null}
          <View style={styles.conditionBadge}>
            <Text style={styles.conditionText}>{item.condition_tag}</Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>

        <View style={styles.footerRow}>
          <Text style={styles.price}>PHP {Number(item.price).toFixed(2)}</Text>
          <View style={styles.credBadge}>
            <Text style={styles.credText}>★ {Number(item.credibility_score).toFixed(2)}</Text>
          </View>
        </View>

        {typeof item.similarity_score === 'number' ? (
          <Text style={styles.matchText}>
            Semantic match: {Math.round(item.similarity_score * 100)}%
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: NDMU_COLORS.surface,
    borderRadius: NDMU_RADIUS.md,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.md,
    overflow: 'hidden',
  },
  thumbnail: {
    width: 96,
    height: 112,
    backgroundColor: NDMU_COLORS.primarySoft,
  },
  placeholderBox: {
    width: 96,
    height: 112,
    backgroundColor: NDMU_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  placeholderCode: {
    color: NDMU_COLORS.primary,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
  },
  placeholderSub: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 10,
    marginTop: 2,
    textAlign: 'center',
  },
  body: {
    flex: 1,
    padding: NDMU_SPACING.md,
    justifyContent: 'space-between',
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 4,
  },
  collegeBadge: {
    backgroundColor: NDMU_COLORS.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  collegeBadgeText: {
    color: NDMU_COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  courseBadge: {
    backgroundColor: NDMU_COLORS.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  courseBadgeText: {
    color: NDMU_COLORS.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  conditionBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  conditionText: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  title: {
    color: NDMU_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  price: {
    color: NDMU_COLORS.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  credBadge: {
    backgroundColor: NDMU_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: NDMU_RADIUS.pill,
  },
  credText: {
    color: '#855D00',
    fontSize: 11,
    fontWeight: '700',
  },
  matchText: {
    color: NDMU_COLORS.textMuted,
    fontSize: 10,
    marginTop: 4,
  },
});
