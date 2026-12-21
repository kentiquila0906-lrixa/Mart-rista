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
import { SettingsScreen } from './src/screens/SettingsScreen';
import { UserProfileScreen } from './src/screens/UserProfileScreen';
import { api } from './src/services/api';
import { clearAuthToken, loadAuthToken, saveAuthToken } from './src/services/authStorage';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { ChatRoom, DevUser, ListingDetail } from './src/types';

type ActiveTab = 'catalog' | 'sell' | 'chats' | 'user';

const TABS: { key: ActiveTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'catalog', label: 'Catalog', icon: 'storefront-outline' },
  { key: 'sell', label: 'Post', icon: 'add-circle-outline' },
  { key: 'chats', label: 'Chats', icon: 'chatbubbles-outline' },
  { key: 'user', label: 'User', icon: 'person-outline' },
];

const AppShell: React.FC = () => {
  const { colors, isDark } = useTheme();
  const [booting, setBooting] = useState(true);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<DevUser | null>(null);
  const [showBriefing, setShowBriefing] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [editingListing, setEditingListing] = useState<ListingDetail | null>(null);
  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<{ room: ChatRoom; title: string } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [totalUnread, setTotalUnread] = useState(0);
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

  // Keep total unread count fresh for the red badge on the Chats tab
  const refreshUnread = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await api.getChatRooms(authToken);
      const sum = res.rooms.reduce((acc, r) => acc + (r.unread_count || 0), 0);
      setTotalUnread(sum);
    } catch {
      // Non-fatal
    }
  }, [authToken]);

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread, activeTab, activeChat]);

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
    setEditingListing(null);
    setViewingProfileUserId(null);
    setActiveChat(null);
    setSettingsOpen(false);
    setTotalUnread(0);
  };

  const openChat = (room: ChatRoom, title: string) => {
    setActiveChat({ room, title });
  };

  const openEditListingById = async (listingId: string) => {
    if (!authToken) return;
    try {
      const res = await api.getListingDetail(listingId, authToken);
      setSelectedListingId(null);
      setEditingListing(res.listing);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not load listing for editing.', 'error');
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {booting ? (
        <View style={[styles.bootWrap, { backgroundColor: colors.primary }]}>
          <ActivityIndicator size="large" color={colors.goldBright} />
          <Text style={styles.bootText}>Verifying NDMU session...</Text>
        </View>
      ) : !authToken || !currentUser ? (
        <LoginScreen onAuthenticated={handleAuthenticated} />
      ) : showBriefing ? (
        <AppBriefingScreen user={currentUser} onFinish={() => setShowBriefing(false)} />
      ) : (
        <>
          <View style={[styles.content, { backgroundColor: colors.background }]}>
            {viewingProfileUserId ? (
              <UserProfileScreen
                userId={viewingProfileUserId}
                authToken={authToken}
                onBack={() => setViewingProfileUserId(null)}
                onOpenListing={(id) => {
                  setViewingProfileUserId(null);
                  setActiveChat(null);
                  setSelectedListingId(id);
                }}
                onNotify={showToast}
              />
            ) : editingListing ? (
              <CreateListingScreen
                authToken={authToken}
                isOffline={isOffline}
                editingListing={editingListing}
                onCreated={() => {
                  setEditingListing(null);
                  setActiveTab('user');
                }}
                onCancelEdit={() => setEditingListing(null)}
                onNotify={showToast}
              />
            ) : activeChat ? (
              <ChatScreen
                room={activeChat.room}
                listingTitle={activeChat.title}
                authToken={authToken}
                currentUserId={currentUser.user_id}
                onBack={() => {
                  setActiveChat(null);
                  refreshUnread();
                }}
                onOpenUserProfile={(uid) => setViewingProfileUserId(uid)}
                onNotify={showToast}
              />
            ) : settingsOpen ? (
              <SettingsScreen
                authToken={authToken}
                currentUser={currentUser}
                onBack={() => setSettingsOpen(false)}
                onNotify={showToast}
                onSignOut={handleSignOut}
              />
            ) : selectedListingId ? (
              <ListingDetailScreen
                listingId={selectedListingId}
                authToken={authToken}
                currentUserId={currentUser.user_id}
                isOffline={isOffline}
                onBack={() => setSelectedListingId(null)}
                onOpenChat={openChat}
                onOpenUserProfile={(uid) => setViewingProfileUserId(uid)}
                onEditListing={(listing) => {
                  setSelectedListingId(null);
                  setEditingListing(listing);
                }}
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
                onNotify={showToast}
                onUnreadChange={setTotalUnread}
              />
            ) : (
              <MyActivityScreen
                authToken={authToken}
                currentUser={currentUser}
                onOpenListing={(id) => setSelectedListingId(id)}
                onEditListing={openEditListingById}
                onOpenSettings={() => setSettingsOpen(true)}
                onNotify={showToast}
              />
            )}
          </View>

          <ToastBanner
            toast={toast}
            onDismiss={dismissToast}
            bottomOffset={activeChat || settingsOpen || editingListing || viewingProfileUserId ? 20 : 68}
          />

          {!activeChat && !settingsOpen && !editingListing && !viewingProfileUserId ? (
            <View
              style={[
                styles.tabBar,
                { backgroundColor: colors.surface, borderTopColor: colors.border },
              ]}
            >
              {TABS.map((tab) => {
                const active = activeTab === tab.key && !selectedListingId;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => {
                      setSelectedListingId(null);
                      setActiveTab(tab.key);
                    }}
                    style={[
                      styles.tabBtn,
                      active && { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <View style={styles.iconWrap}>
                      <Ionicons
                        name={tab.icon}
                        size={19}
                        color={active ? colors.primary : colors.textSecondary}
                      />
                      {tab.key === 'chats' && totalUnread > 0 ? (
                        <View style={[styles.tabBadge, { backgroundColor: colors.badgeRed }]}>
                          <Text style={styles.tabBadgeText}>
                            {totalUnread > 99 ? '99+' : totalUnread}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.tabText,
                        { color: active ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </>
      )}
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppShell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  bootWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootText: {
    color: '#CBE3D5',
    fontSize: 12,
    marginTop: 10,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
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
  iconWrap: {
    position: 'relative',
  },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  tabText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
