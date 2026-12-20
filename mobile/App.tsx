import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { ToastBanner, ToastData, ToastTone } from './src/components/ToastBanner';
import { AppBriefingScreen } from './src/screens/AppBriefingScreen';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { ChatsListScreen } from './src/screens/ChatsListScreen';
import { CreateListingScreen } from './src/screens/CreateListingScreen';
import { ListingDetailScreen } from './src/screens/ListingDetailScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MyActivityScreen } from './src/screens/MyActivityScreen';
import { api } from './src/services/api';
import { clearAuthToken, loadAuthToken, saveAuthToken } from './src/services/authStorage';
import { NDMU_COLORS, NDMU_SPACING } from './src/theme/ndmuTheme';
import { ChatRoom, DevUser } from './src/types';

type ActiveTab = 'catalog' | 'sell' | 'chats' | 'activity';

const TABS: { key: ActiveTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'catalog', label: 'Catalog', icon: 'storefront-outline' },
  { key: 'sell', label: 'Post', icon: 'add-circle-outline' },
  { key: 'chats', label: 'Chats', icon: 'chatbubbles-outline' },
  { key: 'activity', label: 'Activity', icon: 'person-outline' },
];

export default function App() {
  const [booting, setBooting] = useState(true);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<DevUser | null>(null);
  const [showBriefing, setShowBriefing] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<{ room: ChatRoom; title: string } | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const storedToken = await loadAuthToken();
        if (storedToken) {
          const me = await api.getMe(storedToken);
          if (mounted) {
            setAuthToken(storedToken);
            setCurrentUser(me.user);
          }
        }
      } catch {
        await clearAuthToken();
      } finally {
        if (mounted) setBooting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleAuthenticated = async (token: string, user: DevUser, isNewUser: boolean) => {
    await saveAuthToken(token);
    setAuthToken(token);
    setCurrentUser(user);
    setShowBriefing(isNewUser);
    setActiveTab('catalog');
  };

  const handleSignOut = async () => {
    await clearAuthToken();
    setAuthToken(null);
    setCurrentUser(null);
    setShowBriefing(false);
    setSelectedListingId(null);
    setActiveChat(null);
  };

  const openChat = (room: ChatRoom, title: string) => {
    setActiveChat({ room, title });
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style="light" />

        {booting ? (
          <View style={styles.bootWrap}>
            <ActivityIndicator size="large" color={NDMU_COLORS.goldBright} />
            <Text style={styles.bootText}>Verifying NDMU session...</Text>
          </View>
        ) : !authToken || !currentUser ? (
          <LoginScreen onAuthenticated={handleAuthenticated} />
        ) : showBriefing ? (
          <AppBriefingScreen user={currentUser} onFinish={() => setShowBriefing(false)} />
        ) : (
          <>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>Mart-rista</Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {currentUser.full_name} • {currentUser.email}
                </Text>
              </View>
              <Pressable onPress={handleSignOut} style={styles.signOutPill}>
                <Text style={styles.signOutText}>Sign Out</Text>
              </Pressable>
            </View>

            <View style={styles.content}>
              {activeChat ? (
                <ChatScreen
                  room={activeChat.room}
                  listingTitle={activeChat.title}
                  authToken={authToken}
                  currentUserId={currentUser.user_id}
                  onBack={() => setActiveChat(null)}
                />
              ) : selectedListingId ? (
                <ListingDetailScreen
                  listingId={selectedListingId}
                  authToken={authToken}
                  currentUserId={currentUser.user_id}
                  isOffline={isOffline}
                  onBack={() => setSelectedListingId(null)}
                  onOpenChat={openChat}
                  onNotify={showToast}
                />
              ) : activeTab === 'catalog' ? (
                <CatalogScreen
                  authToken={authToken}
                  onOpenListing={(item) => setSelectedListingId(item.listing_id)}
                  onOfflineChange={setIsOffline}
                />
              ) : activeTab === 'sell' ? (
                <CreateListingScreen
                  authToken={authToken}
                  isOffline={isOffline}
                  onCreated={() => setActiveTab('catalog')}
                  onNotify={showToast}
                />
              ) : activeTab === 'chats' ? (
                <ChatsListScreen
                  authToken={authToken}
                  currentUserId={currentUser.user_id}
                  onOpenChat={openChat}
                />
              ) : (
                <MyActivityScreen
                  authToken={authToken}
                  currentUser={currentUser}
                  onOpenListing={(id) => setSelectedListingId(id)}
                  onNotify={showToast}
                />
              )}
            </View>

            <ToastBanner
              toast={toast}
              onDismiss={dismissToast}
              bottomOffset={activeChat ? 64 : 68}
            />

            {!activeChat ? (
              <View style={styles.tabBar}>
                {TABS.map((tab) => {
                  const active = activeTab === tab.key && !selectedListingId;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => {
                        setSelectedListingId(null);
                        setActiveTab(tab.key);
                      }}
                      style={[styles.tabBtn, active && styles.tabBtnActive]}
                    >
                      <Ionicons
                        name={tab.icon}
                        size={18}
                        color={active ? NDMU_COLORS.primary : NDMU_COLORS.textSecondary}
                      />
                      <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NDMU_COLORS.primaryDark,
  },
  bootWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: NDMU_COLORS.primary,
  },
  bootText: {
    color: '#CBE3D5',
    fontSize: 12,
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: NDMU_COLORS.primary,
    paddingHorizontal: NDMU_SPACING.lg,
    paddingVertical: NDMU_SPACING.md,
    borderBottomWidth: 2,
    borderBottomColor: NDMU_COLORS.goldBright,
  },
  brand: {
    color: NDMU_COLORS.white,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: '#CBE3D5',
    fontSize: 11,
  },
  signOutPill: {
    backgroundColor: NDMU_COLORS.primaryDark,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBright,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  signOutText: {
    color: NDMU_COLORS.goldBright,
    fontSize: 10,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    backgroundColor: NDMU_COLORS.background,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: NDMU_COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: NDMU_COLORS.border,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 5,
    borderRadius: 8,
    gap: 2,
  },
  tabBtnActive: {
    backgroundColor: NDMU_COLORS.primarySoft,
  },
  tabText: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  tabTextActive: {
    color: NDMU_COLORS.primary,
  },
});
