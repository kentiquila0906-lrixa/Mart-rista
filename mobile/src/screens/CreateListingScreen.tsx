import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { BackButton } from '../components/BackButton';
import { ToastTone } from '../components/ToastBanner';
import { api } from '../services/api';
import { compressAndUploadImage } from '../services/cloudinary';
import { CONDITION_TAGS, NDMU_COLORS, NDMU_RADIUS, NDMU_SPACING } from '../theme/ndmuTheme';
import { useTheme } from '../theme/ThemeContext';
import { College, ConditionTag, ListingDetail } from '../types';

interface Props {
  authToken: string;
  isOffline: boolean;
  editingListing?: ListingDetail | null;
  onCreated: () => void;
  onCancelEdit?: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export const CreateListingScreen: React.FC<Props> = ({
  authToken,
  isOffline,
  editingListing,
  onCreated,
  onCancelEdit,
  onNotify,
}) => {
  const { colors } = useTheme();
  const isEditing = Boolean(editingListing);

  const [title, setTitle] = useState(editingListing?.title || '');
  const [description, setDescription] = useState(editingListing?.description || '');
  const [price, setPrice] = useState(
    editingListing ? Number(editingListing.price).toFixed(2) : ''
  );
  const [quantity, setQuantity] = useState(
    editingListing?.quantity ? String(editingListing.quantity) : '1'
  );
  const [conditionTag, setConditionTag] = useState<ConditionTag>(
    editingListing?.condition_tag || 'Good'
  );
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string | null>(
    editingListing?.college_id || null
  );
  const [subjectMode, setSubjectMode] = useState<'none' | 'custom'>(
    editingListing?.subject_tag ? 'custom' : 'none'
  );
  const [customSubject, setCustomSubject] = useState(editingListing?.subject_tag || '');
  const [localImageUri, setLocalImageUri] = useState<string | null>(
    editingListing?.image_url || null
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getColleges()
      .then((res) => setColleges(res.colleges))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (editingListing) {
      setTitle(editingListing.title || '');
      setDescription(editingListing.description || '');
      setPrice(Number(editingListing.price).toFixed(2));
      setQuantity(String(editingListing.quantity ?? 1));
      setConditionTag(editingListing.condition_tag || 'Good');
      setSelectedCollegeId(editingListing.college_id || null);
      if (editingListing.subject_tag) {
        setSubjectMode('custom');
        setCustomSubject(editingListing.subject_tag);
      } else {
        setSubjectMode('none');
        setCustomSubject('');
      }
      setLocalImageUri(editingListing.image_url || null);
    }
  }, [editingListing]);

