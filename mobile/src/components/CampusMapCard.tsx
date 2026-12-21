import React, { useState } from 'react';
import { Dimensions, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MEETUP_ZONE_COORDS, NDMU_COLORS, NDMU_RADIUS } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';

interface Props {
  selectedZone: string;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const CampusMapCard: React.FC<Props> = ({ selectedZone }) => {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const coord = MEETUP_ZONE_COORDS[selectedZone];

  const renderPin = (large = false) => {
    if (!coord) return null;
    const size = large ? 32 : 24;
    return (
      <View
        pointerEvents="none"
        style={[
          styles.pinAnchor,
          {
            left: coord.x,
            top: coord.y,
            transform: [{ translateX: -size / 2 }, { translateY: -size }],
          },
        ]}
      >
        <View
          style={[
            styles.pinBubble,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: NDMU_COLORS.goldBright,
              borderColor: NDMU_COLORS.primaryDark,
            },
          ]}
        >
          <Ionicons name="location" size={large ? 18 : 14} color={NDMU_COLORS.primaryDark} />
        </View>
      </View>
    );
  };

  return (
    <>
      <Pressable
        onPress={() => setExpanded(true)}
        style={[
          styles.card,
          { borderColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <View style={styles.mapFrame}>
          <Image
            source={require('../../assets/ndmu-campus-map.jpg')}
            style={styles.mapImage}
            resizeMode="cover"
          />
          {renderPin(false)}
          <View style={styles.captionBar}>
            <Ionicons name="map-outline" size={13} color="#FFFFFF" />
            <Text style={styles.captionText} numberOfLines={1}>
              {selectedZone || 'NDMU Campus Map'} • Tap to expand
            </Text>
          </View>
        </View>
      </Pressable>

      <Modal
        visible={expanded}
        transparent
        animationType="fade"
        onRequestClose={() => setExpanded(false)}
        statusBarTranslucent
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalTopBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>NDMU Campus Meetup Map</Text>
              <Text style={styles.modalSub} numberOfLines={1}>
                Pinned: {selectedZone || 'Custom On-Campus Location'}
              </Text>
            </View>
            <Pressable
              onPress={() => setExpanded(false)}
              hitSlop={12}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.modalMapWrap}>
            <Image
              source={require('../../assets/ndmu-campus-map.jpg')}
              style={styles.modalMapImage}
              resizeMode="cover"
            />
            {renderPin(true)}
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.md,
    overflow: 'hidden',
  },
  mapFrame: {
    width: '100%',
    aspectRatio: 1.05,
    position: 'relative',
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  pinAnchor: {
    position: 'absolute',
    zIndex: 5,
  },
  pinBubble: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 5,
  },
  captionBar: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(18, 46, 34, 0.86)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: NDMU_RADIUS.pill,
  },
  captionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  modalTopBar: {
    position: 'absolute',
    top: 46,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  modalSub: { color: '#E9C46A', fontSize: 12, fontWeight: '600', marginTop: 2 },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalMapWrap: {
    width: SCREEN_WIDTH - 28,
    aspectRatio: 0.91,
    borderRadius: NDMU_RADIUS.md,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1.5,
    borderColor: '#E9C46A',
  },
  modalMapImage: {
    width: '100%',
    height: '100%',
  },
});
