import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { compressAndUploadImage } from '../services/cloudinary';
import { CONDITION_TAGS, NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { ConditionTag } from '../types';

interface Props {
  authToken: string;
  isOffline: boolean;
  onCreated: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export const CreateListingScreen: React.FC<Props> = ({
  authToken,
  isOffline,
  onCreated,
  onNotify,
}) => {
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [conditionTag, setConditionTag] = useState<ConditionTag>('Good');
  const [subjectMode, setSubjectMode] = useState<'none' | 'community' | 'custom'>('none');
  const [customSubject, setCustomSubject] = useState('');
  const [localImageUri, setLocalImageUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pickPhoto = async (withCrop = false) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      onNotify('Please allow photo access to attach a listing image.', 'error');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: withCrop,
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setLocalImageUri(result.assets[0].uri);
      onNotify(
        withCrop ? 'Cropped photo ready to publish.' : 'Photo selected and ready to publish.',
        'info'
      );
    }
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      onNotify('Please allow camera access to snap a photo.', 'error');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: false,
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setLocalImageUri(result.assets[0].uri);
      onNotify('Photo captured and ready to publish.', 'info');
    }
  };

  const handleSubmit = async () => {
    if (isOffline) {
      onNotify('Reconnect to the network before posting a new listing.', 'error');
      return;
    }
    const numericPrice = Number(price);
    if (title.trim().length < 3 || description.trim().length < 5 || Number.isNaN(numericPrice) || numericPrice < 0) {
      onNotify('Enter a valid title (3+ chars), description (5+ chars), and PHP price.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl: string | null = null;
      if (localImageUri) {
        imageUrl = await compressAndUploadImage(localImageUri, authToken);
      }

      const resolvedSubject =
        subjectMode === 'community'
          ? 'Community'
          : subjectMode === 'custom'
          ? customSubject.trim() || null
          : null;

      const res = await api.createListing(
        {
          title: title.trim(),
          description: description.trim(),
          price: numericPrice,
          condition_tag: conditionTag,
          subject_tag: resolvedSubject,
          image_url: imageUrl,
        },
        authToken
      );

      if (res.listing.status === 'flagged') {
        onNotify('Listing submitted — flagged by AI screening for OSAS review.', 'info');
      } else {
        onNotify('Listing published to the NDMU catalog!', 'success');
      }
      setTitle('');
      setDescription('');
      setPrice('');
      setLocalImageUri(null);
      setSubjectMode('none');
      setCustomSubject('');
      onCreated();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not post listing.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.heading, { color: colors.primary }]}>Post an Item</Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>
        Course materials or campus community items • Photos auto-compressed to 1080px JPEG.
      </Text>

      <Text style={[styles.label, { color: colors.textPrimary }]}>Title</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Casio fx-991ES PLUS Calculator"
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary },
        ]}
      />

      <Text style={[styles.label, { color: colors.textPrimary }]}>Description</Text>
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="Condition notes, edition, included accessories..."
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          styles.textArea,
          { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary },
        ]}
        multiline
      />

      <Text style={[styles.label, { color: colors.textPrimary }]}>Price (PHP)</Text>
      <TextInput
        value={price}
        onChangeText={setPrice}
        placeholder="e.g. 450"
        placeholderTextColor={colors.textMuted}
        keyboardType="numeric"
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary },
        ]}
      />

      <Text style={[styles.label, { color: colors.textPrimary }]}>Condition</Text>
      <View style={styles.chipWrap}>
        {CONDITION_TAGS.map((tag) => {
          const active = conditionTag === tag;
          return (
            <Pressable
              key={tag}
              onPress={() => setConditionTag(tag)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {tag}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.label, { color: colors.textPrimary }]}>Subject</Text>
      <View style={styles.chipWrap}>
        {(
          [
            { key: 'none', label: 'None' },
            { key: 'community', label: 'Community' },
            { key: 'custom', label: 'Custom' },
          ] as const
        ).map((opt) => {
          const active = subjectMode === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setSubjectMode(opt.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {subjectMode === 'custom' ? (
        <TextInput
          value={customSubject}
          onChangeText={setCustomSubject}
          placeholder="Enter subject code or topic (e.g. IT 301, Anatomy, NSTP)"
          placeholderTextColor={colors.textMuted}
          maxLength={60}
          style={[
            styles.input,
            {
              marginTop: 8,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
            },
          ]}
        />
      ) : null}

      <Text style={[styles.label, { color: colors.textPrimary }]}>Item Photo (Optional)</Text>
      <View style={styles.photoRow}>
        <Pressable
          onPress={takePhoto}
          style={[
            styles.photoBtn,
            { flex: 1, backgroundColor: colors.primarySoft, borderColor: colors.primary },
          ]}
        >
          <Text style={[styles.photoBtnText, { color: colors.textPrimary }]}>Take Photo</Text>
        </Pressable>
        <Pressable
          onPress={() => pickPhoto(false)}
          style={[
            styles.photoBtn,
            { flex: 1, backgroundColor: colors.primarySoft, borderColor: colors.primary },
          ]}
        >
          <Text style={[styles.photoBtnText, { color: colors.textPrimary }]}>
            {localImageUri ? 'Change Photo' : 'Pick Gallery'}
          </Text>
        </Pressable>
      </View>
      {localImageUri ? (
        <View style={styles.previewWrap}>
          <Image source={{ uri: localImageUri }} style={styles.preview} resizeMode="cover" />
          <View style={styles.previewActions}>
            <Pressable
              onPress={() => pickPhoto(true)}
              style={[
                styles.cropBtn,
                { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
              ]}
            >
              <Text style={[styles.cropBtnText, { color: colors.gold }]}>Crop Photo</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setLocalImageUri(null);
                onNotify('Photo removed.', 'info');
              }}
              style={[
                styles.removeBtn,
                { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
              ]}
            >
              <Text style={[styles.removeBtnText, { color: colors.dangerText }]}>Remove</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Pressable
        onPress={handleSubmit}
        disabled={submitting || isOffline}
        style={[
          styles.submitBtn,
          { backgroundColor: colors.primary },
          (submitting || isOffline) && styles.submitDisabled,
        ]}
      >
        {submitting ? (
          <ActivityIndicator color={NDMU_COLORS.white} />
        ) : (
          <Text style={styles.submitText}>Publish Listing</Text>
        )}
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NDMU_COLORS.background,
  },
  content: {
    padding: NDMU_SPACING.lg,
    paddingBottom: 36,
  },
  heading: {
    color: NDMU_COLORS.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  sub: {
    color: NDMU_COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
    marginBottom: NDMU_SPACING.md,
  },
  label: {
    color: NDMU_COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: NDMU_SPACING.md,
    marginBottom: 6,
  },
  input: {
    backgroundColor: NDMU_COLORS.surface,
    borderWidth: 1,
    borderColor: NDMU_COLORS.border,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: NDMU_COLORS.textPrimary,
  },
  textArea: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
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
  photoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  photoBtn: {
    borderWidth: 1,
    borderColor: NDMU_COLORS.primary,
    borderStyle: 'dashed',
    borderRadius: NDMU_RADIUS.sm,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: NDMU_COLORS.primarySoft,
  },
  photoBtnText: {
    color: NDMU_COLORS.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  previewWrap: {
    marginTop: 10,
  },
  preview: {
    width: '100%',
    height: 170,
    borderRadius: NDMU_RADIUS.sm,
  },
  previewActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  cropBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: NDMU_RADIUS.sm,
    borderWidth: 1,
    borderColor: NDMU_COLORS.gold,
    backgroundColor: NDMU_COLORS.goldSoft,
    alignItems: 'center',
  },
  cropBtnText: {
    color: '#855D00',
    fontSize: 12,
    fontWeight: '700',
  },
  removeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: NDMU_RADIUS.sm,
    borderWidth: 1,
    borderColor: NDMU_COLORS.dangerBorder,
    backgroundColor: NDMU_COLORS.dangerBg,
    alignItems: 'center',
  },
  removeBtnText: {
    color: NDMU_COLORS.dangerText,
    fontSize: 12,
    fontWeight: '700',
  },
  submitBtn: {
    marginTop: 22,
    backgroundColor: NDMU_COLORS.primary,
    paddingVertical: 14,
    borderRadius: NDMU_RADIUS.md,
    alignItems: 'center',
  },
  submitDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: NDMU_COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
});
