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
import { ListingCard } from '../components/ListingCard';
import { api } from '../services/api';
import { loadCachedListings, saveCachedListings } from '../services/offlineCache';
import { CONDITION_TAGS, NDMU_COLLEGES, NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { CollegeCode, ConditionTag, ListingSummary } from '../types';

interface Props {
  authToken: string;
  onOpenListing: (listing: ListingSummary) => void;
  onOfflineChange?: (offline: boolean) => void;
}

const PAGE_LIMIT = 20;

export const CatalogScreen: React.FC<Props> = ({ authToken, onOpenListing, onOfflineChange }) => {
  const [selectedCollege, setSelectedCollege] = useState<CollegeCode | undefined>(undefined);
  const [selectedCondition, setSelectedCondition] = useState<ConditionTag | undefined>(undefined);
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
          const res = await api.semanticSearch(
            {
              query: debouncedQuery,
              college_code: selectedCollege,
              condition_tag: selectedCondition,
              limit: PAGE_LIMIT,
              offset: 0,
            },
            authToken
          );
          items = res.results;
        } else {
          const res = await api.getListings(
            {
              college_code: selectedCollege,
              condition_tag: selectedCondition,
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
        const message = err instanceof Error ? err.message : 'Unable to reach server.';
        const cached = await loadCachedListings();
        if (cached.length > 0 && debouncedQuery.length === 0) {
          setListings(cached);
          setIsOffline(true);
          onOfflineChange?.(true);
        } else {
          setErrorMsg(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedQuery, selectedCollege, selectedCondition, authToken, onOfflineChange]
  );

  useEffect(() => {
    fetchFeed(false);
  }, [fetchFeed]);

  const renderItem = useCallback(
    ({ item }: { item: ListingSummary }) => <ListingCard item={item} onPress={onOpenListing} />,
    [onOpenListing]
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder="Search e.g. 'scientific calculator' or 'nursing coat'..."
          placeholderTextColor={NDMU_COLORS.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {searchInput.length > 0 ? (
          <Pressable onPress={() => setSearchInput('')} style={styles.clearBtn}>
            <Text style={styles.clearBtnText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.chipRow}>
        <Pressable
          onPress={() => setSelectedCollege(undefined)}
          style={[styles.chip, !selectedCollege && styles.chipActive]}
        >
          <Text style={[styles.chipText, !selectedCollege && styles.chipTextActive]}>All</Text>
        </Pressable>
        {NDMU_COLLEGES.map((code) => {
          const active = selectedCollege === code;
          return (
            <Pressable
              key={code}
              onPress={() => setSelectedCollege(active ? undefined : code)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{code}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.condRow}>
        {CONDITION_TAGS.map((tag) => {
          const active = selectedCondition === tag;
          return (
            <Pressable
              key={tag}
              onPress={() => setSelectedCondition(active ? undefined : tag)}
              style={[styles.condChip, active && styles.condChipActive]}
            >
              <Text style={[styles.condText, active && styles.condTextActive]}>{tag}</Text>
            </Pressable>
          );
        })}
      </View>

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
        <View style={styles.center}>
          <ActivityIndicator size="large" color={NDMU_COLORS.primary} />
          <Text style={styles.loadingText}>
            {debouncedQuery ? 'Running Gemini semantic search...' : 'Loading NDMU catalog...'}
          </Text>
        </View>
      ) : (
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
              <Text style={styles.emptyTitle}>No course materials found</Text>
              <Text style={styles.emptySub}>Try another college filter or semantic search term.</Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NDMU_COLORS.background,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: NDMU_SPACING.md,
    marginTop: NDMU_SPACING.md,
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
  clearBtn: {
    paddingLeft: 8,
  },
  clearBtnText: {
    color: NDMU_COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: NDMU_SPACING.md,
    paddingVertical: NDMU_SPACING.sm,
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
    paddingHorizontal: NDMU_SPACING.md,
    paddingBottom: NDMU_SPACING.sm,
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
