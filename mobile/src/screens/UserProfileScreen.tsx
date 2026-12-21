import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BackButton } from '../components/BackButton';
import { ListingCard } from '../components/ListingCard';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { ListingSummary, PublicUserProfile } from '../types';

interface Props {
  userId: string;
  authToken: string;
  onBack: () => void;
  onOpenListing: (listingId: string) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export const UserProfileScreen: React.FC<Props> = ({
  userId,
  authToken,
  onBack,
  onOpenListing,
  onNotify,
}) => {
  const { colors } = useTheme();
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [listings, setListings] = useState<ListingSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPublicUserProfile(userId, authToken);
      setProfile(res.profile);
      setListings(res.listings);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not load user profile.', 'error');
    } finally {
      setLoading(false);
    }
  }, [userId, authToken, onNotify]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <BackButton onPress={onBack} />
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Student Profile</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !profile ? (
        <View style={styles.center}>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            Student profile unavailable.
          </Text>
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.listing_id}
          windowSize={5}
          maxToRenderPerBatch={8}
          removeClippedSubviews={true}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View>
              <View
                style={[
                  styles.profileCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.topRow}>
                  <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                    <Ionicons name="person" size={26} color={colors.goldBright} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.textPrimary }]}>
                      {profile.full_name}
                    </Text>
                    {profile.program_course || profile.year_level ? (
                      <Text style={[styles.subMeta, { color: colors.textSecondary }]}>
                        {[profile.program_course, profile.year_level].filter(Boolean).join(' • ')}
                      </Text>
                    ) : null}
                    <View style={styles.badgeRow}>
                      <View style={[styles.verifiedChip, { backgroundColor: colors.primarySoft }]}>
                        <Ionicons name="checkmark-circle" size={13} color={colors.primary} />
                        <Text style={[styles.verifiedText, { color: colors.primary }]}>
                          Verified NDMU Student
                        </Text>
                      </View>
                      {profile.college_code ? (
                        <View style={[styles.collegeChip, { backgroundColor: colors.primary }]}>
                          <Text style={styles.collegeText}>{profile.college_code}</Text>
                        </View>
                      ) : null}
                      <View
                        style={[
                          styles.credBadge,
                          { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
                        ]}
                      >
                        <Text style={[styles.credText, { color: colors.gold }]}>
                          ★ {Number(profile.credibility_score).toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Active Listings ({listings.length})
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <ListingCard item={item} onPress={(it) => onOpenListing(it.listing_id)} />
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                This student has no active listings right now.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: NDMU_SPACING.sm,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 16, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  listContent: { paddingBottom: 28 },
  profileCard: {
    margin: NDMU_SPACING.md,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 17, fontWeight: '800' },
  subMeta: { fontSize: 12, marginTop: 2 },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
  },
  verifiedText: { fontSize: 10, fontWeight: '700' },
  collegeChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NDMU_RADIUS.pill,
  },
  collegeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  credBadge: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  credText: { fontSize: 10, fontWeight: '800' },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
    marginTop: 4,
  },
  emptyWrap: { padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 13, textAlign: 'center' },
});