  const handlePriceBlur = () => {
    const cleaned = price.trim().replace(/,/g, '');
    if (!cleaned) return;
    const num = Number(cleaned);
    if (!Number.isNaN(num) && num >= 0) {
      setPrice(num.toFixed(2));
    }
  };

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
      onNotify('Reconnect to the network before saving a listing.', 'error');
      return;
    }
    const cleanedPrice = price.trim().replace(/,/g, '');
    const numericPrice = Number(cleanedPrice);
    const parsedQty = parseInt(quantity.trim(), 10);

    if (
      title.trim().length < 3 ||
      description.trim().length < 5 ||
      !cleanedPrice ||
      Number.isNaN(numericPrice) ||
      numericPrice < 0
    ) {
      onNotify('Enter a valid title (3+ chars), description (5+ chars), and PHP price.', 'error');
      return;
    }
    if (Number.isNaN(parsedQty) || parsedQty < 1 || parsedQty > 999) {
      onNotify('Quantity must be between 1 and 999.', 'error');
      return;
    }

    const formattedPrice = Number(numericPrice.toFixed(2));
    setPrice(formattedPrice.toFixed(2));

    setSubmitting(true);
    try {
      let imageUrl: string | null = null;
      if (localImageUri) {
        if (localImageUri.startsWith('https://res.cloudinary.com/')) {
          imageUrl = localImageUri;
        } else {
          imageUrl = await compressAndUploadImage(localImageUri, authToken);
        }
      }

      const resolvedSubject =
        subjectMode === 'custom' ? customSubject.trim() || null : null;

      if (isEditing && editingListing) {
        const res = await api.updateListing(
          editingListing.listing_id,
          {
            title: title.trim(),
            description: description.trim(),
            price: formattedPrice,
            quantity: parsedQty,
            condition_tag: conditionTag,
            college_id: selectedCollegeId,
            subject_tag: resolvedSubject,
            image_url: imageUrl,
          },
          authToken
        );
        if (res.listing.status === 'flagged') {
          onNotify('Listing updated — flagged by AI screening for OSAS review.', 'info');
        } else {
          onNotify('Listing updated successfully!', 'success');
        }
        onCreated();
      } else {
        const res = await api.createListing(
          {
            title: title.trim(),
            description: description.trim(),
            price: formattedPrice,
            quantity: parsedQty,
            condition_tag: conditionTag,
            college_id: selectedCollegeId,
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
        setQuantity('1');
        setSelectedCollegeId(null);
        setLocalImageUri(null);
        setSubjectMode('none');
        setCustomSubject('');
        onCreated();
      }
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : isEditing ? 'Could not update listing.' : 'Could not post listing.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          {isEditing && onCancelEdit ? (
            <View style={styles.headerBack}>
              <BackButton onPress={onCancelEdit} />
            </View>
          ) : null}
          <Text style={[styles.heading, { color: colors.primary }]}>
            {isEditing ? 'Update Listing' : 'Post an Item'}
          </Text>
        </View>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          Course materials or campus essentials • Photos auto-compressed to 1080px JPEG.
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

        <View style={styles.rowFields}>
          <View style={{ flex: 2 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Price (PHP)</Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              onBlur={handlePriceBlur}
              placeholder="e.g. 350.00"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              style={[
                styles.input,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary },
              ]}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Quantity</Text>
            <TextInput
              value={quantity}
              onChangeText={(val) => setQuantity(val.replace(/[^0-9]/g, ''))}
              placeholder="1"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={3}
              style={[
                styles.input,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary },
              ]}
            />
          </View>
        </View>
        {price.trim() && !Number.isNaN(Number(price.replace(/,/g, ''))) ? (
          <Text style={[styles.pricePreview, { color: colors.primary }]}>
            Listed price: {Number(price.replace(/,/g, '')).toFixed(2)} PHP
          </Text>
        ) : null}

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

        <Text style={[styles.label, { color: colors.textPrimary }]}>Departments</Text>
        <View style={styles.chipWrap}>
          <Pressable
            onPress={() => setSelectedCollegeId(null)}
            style={[
              styles.chip,
              {
                backgroundColor: selectedCollegeId === null ? colors.primary : colors.surface,
                borderColor: selectedCollegeId === null ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: selectedCollegeId === null ? '#FFFFFF' : colors.textPrimary },
              ]}
            >
              All / None
            </Text>
          </Pressable>
          {colleges.map((col) => {
            const active = selectedCollegeId === col.college_id;
            return (
              <Pressable
                key={col.college_id}
                onPress={() => setSelectedCollegeId(col.college_id)}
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
                  {col.college_code}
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
                  styles.cropBtn,
                  { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
                ]}
              >
                <Text style={[styles.cropBtnText, { color: colors.dangerText }]}>Remove</Text>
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
            (submitting || isOffline) && styles.disabled,
          ]}
        >
          {submitting ? (
            <ActivityIndicator color={NDMU_COLORS.white} />
          ) : (
            <Text style={styles.submitText}>
              {isEditing ? 'Save Changes' : 'Publish Listing'}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: NDMU_SPACING.lg, paddingBottom: 44 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    minHeight: 36,
  },
  headerBack: {
    position: 'absolute',
    left: 0,
    zIndex: 2,
  },
  heading: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 12, marginTop: 4, textAlign: 'center' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  rowFields: { flexDirection: 'row', gap: 10 },
  pricePreview: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  textArea: { minHeight: 88, textAlignVertical: 'top' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: NDMU_RADIUS.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: '600' },
  photoRow: { flexDirection: 'row', gap: 10 },
  photoBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: NDMU_RADIUS.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  photoBtnText: { fontWeight: '700', fontSize: 13 },
  previewWrap: { marginTop: 10 },
  preview: { width: '100%', height: 180, borderRadius: NDMU_RADIUS.sm },
  previewActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cropBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  cropBtnText: { fontSize: 12, fontWeight: '700' },
  submitBtn: {
    marginTop: 22,
    borderRadius: NDMU_RADIUS.sm,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabled: { opacity: 0.5 },
  submitText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
});
