import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { DevUser } from '../types';

interface Props {
  user: DevUser;
  onFinish: () => void;
}

const SLIDES: {
  icon: keyof typeof Ionicons.glyphMap;
  badge: string;
  title: string;
  body: string;
}[] = [
  {
    icon: 'storefront-outline',
    badge: '1 of 4 • Catalog & AI Search',
    title: 'Find Campus Items Naturally',
    body: 'Use the Catalog tab to browse course materials and everyday student items, filter by NDMU’s 5 colleges (CEAC, CAS, CBGA, CED, CHS), or type natural phrases like "scientific calculator" or "nursing coat".',
  },
  {
    icon: 'add-circle-outline',
    badge: '2 of 4 • Post Items',
    title: 'List Your Items in Seconds',
    body: 'Tap the Post tab to list textbooks, lab gear, uniforms, or campus snacks. Snap a photo with your camera or pick from your gallery — images auto-compress for fast uploads.',
  },
  {
    icon: 'chatbubbles-outline',
    badge: '3 of 4 • Listing-Bound Chats',
    title: 'Organized, Safe Negotiations',
    body: 'Tap the Chats tab to view every Buyer ↔ Seller conversation neatly separated per listing, with built-in NDMU safety advisories to keep meetups inside campus.',
  },
  {
    icon: 'shield-checkmark-outline',
    badge: '4 of 4 • Meetups & Activity',
    title: '0% Commission On-Campus Handoffs',
    body: 'Meet safely at official NDMU campus locations (Alunan/Pantua Gates, Canteens, SMC/BRC Halls, Gymnasium, or a custom on-campus spot) using Cash on Meetup or QR Ph. Track your listings, transactions, and NDMU Credibility Score in the User tab.',
  },
];

export const AppBriefingScreen: React.FC<Props> = ({ user, onFinish }) => {
  const [index, setIndex] = useState(0);
  const current = SLIDES[index];
  const isLast = index === SLIDES.length - 1;
  const firstName = user.first_name || user.full_name.split(' ')[0];

  return (
    <View style={styles.container}>
      <View style={styles.topHero}>
        <Image
          source={require('../../assets/icon.png')}
          style={{
            width: 56,
            height: 56,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: NDMU_COLORS.goldBright,
            marginBottom: 10,
          }}
          resizeMode="cover"
        />
        <Text style={styles.welcomeLabel}>WELCOME TO MART-RISTA</Text>
        <Text style={styles.welcomeName}>Hi, {firstName}!</Text>
        <Text style={styles.welcomeSub}>
          Your @ndmu.edu.ph account is verified. Here is a quick tour of how the app works:
        </Text>
      </View>

      <View style={styles.slideCard}>
        <View style={styles.iconCircle}>
          <Ionicons name={current.icon} size={34} color={NDMU_COLORS.primary} />
        </View>
        <View style={styles.stepBadge}>
          <Text style={styles.stepBadgeText}>{current.badge}</Text>
        </View>
        <Text style={styles.slideTitle}>{current.title}</Text>
        <Text style={styles.slideBody}>{current.body}</Text>

        <View style={styles.dotsRow}>
          {SLIDES.map((s, idx) => (
            <View
              key={s.badge}
              style={[styles.dot, idx === index && styles.dotActive]}
            />
          ))}
        </View>
      </View>

      <View style={styles.footerRow}>
        <Pressable onPress={onFinish} style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip Tour</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            if (isLast) onFinish();
            else setIndex((prev) => prev + 1);
          }}
          style={styles.nextBtn}
        >
          <Text style={styles.nextText}>{isLast ? 'Start Exploring' : 'Next →'}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NDMU_COLORS.background,
    padding: NDMU_SPACING.lg,
    justifyContent: 'space-between',
  },
  topHero: {
    backgroundColor: NDMU_COLORS.primary,
    borderRadius: NDMU_RADIUS.lg,
    borderBottomWidth: 3,
    borderBottomColor: NDMU_COLORS.goldBright,
    padding: NDMU_SPACING.lg,
    marginTop: 8,
  },
  welcomeLabel: {
    color: NDMU_COLORS.goldBright,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  welcomeName: {
    color: NDMU_COLORS.white,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  welcomeSub: {
    color: '#CBE3D5',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },
  slideCard: {
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.lg,
    padding: NDMU_SPACING.xl,
    alignItems: 'center',
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: NDMU_COLORS.primarySoft,
    borderWidth: 2,
    borderColor: NDMU_COLORS.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  stepBadge: {
    backgroundColor: NDMU_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: NDMU_COLORS.goldBorder,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: NDMU_RADIUS.pill,
    marginBottom: 10,
  },
  stepBadgeText: {
    color: '#855D00',
    fontSize: 11,
    fontWeight: '700',
  },
  slideTitle: {
    color: NDMU_COLORS.primary,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  slideBody: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: NDMU_COLORS.border,
  },
  dotActive: {
    width: 22,
    backgroundColor: NDMU_COLORS.primary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  skipBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  skipText: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  nextBtn: {
    flex: 1,
    backgroundColor: NDMU_COLORS.primary,
    paddingVertical: 13,
    borderRadius: NDMU_RADIUS.md,
    alignItems: 'center',
  },
  nextText: {
    color: NDMU_COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
});
