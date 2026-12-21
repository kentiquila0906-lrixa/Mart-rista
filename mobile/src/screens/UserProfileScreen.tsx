import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BackButton } from '../components/BackButton';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { ListingCard } from '../components/ListingCard';
import { FadeInView, ProfileSkeleton } from '../components/Skeleton';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { ListingSummary, PublicReview, PublicUserProfile } from '../types';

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
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [activeTab, setActiveTab] = useState<'listings' | 'reviews'>('listings');
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPublicUserProfile(userId, authToken);
      setProfile(res.profile);
      setListings(res.listings);
      setReviews(res.reviews || []);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not load user profile.', 'error');
    } finally {
      setLoading(false);
    }
  }, [userId, authToken, onNotify]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const headerSection = profile ? (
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
            <Text style={[styles.name, { color: colors.textPrimary }]}>{profile.full_name}</Text>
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

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setActiveTab('listings')}
          style={[
            styles.segmentBtn,
            {
              backgroundColor: activeTab === 'listings' ? colors.primary : colors.surface,
              borderColor: activeTab === 'listings' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: activeTab === 'listings' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Listings ({listings.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('reviews')}
          style={[
            styles.segmentBtn,
            {
              backgroundColor: activeTab === 'reviews' ? colors.primary : colors.surface,
              borderColor: activeTab === 'reviews' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: activeTab === 'reviews' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Reviews ({reviews.length})
          </Text>
        </Pressable>
      </View>
    </View>
  ) : null;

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
        <ProfileSkeleton />
      ) : !profile ? (
        <View style={styles.center}>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            Student profile unavailable.
          </Text>
        </View>
      ) : activeTab === 'listings' ? (
        <FadeInView>
          <FlatList
            data={listings}
            keyExtractor={(item) => item.listing_id}
            windowSize={5}
            maxToRenderPerBatch={8}
            removeClippedSubviews={true}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={headerSection ?? undefined}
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
        </FadeInView>
      ) : (
        <FadeInView>
          <FlatList
            data={reviews}
            keyExtractor={(item) => item.rating_id}
            windowSize={5}
            maxToRenderPerBatch={8}
            removeClippedSubviews={true}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={headerSection ?? undefined}
            renderItem={({ item }) => (
              <View
                style={[
                  styles.reviewCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.reviewTop}>
                  <Text style={[styles.reviewerName, { color: colors.textPrimary }]}>
                    {item.reviewer_name}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {item.is_followup ? (
                      <View style={[styles.followupChip, { backgroundColor: colors.primarySoft }]}>
                        <Text style={[styles.followupText, { color: colors.primary }]}>Follow-Up</Text>
                      </View>
                    ) : null}
                    <Text style={[styles.reviewScore, { color: colors.gold }]}>★ {item.score}.0</Text>
                  </View>
                </View>
                <Text style={[styles.reviewItemTitle, { color: colors.textMuted }]}>
                  Item: {item.listing_title}
                </Text>
                {item.comment ? (
                  <Text style={[styles.reviewComment, { color: colors.textSecondary }]}>
                    {item.comment}
                  </Text>
                ) : null}
                {item.image_urls && item.image_urls.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginTop: 8 }}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {item.image_urls.map((uri, idx) => (
                      <Pressable
                        key={`${uri}-${idx}`}
                        onPress={() => {
                          setViewerImages(item.image_urls);
                          setViewerIndex(idx);
                        }}
                      >
                        <Image source={{ uri }} style={styles.reviewThumb} resizeMode="cover" />
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  No peer reviews yet.
                </Text>
              </View>
            }
          />
        </FadeInView>
      )}

      <ImageViewerModal
        visible={viewerImages.length > 0}
        images={viewerImages}
        initialIndex={viewerIndex}
        onClose={() => setViewerImages([])}
      />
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
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.md,
  },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  segmentText: { fontSize: 12, fontWeight: '700' },
  reviewCard: {
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    padding: NDMU_SPACING.md,
  },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewerName: { fontSize: 13, fontWeight: '800' },
  followupChip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  followupText: { fontSize: 10, fontWeight: '700' },
  reviewScore: { fontSize: 13, fontWeight: '800' },
  reviewItemTitle: { fontSize: 11, marginTop: 2 },
  reviewComment: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  reviewThumb: { width: 72, height: 72, borderRadius: 8 },
  emptyWrap: { padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 13, textAlign: 'center' },
});
