import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { BackButton } from '../components/BackButton';
import { CampusMapCard } from '../components/CampusMapCard';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { FadeInView, ListingDetailSkeleton } from '../components/Skeleton';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { compressAndUploadImage } from '../services/cloudinary';
import {
  MEETUP_ZONES,
  NDMU_COLORS,
  NDMU_RADIUS,
  NDMU_SPACING,
  PAYMENT_MODES,
} from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { ChatRoom, ListingDetail, MeetupZone, PaymentMode, Transaction } from '../types';

interface Props {
  listingId: string;
  authToken: string;
  currentUserId: string;
  isOffline: boolean;
  onBack: () => void;
  onOpenChat: (room: ChatRoom, listingTitle: string) => void;
  onOpenUserProfile?: (userId: string) => void;
  onEditListing?: (listing: ListingDetail) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export const ListingDetailScreen: React.FC<Props> = ({
  listingId,
  authToken,
  currentUserId,
  isOffline,
  onBack,
  onOpenChat,
  onOpenUserProfile,
  onEditListing,
  onNotify,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [activeTx, setActiveTx] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [meetupZone, setMeetupZone] = useState<MeetupZone>('Main Gate - Alunan Ave');
  const [isCustomZone, setIsCustomZone] = useState(false);
  const [customZoneText, setCustomZoneText] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash on Meetup');
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerInitialIndex, setViewerInitialIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  const heroWidth = Dimensions.get('window').width - NDMU_SPACING.md * 2;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [detailRes, txRes] = await Promise.all([
        api.getListingDetail(listingId, authToken),
        api.getTransactions(authToken),
      ]);
      setListing(detailRes.listing);
      const foundTx = txRes.transactions.find(
        (t) => t.listing_id === listingId && t.status !== 'cancelled'
      );
      setActiveTx(foundTx || null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load listing.', 'error');
    } finally {
      setLoading(false);
    }
  }, [listingId, authToken, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const sub = Keyboard.addListener(showEvt, () => {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    });
    return () => sub.remove();
  }, []);

