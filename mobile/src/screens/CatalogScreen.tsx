import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ListingCard } from '../components/ListingCard';
import { CatalogSkeleton, FadeInView } from '../components/Skeleton';
import { api } from '../services/api';
import { loadCachedListings, saveCachedListings } from '../services/offlineCache';
import { CONDITION_TAGS, NDMU_COLLEGES, NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { CollegeCode, ConditionTag, ListingSummary } from '../types';

interface Props {
  authToken: string;
  onOpenListing: (listing: ListingSummary) => void;
  onOfflineChange?: (offline: boolean) => void;
}

const PAGE_LIMIT = 20;

export const CatalogScreen: React.FC<Props> = ({ authToken, onOpenListing, onOfflineChange }) => {
  const { colors } = useTheme();
  const [selectedCollege, setSelectedCollege] = useState<CollegeCode | undefined>(undefined);
  const [selectedCondition, setSelectedCondition] = useState<ConditionTag | undefined>(undefined);
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [listings, setListings] = useState<ListingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 450ms debounce protects slow 3G/4G connections and free-tier Gemini API quota
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 450);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [searchInput]);

  const fetchFeed = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        let items: ListingSummary[] = [];
        if (debouncedQuery.length > 0) {
          // Silently retry semantic search up to 2 extra times (3 attempts total) before reporting an error
          let lastErr: unknown = null;
          let succeeded = false;
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const res = await api.semanticSearch(
                {
                  query: debouncedQuery,
                  college_code: selectedCollege,
                  condition_tag: selectedCondition,
                  min_rating: minRating,
                  limit: PAGE_LIMIT,
                  offset: 0,
                },
                authToken
              );
              items = res.results;
              succeeded = true;
              break;
            } catch (err: unknown) {
              lastErr = err;
              if (attempt < 2) {
                await new Promise((r) => setTimeout(r, 1200));
              }
            }
          }
          if (!succeeded) {
            throw lastErr || new Error('Search error. Please try again.');
          }
        } else {
          const res = await api.getListings(
            {
              college_code: selectedCollege,
              condition_tag: selectedCondition,
              min_rating: minRating,
              limit: PAGE_LIMIT,
              offset: 0,
            },
            authToken
          );
          items = res.listings;
          await saveCachedListings(items);
        }
        setListings(items);
        setIsOffline(false);
        onOfflineChange?.(false);
      } catch (err: unknown) {
        const rawMsg = err instanceof Error ? err.message : 'Unable to reach server.';
        const friendlyMsg =
          debouncedQuery.length > 0
            ? 'Search error — could not complete your search. Please try again.'
            : rawMsg;
        const cached = await loadCachedListings();
        if (cached.length > 0 && debouncedQuery.length === 0) {
          setListings(cached);
          setIsOffline(true);
          onOfflineChange?.(true);
        } else {
          setErrorMsg(friendlyMsg);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedQuery, selectedCollege, selectedCondition, minRating, authToken, onOfflineChange]
  );

  useEffect(() => {
    fetchFeed(false);
  }, [fetchFeed]);

  const renderItem = useCallback(
    ({ item }: { item: ListingSummary }) => <ListingCard item={item} onPress={onOpenListing} />,
    [onOpenListing]
  );

  const activeFilterCount =
    (selectedCollege ? 1 : 0) + (selectedCondition ? 1 : 0) + (minRating ? 1 : 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <View
          style={[
            styles.searchWrap,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={16} color={colors.textMuted} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Search books, calculators, uniforms..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.textPrimary }]}
            returnKeyType="search"
          />
          {searchInput.length > 0 ? (
            <Pressable onPress={() => setSearchInput('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setFilterOpen((prev) => !prev)}
          style={[
            styles.filterBtn,
            {
              backgroundColor: filterOpen || activeFilterCount > 0 ? colors.primary : colors.surface,
              borderColor: filterOpen || activeFilterCount > 0 ? colors.primary : colors.border,
            },
          ]}
          accessibilityLabel="Toggle filters"
        >
          <Ionicons
            name="options-outline"
            size={18}
            color={filterOpen || activeFilterCount > 0 ? '#FFFFFF' : colors.primary}
          />
          {activeFilterCount > 0 ? (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {filterOpen ? (
        <View
          style={[
            styles.filterDropdown,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.filterHeaderRow}>
            <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>NDMU College</Text>
            {activeFilterCount > 0 ? (
              <Pressable
                onPress={() => {
                  setSelectedCollege(undefined);
                  setSelectedCondition(undefined);
                  setMinRating(undefined);
                }}
              >
                <Text style={[styles.resetText, { color: colors.primary }]}>Reset</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => setSelectedCollege(undefined)}
              style={[
                styles.chip,
                {
                  backgroundColor: !selectedCollege ? colors.primary : colors.background,
                  borderColor: !selectedCollege ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: !selectedCollege ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                All
              </Text>
            </Pressable>
            {NDMU_COLLEGES.map((code) => {
              const active = selectedCollege === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => setSelectedCollege(active ? undefined : code)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.chipText, { color: active ? '#FFFFFF' : colors.textPrimary }]}
                  >
                    {code}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.filterLabel, { color: colors.textSecondary, marginTop: 8 }]}>
            Condition
          </Text>
          <View style={styles.condRow}>
            <Pressable
              onPress={() => setSelectedCondition(undefined)}
              style={[
                styles.condChip,
                {
                  backgroundColor: !selectedCondition ? colors.goldSoft : colors.background,
                  borderColor: !selectedCondition ? colors.gold : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.condText,
                  { color: !selectedCondition ? colors.gold : colors.textPrimary },
                ]}
              >
                Any
              </Text>
            </Pressable>
            {CONDITION_TAGS.map((tag) => {
              const active = selectedCondition === tag;
              return (
                <Pressable
                  key={tag}
                  onPress={() => setSelectedCondition(active ? undefined : tag)}
                  style={[
                    styles.condChip,
                    {
                      backgroundColor: active ? colors.goldSoft : colors.background,
                      borderColor: active ? colors.gold : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.condText, { color: active ? colors.gold : colors.textPrimary }]}
                  >
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.filterLabel, { color: colors.textSecondary, marginTop: 8 }]}>
            Seller Star Rating
          </Text>
          <View style={styles.condRow}>
            {[
              { label: 'Any', value: undefined },
              { label: '★ 4.5+', value: 4.5 },
              { label: '★ 4+', value: 4 },
              { label: '★ 3+', value: 3 },
              { label: '★ 2+', value: 2 },
            ].map((opt) => {
              const active = minRating === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => setMinRating(active && opt.value !== undefined ? undefined : opt.value)}
                  style={[
                    styles.condChip,
                    {
                      backgroundColor: active ? colors.goldSoft : colors.background,
                      borderColor: active ? colors.gold : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.condText, { color: active ? colors.gold : colors.textPrimary }]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {isOffline ? (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            Offline Mode (Read-Only): Showing recently cached NDMU listings. Live actions resume when reconnected.
          </Text>
        </View>
      ) : null}

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <Pressable onPress={() => fetchFeed(false)} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {loading ? (
        <CatalogSkeleton />
      ) : (
        <FadeInView>
          <FlatList
            data={listings}
            keyExtractor={(item) => item.listing_id}
            renderItem={renderItem}
            windowSize={5}
            maxToRenderPerBatch={8}
            removeClippedSubviews={true}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchFeed(true)}
                colors={[NDMU_COLORS.primary]}
              />
            }
            ListEmptyComponent={
              <View style={styles.center}>
                <Text style={styles.emptyTitle}>No matching items found</Text>
                <Text style={styles.emptySub}>Try another department, condition, or rating filter.</Text>
              </View>
            }
          />
        </FadeInView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NDMU_COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: NDMU_SPACING.md,
    marginTop: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.md,
    paddingHorizontal: NDMU_SPACING.md,
  },
  searchInput: {
    flex: 1,
    height: 42,
    color: NDMU_COLORS.textPrimary,
    fontSize: 13,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: NDMU_RADIUS.md,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    backgroundColor: NDMU_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterBtnActive: {
    backgroundColor: NDMU_COLORS.primary,
    borderColor: NDMU_COLORS.primary,
  },
  filterBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: NDMU_COLORS.goldBright,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    color: NDMU_COLORS.primaryDark,
    fontSize: 9,
    fontWeight: '800',
  },
  filterDropdown: {
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
    padding: NDMU_SPACING.md,
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.md,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  filterLabel: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  resetText: {
    color: NDMU_COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NDMU_RADIUS.pill,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    backgroundColor: NDMU_COLORS.surface,
  },
  chipActive: {
    backgroundColor: NDMU_COLORS.primary,
    borderColor: NDMU_COLORS.primary,
  },
  chipText: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  chipTextActive: {
    color: NDMU_COLORS.white,
  },
  condRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  condChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NDMU_RADIUS.pill,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    backgroundColor: NDMU_COLORS.surface,
  },
  condChipActive: {
    backgroundColor: NDMU_COLORS.goldSoft,
    borderColor: NDMU_COLORS.gold,
  },
  condText: {
    color: NDMU_COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  condTextActive: {
    color: '#855D00',
  },
  offlineBanner: {
    marginHorizontal: NDMU_SPACING.md,
    marginBottom: NDMU_SPACING.sm,
    padding: NDMU_SPACING.sm,
    borderRadius: NDMU_RADIUS.sm,
    backgroundColor: NDMU_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBorder,
  },
  offlineText: {
    color: '#855D00',
    fontSize: 11,
    fontWeight: '600',
  },
  errorBox: {
    margin: NDMU_SPACING.md,
    padding: NDMU_SPACING.md,
    borderRadius: NDMU_RADIUS.sm,
    backgroundColor: NDMU_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: NDMU_COLORS.dangerBorder,
  },
  errorText: {
    color: NDMU_COLORS.dangerText,
    fontSize: 12,
  },
  retryBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: NDMU_COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: NDMU_RADIUS.sm,
  },
  retryText: {
    color: NDMU_COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingTop: 4,
    paddingBottom: 24,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 12,
    marginTop: 10,
  },
  emptyTitle: {
    color: NDMU_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  emptySub: {
    color: NDMU_COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
});
