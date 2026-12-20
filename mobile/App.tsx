import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { DevUserSwitcher } from './src/components/DevUserSwitcher';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { ChatsListScreen } from './src/screens/ChatsListScreen';
import { CreateListingScreen } from './src/screens/CreateListingScreen';
import { ListingDetailScreen } from './src/screens/ListingDetailScreen';
import { api } from './src/services/api';
import { NDMU_COLORS, NDMU_SPACING } from './src/theme/ndmuTheme';
import { ChatRoom, DevUser } from './src/types';

type ActiveTab = 'catalog' | 'sell' | 'chats';

const FALLBACK_USERS: DevUser[] = [
  {
    user_id: '22222222-2222-4222-8222-222222222222',
    email: 'juan.delacruz@ndmu.edu.ph',
    full_name: 'Juan Dela Cruz',
    role: 'student',
    credibility_score: 5.0,
    account_status: 'active',
    college_code: 'CHS',
  },
  {
    user_id: '11111111-1111-4111-8111-111111111111',
    email: 'maria.santos@ndmu.edu.ph',
    full_name: 'Maria Santos',
    role: 'student',
    credibility_score: 4.85,
    account_status: 'active',
    college_code: 'CEAC',
  },
];

export default function App() {
  const [devUsers, setDevUsers] = useState<DevUser[]>(FALLBACK_USERS);
  const [activeUser, setActiveUser] = useState<DevUser>(FALLBACK_USERS[0]);
  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<{ room: ChatRoom; title: string } | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    api
      .getDevUsers()
      .then((res) => {
        const students = res.users.filter((u) => u.role === 'student');
        if (students.length > 0) {
          setDevUsers(res.users);
          setActiveUser(students[0]);
        }
      })
      .catch(() => {});
  }, []);

  const openChat = (room: ChatRoom, title: string) => {
    setActiveChat({ room, title });
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style="light" />

        {/* Phase 4 Dev User Switcher Pill (removed in Phase 6 OTP lock-in) */}
        <DevUserSwitcher
          users={devUsers}
          activeUser={activeUser}
          onSelectUser={(u) => {
            setActiveUser(u);
            setActiveChat(null);
          }}
        />

        {/* Official NDMU Green Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>Mart-rista</Text>
            <Text style={styles.subtitle}>NDMU Closed-Loop Student Marketplace</Text>
          </View>
          <View style={styles.verifiedPill}>
            <Text style={styles.verifiedText}>@ndmu.edu.ph</Text>
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.content}>
          {activeChat ? (
            <ChatScreen
              room={activeChat.room}
              listingTitle={activeChat.title}
              devUserId={activeUser.user_id}
              onBack={() => setActiveChat(null)}
            />
          ) : selectedListingId ? (
            <ListingDetailScreen
              listingId={selectedListingId}
              devUserId={activeUser.user_id}
              isOffline={isOffline}
              onBack={() => setSelectedListingId(null)}
              onOpenChat={openChat}
            />
          ) : activeTab === 'catalog' ? (
            <CatalogScreen
              devUserId={activeUser.user_id}
              onOpenListing={(item) => setSelectedListingId(item.listing_id)}
              onOfflineChange={setIsOffline}
            />
          ) : activeTab === 'sell' ? (
            <CreateListingScreen
              devUserId={activeUser.user_id}
              isOffline={isOffline}
              onCreated={() => setActiveTab('catalog')}
            />
          ) : (
            <ChatsListScreen devUserId={activeUser.user_id} onOpenChat={openChat} />
          )}
        </View>

        {/* Bottom Navigation Bar */}
        {!activeChat ? (
          <View style={styles.tabBar}>
            {(
              [
                { key: 'catalog', label: 'Catalog' },
                { key: 'sell', label: 'Post Item' },
                { key: 'chats', label: 'Chats' },
              ] as const
            ).map((tab) => {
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
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NDMU_COLORS.primaryDark,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  verifiedPill: {
    backgroundColor: NDMU_COLORS.primaryDark,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBright,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedText: {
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
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: NDMU_COLORS.primarySoft,
  },
  tabText: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: NDMU_COLORS.primary,
  },
});