  const handleStartChat = async () => {
    if (!listing || isOffline) return;
    setBusy(true);
    try {
      const res = await api.createOrGetChatRoom(listing.listing_id, authToken);
      onOpenChat(
        {
          ...res.room,
          listing_title: res.room.listing_title || listing.title,
          listing_price: res.room.listing_price ?? listing.price,
          listing_image_url: res.room.listing_image_url ?? listing.image_url,
          listing_status: res.room.listing_status || listing.status,
          peer_name: res.room.peer_name || listing.seller_name,
        },
        listing.title
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Unable to open chat.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleScheduleMeetup = async () => {
    if (!listing || isOffline) return;
    const resolvedZone = isCustomZone ? customZoneText.trim() : meetupZone;
    if (resolvedZone.length < 3) {
      onNotify('Enter a specific NDMU on-campus meetup location (at least 3 characters).', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.createTransaction(
        {
          listing_id: listing.listing_id,
          meetup_zone: resolvedZone,
          payment_mode: paymentMode,
        },
        authToken
      );
      setActiveTx(res.transaction);
      await loadData();
      onNotify(`Meetup scheduled at ${resolvedZone} (${paymentMode}).`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not schedule meetup.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmHandoff = async () => {
    if (!activeTx || isOffline) return;
    setBusy(true);
    try {
      const res = await api.confirmTransaction(activeTx.transaction_id, authToken);
      setActiveTx(res.transaction);
      await loadData();
      if (res.transaction.status === 'completed') {
        onNotify('Both peers confirmed! Listing is now marked sold.', 'success');
      } else {
        onNotify('Confirmation recorded — waiting for the other student.', 'info');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not confirm handoff.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePickReviewPhotos = async () => {
    if (reviewImages.length >= 4) {
      onNotify('Maximum of 4 review photos allowed.', 'info');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      onNotify('Please allow photo access to attach review images.', 'error');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, 4 - reviewImages.length),
      quality: 0.85,
    });
    if (!res.canceled && res.assets.length > 0) {
      const picked = res.assets.map((a) => a.uri);
      setReviewImages((prev) => [...prev, ...picked].slice(0, 4));
    }
  };

  const handleSubmitRating = async () => {
    if (!activeTx || isOffline) return;
    const isFollowup = Boolean(activeTx.has_initial_review);
    setBusy(true);
    try {
      const uploadedUrls: string[] = [];
      for (const uri of reviewImages.slice(0, 4)) {
        const url = await compressAndUploadImage(uri, authToken);
        uploadedUrls.push(url);
      }
      await api.rateTransaction(
        activeTx.transaction_id,
        {
          score: ratingScore,
          comment: ratingComment.trim() || undefined,
          image_urls: uploadedUrls,
          is_followup: isFollowup,
        },
        authToken
      );
      onNotify(
        isFollowup
          ? 'Follow-up review submitted!'
          : 'Peer rating submitted and credibility updated!',
        'success'
      );
      setRatingComment('');
      setReviewImages([]);
      await loadData();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not submit rating.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <ListingDetailSkeleton />;
  }

  if (!listing) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Listing not found.</Text>
        <Pressable onPress={onBack} style={styles.backPill}>
          <Text style={styles.backPillText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const isSeller = listing.seller_id === currentUserId;
  const galleryImages =
    listing.image_urls && listing.image_urls.length > 0
      ? listing.image_urls
      : listing.image_url
      ? [listing.image_url]
      : [];

  const handleHeroScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / heroWidth);
    if (idx >= 0 && idx < galleryImages.length) {
      setHeroIndex(idx);
    }
  };

  return (
    <FadeInView>
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: colors.background }]}
        behavior="padding"
        keyboardVerticalOffset={insets.top}
      >
        <ScrollView
          ref={scrollRef}
          style={[styles.container, { backgroundColor: colors.background }]}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
      <View style={styles.heroWrap}>
        {galleryImages.length > 0 ? (
          <>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleHeroScroll}
            >
              {galleryImages.map((uri, idx) => (
                <Pressable
                  key={`${uri}-${idx}`}
                  onPress={() => {
                    setViewerInitialIndex(idx);
                    setViewerImages(galleryImages);
                  }}
                >
                  <Image
                    source={{ uri }}
                    style={[styles.heroImage, { width: heroWidth }]}
                    resizeMode="cover"
                  />
                </Pressable>
              ))}
            </ScrollView>
            <View
              style={{
                position: 'absolute',
                right: 10,
                bottom: 10,
                backgroundColor: 'rgba(15, 23, 42, 0.72)',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
                {heroIndex + 1} / {galleryImages.length} • Tap to expand
              </Text>
            </View>
          </>
        ) : (
          <View style={[styles.heroPlaceholder, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.heroCode, { color: colors.primary }]}>
              {listing.subject_tag || listing.college_code || 'NDMU'}
            </Text>
            <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
              Verified Campus Item
            </Text>
          </View>
        )}
        <View style={styles.floatingBack}>
          <BackButton onPress={onBack} overlay />
        </View>
      </View>

      <ImageViewerModal
        visible={viewerImages.length > 0}
        images={viewerImages}
        initialIndex={viewerInitialIndex}
        onClose={() => setViewerImages([])}
      />

      <View
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <View style={styles.badgeRow}>
          {listing.college_code ? (
            <View style={[styles.greenBadge, { backgroundColor: colors.primary }]}>
              <Text style={styles.greenBadgeText}>{listing.college_code}</Text>
            </View>
          ) : null}
          {listing.course_tags && listing.course_tags.length > 0
            ? listing.course_tags.map((code) => (
                <View key={code} style={[styles.softBadge, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.softBadgeText, { color: colors.primary }]}>{code}</Text>
                </View>
              ))
            : null}
          <View style={[styles.softBadge, { backgroundColor: colors.background }]}>
            <Text style={[styles.softBadgeText, { color: colors.textSecondary }]}>
              {listing.condition_tag}
            </Text>
          </View>
          <View style={[styles.softBadge, { backgroundColor: colors.background }]}>
            <Text style={[styles.softBadgeText, { color: colors.textSecondary }]}>
              Qty: {listing.quantity ?? 1}
            </Text>
          </View>
          <View
            style={[
              styles.goldBadge,
              { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
            ]}
          >
            <Text style={[styles.goldBadgeText, { color: colors.gold }]}>
              {listing.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={[styles.title, { color: colors.textPrimary }]}>{listing.title}</Text>
        <Text style={[styles.price, { color: colors.primary }]}>
          {Number(listing.price).toFixed(2)} PHP
        </Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          {listing.description}
        </Text>

        <Pressable
          disabled={isSeller || !onOpenUserProfile}
          onPress={() => onOpenUserProfile?.(listing.seller_id)}
          style={[styles.sellerRow, { borderTopColor: colors.border }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.sellerName, { color: colors.textPrimary }]}>
              {listing.seller_name}
            </Text>
            <Text style={[styles.verifiedText, { color: colors.primary }]}>
              Verified @ndmu.edu.ph Student{!isSeller && onOpenUserProfile ? ' • View Profile ›' : ''}
            </Text>
          </View>
          <View
            style={[
              styles.goldBadge,
              { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
            ]}
          >
            <Text style={[styles.goldBadgeText, { color: colors.gold }]}>
              ★ {Number(listing.credibility_score).toFixed(2)}
            </Text>
          </View>
        </Pressable>

        {isSeller && onEditListing && listing.status !== 'sold' && listing.status !== 'removed' ? (
          <Pressable
            onPress={() => onEditListing(listing)}
            style={{
              marginTop: 12,
              backgroundColor: colors.primarySoft,
              borderWidth: 1,
              borderColor: colors.primary,
              borderRadius: NDMU_RADIUS.sm,
              paddingVertical: 11,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
              Update Listing Details
            </Text>
          </Pressable>
        ) : null}

        {!isSeller ? (
          <Pressable
            onPress={handleStartChat}
            disabled={busy || isOffline}
            style={[
              styles.chatBtn,
              { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
          >
            <Text style={[styles.chatBtnText, { color: colors.textPrimary }]}>
              Message Seller (Listing-Bound Chat)
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Zero-Commission NDMU Campus Meetup Settlement */}
      <View
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Text style={[styles.sectionTitle, { color: colors.primary }]}>
          NDMU On-Campus Meetup & Settlement
        </Text>
        <Text style={[styles.zeroFeeText, { color: colors.textMuted }]}>
          0% Platform Commission • Direct Peer-to-Peer Handoff
        </Text>

        {!activeTx && !isSeller && listing.status === 'available' ? (
          <>
            <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>
              Official NDMU Campus Meetup Location
            </Text>
            <View style={styles.chipWrap}>
              {MEETUP_ZONES.map((zone) => {
                const active = !isCustomZone && meetupZone === zone;
                return (
                  <Pressable
                    key={zone}
                    onPress={() => {
                      setIsCustomZone(false);
                      setMeetupZone(zone);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.goldSoft : colors.background,
                        borderColor: active ? colors.gold : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.gold : colors.textPrimary },
                      ]}
                    >
                      {zone}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setIsCustomZone(true)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isCustomZone ? colors.goldSoft : colors.background,
                    borderColor: isCustomZone ? colors.gold : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: isCustomZone ? colors.gold : colors.textPrimary },
                  ]}
                >
                  Custom (On-Campus)
                </Text>
              </Pressable>
            </View>
            {isCustomZone ? (
              <View style={{ marginTop: 8 }}>
                <TextInput
                  value={customZoneText}
                  onChangeText={setCustomZoneText}
                  onFocus={() =>
                    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120)
                  }
                  placeholder="Enter NDMU on-campus location (e.g. CEAC Lobby)"
                  placeholderTextColor={colors.textMuted}
                  maxLength={100}
                  style={[
                    styles.commentInput,
                    {
                      marginTop: 0,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                />
                <Text style={{ fontSize: 11, color: colors.gold, marginTop: 4, fontWeight: '600' }}>
                  Strictly limited to NDMU school campus premises only.
                </Text>
              </View>
            ) : null}

            <CampusMapCard
              selectedZone={isCustomZone ? customZoneText.trim() || 'Custom On-Campus' : meetupZone}
            />

            <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Payment Mode</Text>
            <View style={styles.chipWrap}>
              {PAYMENT_MODES.map((mode) => {
                const active = paymentMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setPaymentMode(mode)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.background,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {mode}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {paymentMode === 'QR Ph' ? (
              <View
                style={[
                  styles.qrInfoBox,
                  { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
                ]}
              >
                <Text style={[styles.qrInfoTitle, { color: colors.gold }]}>
                  QR Ph Direct Transfer (GCash / Maya)
                </Text>
                {listing.seller_qr_ph_url ? (
                  <Pressable
                    onPress={() => {
                      setViewerInitialIndex(0);
                      setViewerImages([listing.seller_qr_ph_url!]);
                    }}
                    style={{ alignItems: 'center', marginTop: 10 }}
                  >
                    <Image
                      source={{ uri: listing.seller_qr_ph_url }}
                      style={{
                        width: 180,
                        height: 180,
                        borderRadius: NDMU_RADIUS.sm,
                        backgroundColor: '#FFFFFF',
                      }}
                      resizeMode="contain"
                    />
                    <Text
                      style={{
                        color: colors.gold,
                        fontSize: 11,
                        fontWeight: '700',
                        marginTop: 6,
                      }}
                    >
                      Tap QR Ph code to expand for GCash / Maya scanning
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.qrInfoBody, { color: colors.textSecondary }]}>
                    Seller has not uploaded a QR Ph code yet. Scan their personal QR Ph code in person during the campus meetup. Mart-rista never holds escrow funds.
                  </Text>
                )}
              </View>
            ) : null}

            <Pressable
              onPress={handleScheduleMeetup}
              disabled={busy || isOffline}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.primaryBtnText}>Reserve & Schedule Campus Meetup</Text>
            </Pressable>
          </>
        ) : null}

        {activeTx ? (
          <View style={styles.txBox}>
            <Text style={[styles.txLine, { color: colors.textPrimary }]}>
              Zone: {activeTx.meetup_zone}
            </Text>
            <Text style={[styles.txLine, { color: colors.textPrimary }]}>
              Payment: {activeTx.payment_mode}
            </Text>
            <Text style={[styles.txLine, { color: colors.textPrimary }]}>
              Status: {activeTx.status.toUpperCase()}
            </Text>
            <Text style={[styles.txLine, { color: colors.textSecondary }]}>
              Buyer Confirmed: {activeTx.buyer_confirmed ? 'Yes' : 'Pending'} | Seller Confirmed:{' '}
              {activeTx.seller_confirmed ? 'Yes' : 'Pending'}
            </Text>

            <CampusMapCard selectedZone={activeTx.meetup_zone} />

            {activeTx.payment_mode === 'QR Ph' && listing.seller_qr_ph_url && activeTx.status === 'pending' ? (
              <Pressable
                onPress={() => {
                  setViewerInitialIndex(0);
                  setViewerImages([listing.seller_qr_ph_url!]);
                }}
                style={[
                  styles.qrInfoBox,
                  {
                    backgroundColor: colors.goldSoft,
                    borderColor: colors.goldBorder,
                    alignItems: 'center',
                  },
                ]}
              >
                <Text style={[styles.qrInfoTitle, { color: colors.gold, marginBottom: 8 }]}>
                  Seller QR Ph Code (Tap to Expand)
                </Text>
                <Image
                  source={{ uri: listing.seller_qr_ph_url }}
                  style={{ width: 170, height: 170, borderRadius: 8, backgroundColor: '#FFFFFF' }}
                  resizeMode="contain"
                />
              </Pressable>
            ) : null}

            {activeTx.status === 'pending' ? (
              <Pressable
                onPress={handleConfirmHandoff}
                disabled={busy || isOffline}
                style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.primaryBtnText}>
                  {isSeller ? 'Confirm Payment Received' : 'Confirm Item Received'}
                </Text>
              </Pressable>
            ) : null}

            {activeTx.status === 'completed' ? (
              <View style={[styles.rateBox, { borderTopColor: colors.border }]}>
                {activeTx.has_initial_review && activeTx.has_followup_review ? (
                  <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
                    ✓ Both initial and follow-up reviews submitted for this transaction.
                  </Text>
                ) : (
                  <>
                    <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>
                      {activeTx.has_initial_review
                        ? 'Add Follow-Up Review (1–5 Stars)'
                        : 'Rate Peer (1–5 Stars)'}
                    </Text>
                    <View style={styles.chipWrap}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Pressable
                          key={star}
                          onPress={() => setRatingScore(star)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: ratingScore === star ? colors.goldSoft : colors.background,
                              borderColor: ratingScore === star ? colors.gold : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: ratingScore === star ? colors.gold : colors.textPrimary },
                            ]}
                          >
                            ★ {star}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      value={ratingComment}
                      onChangeText={setRatingComment}
                      onFocus={() =>
                        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120)
                      }
                      placeholder={
                        activeTx.has_initial_review
                          ? 'Share a follow-up update on the item...'
                          : 'Optional meetup feedback...'
                      }
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.commentInput,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                          color: colors.textPrimary,
                        },
                      ]}
                    />

                    <Pressable
                      onPress={handlePickReviewPhotos}
                      disabled={reviewImages.length >= 4 || busy}
                      style={{
                        marginTop: 8,
                        borderWidth: 1,
                        borderStyle: 'dashed',
                        borderColor: colors.primary,
                        backgroundColor: colors.primarySoft,
                        borderRadius: NDMU_RADIUS.sm,
                        paddingVertical: 9,
                        alignItems: 'center',
                        opacity: reviewImages.length >= 4 ? 0.5 : 1,
                      }}
                    >
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
                        Attach Review Photos ({reviewImages.length}/4 max)
                      </Text>
                    </Pressable>

                    {reviewImages.length > 0 ? (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ marginTop: 8 }}
                        contentContainerStyle={{ gap: 8 }}
                      >
                        {reviewImages.map((uri, idx) => (
                          <View key={`${uri}-${idx}`} style={{ position: 'relative' }}>
                            <Image
                              source={{ uri }}
                              style={{ width: 64, height: 64, borderRadius: 8 }}
                              resizeMode="cover"
                            />
                            <Pressable
                              onPress={() =>
                                setReviewImages((prev) => prev.filter((_, i) => i !== idx))
                              }
                              style={{
                                position: 'absolute',
                                top: -5,
                                right: -5,
                                width: 20,
                                height: 20,
                                borderRadius: 10,
                                backgroundColor: '#DC2626',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                                ×
                              </Text>
                            </Pressable>
                          </View>
                        ))}
                      </ScrollView>
                    ) : null}

                    <Pressable
                      onPress={handleSubmitRating}
                      disabled={busy || isOffline}
                      style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                    >
                      <Text style={styles.primaryBtnText}>
                        {activeTx.has_initial_review
                          ? 'Submit Follow-Up Review'
                          : 'Submit Peer Rating'}
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            ) : null}
          </View>
        ) : null}

        {!activeTx && isSeller ? (
          <Text style={[styles.muted, { color: colors.textMuted }]}>
            This is your own listing. Buyers can reserve it and schedule an NDMU campus meetup.
          </Text>
        ) : null}
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </FadeInView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: NDMU_COLORS.background },
  content: { padding: NDMU_SPACING.md, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  backRow: { marginBottom: NDMU_SPACING.sm },
  backText: { color: NDMU_COLORS.primary, fontWeight: '700', fontSize: 13 },
  backPill: {
    marginTop: 12,
    backgroundColor: NDMU_COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: NDMU_RADIUS.sm,
  },
  backPillText: { color: NDMU_COLORS.white, fontWeight: '700' },
  heroWrap: {
    position: 'relative',
    marginBottom: NDMU_SPACING.md,
  },
  floatingBack: {
    position: 'absolute',
    top: 10,
    left: 10,
    zIndex: 10,
  },
  heroImage: {
    width: '100%',
    height: 210,
    borderRadius: NDMU_RADIUS.md,
    backgroundColor: NDMU_COLORS.primarySoft,
  },
  heroPlaceholder: {
    width: '100%',
    height: 150,
    borderRadius: NDMU_RADIUS.md,
    backgroundColor: NDMU_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCode: { color: NDMU_COLORS.primary, fontSize: 22, fontWeight: '800' },
  heroSub: { color: NDMU_COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: NDMU_COLORS.surface,
    borderRadius: NDMU_RADIUS.md,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    padding: NDMU_SPACING.lg,
    marginBottom: NDMU_SPACING.md,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  greenBadge: { backgroundColor: NDMU_COLORS.primary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  greenBadgeText: { color: NDMU_COLORS.white, fontSize: 10, fontWeight: '700' },
  softBadge: { backgroundColor: NDMU_COLORS.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  softBadgeText: { color: NDMU_COLORS.primary, fontSize: 10, fontWeight: '700' },
  goldBadge: {
    backgroundColor: NDMU_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NDMU_RADIUS.pill,
  },
  goldBadgeText: { color: '#855D00', fontSize: 10, fontWeight: '700' },
  title: { color: NDMU_COLORS.textPrimary, fontSize: 17, fontWeight: '800' },
  price: { color: NDMU_COLORS.primary, fontSize: 19, fontWeight: '800', marginTop: 4 },
  description: { color: NDMU_COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 8 },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: NDMU_COLORS.border,
  },
  sellerName: { color: NDMU_COLORS.textPrimary, fontWeight: '700', fontSize: 13 },
  verifiedText: { color: NDMU_COLORS.primary, fontSize: 11, fontWeight: '600', marginTop: 2 },
  chatBtn: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: NDMU_COLORS.primary,
    backgroundColor: NDMU_COLORS.primarySoft,
    paddingVertical: 11,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  chatBtnText: { color: NDMU_COLORS.primary, fontWeight: '700', fontSize: 13 },
  sectionTitle: { color: NDMU_COLORS.primary, fontSize: 15, fontWeight: '800' },
  zeroFeeText: { color: NDMU_COLORS.textMuted, fontSize: 11, marginTop: 2, marginBottom: 10 },
  fieldLabel: { color: NDMU_COLORS.textPrimary, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: NDMU_RADIUS.pill,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    backgroundColor: NDMU_COLORS.surface,
  },
  chipActive: { backgroundColor: NDMU_COLORS.primary, borderColor: NDMU_COLORS.primary },
  chipGoldActive: { backgroundColor: NDMU_COLORS.goldSoft, borderColor: NDMU_COLORS.gold },
  chipText: { color: NDMU_COLORS.textSecondary, fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: NDMU_COLORS.white },
  chipGoldTextActive: { color: '#855D00' },
  qrInfoBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: NDMU_RADIUS.sm,
    backgroundColor: NDMU_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBorder,
  },
  qrInfoTitle: { color: '#855D00', fontWeight: '700', fontSize: 12 },
  qrInfoBody: { color: '#855D00', fontSize: 11, marginTop: 2, lineHeight: 16 },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: NDMU_COLORS.primary,
    paddingVertical: 12,
    borderRadius: NDMU_RADIUS.sm,
    alignItems: 'center',
  },
  primaryBtnText: { color: NDMU_COLORS.white, fontWeight: '700', fontSize: 13 },
  txBox: { marginTop: 6 },
  txLine: { color: NDMU_COLORS.textPrimary, fontSize: 12, marginBottom: 4, fontWeight: '600' },
  rateBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: NDMU_COLORS.border },
  commentInput: {
    marginTop: 8,
    backgroundColor: NDMU_COLORS.background,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: NDMU_COLORS.textPrimary,
  },
  muted: { color: NDMU_COLORS.textMuted, fontSize: 12 },
});
