import * as SecureStore from 'expo-secure-store';

const JWT_KEY = 'mart_rista_ndmu_jwt_v1';

// Strictly stores JWTs in encrypted OS Keystore/Keychain via expo-secure-store.
// Never store JWTs in plain AsyncStorage (per ndmu-security-hardening).
export async function saveAuthToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(JWT_KEY, token);
}

export async function loadAuthToken(): Promise<string | null> {
  return SecureStore.getItemAsync(JWT_KEY);
}

export async function clearAuthToken(): Promise<void> {
  await SecureStore.deleteItemAsync(JWT_KEY);
}
