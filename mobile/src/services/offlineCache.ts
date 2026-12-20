import AsyncStorage from '@react-native-async-storage/async-storage';
import { ListingSummary } from '../types';

const CACHE_KEY = 'mart_rista_recent_listings_v1';
const MAX_CACHED_ITEMS = 25;

// Lightweight read-only cache for offline viewing on variable 3G/4G connections.
// Note: JWTs are NEVER stored in AsyncStorage (Phase 6 uses expo-secure-store strictly).
export async function saveCachedListings(listings: ListingSummary[]): Promise<void> {
  try {
    const trimmed = listings.slice(0, MAX_CACHED_ITEMS);
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // Non-fatal cache write failure
  }
}

export async function loadCachedListings(): Promise<ListingSummary[]> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ListingSummary[]) : [];
  } catch {
    return [];
  }
}
