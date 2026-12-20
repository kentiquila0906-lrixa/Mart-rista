import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';

interface Props {
  message: string;
}

export const SafetyWarningBanner: React.FC<Props> = ({ message }) => (
  <View style={styles.banner}>
    <Text style={styles.title}>NDMU Campus Safety Advisory</Text>
    <Text style={styles.body}>{message}</Text>
  </View>
);

const styles = StyleSheet.create({
  banner: {
    backgroundColor: NDMU_COLORS.warningBg,
    borderWidth: 1,
    borderColor: NDMU_COLORS.warningBorder,
    borderRadius: NDMU_RADIUS.sm,
    padding: NDMU_SPACING.md,
    marginHorizontal: NDMU_SPACING.md,
    marginVertical: NDMU_SPACING.sm,
  },
  title: {
    color: NDMU_COLORS.warningText,
    fontWeight: '700',
    fontSize: 12,
    marginBottom: 2,
  },
  body: {
    color: NDMU_COLORS.warningText,
    fontSize: 12,
    lineHeight: 17,
  },
});
