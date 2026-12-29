import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { BackButton } from '../components/BackButton';
import { ToastTone } from '../components/ToastBanner';
import { NDMU_COURSES } from '../constants/ndmuCourses';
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
  const [conditionOpen, setConditionOpen] = useState(false);

  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string | null>(
    editingListing?.college_id || null
  );
  const [collegeOpen, setCollegeOpen] = useState(false);

  const [selectedCourses, setSelectedCourses] = useState<string[]>(
    editingListing?.course_tags || []
  );
  const [courseOpen, setCourseOpen] = useState(false);
  const [courseSearch, setCourseSearch] = useState('');
  const courseInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const initialImages =
    editingListing?.image_urls && editingListing.image_urls.length > 0
      ? editingListing.image_urls.slice(0, 4)
      : editingListing?.image_url
      ? [editingListing.image_url]
      : [];
  const [imageUris, setImageUris] = useState<string[]>(initialImages);
  const [submitting, setSubmitting] = useState(false);

  const MAX_PHOTOS = 4;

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
      setSelectedCourses(editingListing.course_tags || []);
      setImageUris(
        editingListing.image_urls && editingListing.image_urls.length > 0
          ? editingListing.image_urls.slice(0, 4)
          : editingListing.image_url
          ? [editingListing.image_url]
          : []
      );
    }
  }, [editingListing]);

  const selectedCollege = colleges.find((c) => c.college_id === selectedCollegeId);

  const coursesForSelectedCollege = useMemo(() => {
    if (!selectedCollege) return NDMU_COURSES;
    return NDMU_COURSES.filter((c) => c.college === selectedCollege.college_code);
  }, [selectedCollege]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return coursesForSelectedCollege;
    return coursesForSelectedCollege.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    );
  }, [courseSearch, coursesForSelectedCollege]);

  const toggleCourse = (code: string) => {
    setSelectedCourses((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSelectCollege = (college: College | null) => {
    setSelectedCollegeId(college ? college.college_id : null);
    setCollegeOpen(false);
    if (college) {
      const allowedCodes = new Set(
        NDMU_COURSES.filter((c) => c.college === college.college_code).map((c) => c.code)
      );
      setSelectedCourses((prev) => prev.filter((code) => allowedCodes.has(code)));
    }
  };

  const closeAllDropdowns = () => {
    setConditionOpen(false);
    setCollegeOpen(false);
    setCourseOpen(false);
    setCourseSearch('');
  };

  const handlePriceBlur = () => {
    const cleaned = price.trim().replace(/,/g, '');
    if (!cleaned) return;
    const num = Number(cleaned);
    if (!Number.isNaN(num) && num >= 0) {
      setPrice(num.toFixed(2));
    }
  };

  const pickPhoto = async (replaceIndex?: number, withCrop = false) => {
    if (replaceIndex === undefined && imageUris.length >= MAX_PHOTOS) {
      onNotify(`Maximum of ${MAX_PHOTOS} photos per listing.`, 'info');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      onNotify('Please allow photo access to attach listing images.', 'error');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: withCrop,
      allowsMultipleSelection: replaceIndex === undefined && !withCrop,
      selectionLimit:
        replaceIndex === undefined && !withCrop ? Math.max(1, MAX_PHOTOS - imageUris.length) : 1,
      quality: 0.85,
    });

    if (!result.canceled && result.assets.length > 0) {
      if (replaceIndex !== undefined) {
        const nextUri = result.assets[0].uri;
        setImageUris((prev) => prev.map((u, i) => (i === replaceIndex ? nextUri : u)));
        onNotify(withCrop ? 'Photo cropped and updated.' : 'Photo updated.', 'info');
      } else {
        const picked = result.assets.map((a) => a.uri);
        setImageUris((prev) => [...prev, ...picked].slice(0, MAX_PHOTOS));
        onNotify(
          picked.length > 1
            ? `Added ${picked.length} photos (max ${MAX_PHOTOS}).`
            : 'Photo added and ready to publish.',
          'info'
        );
      }
    }
  };

  const takePhoto = async () => {
    if (imageUris.length >= MAX_PHOTOS) {
      onNotify(`Maximum of ${MAX_PHOTOS} photos per listing.`, 'info');
      return;
    }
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
      setImageUris((prev) => [...prev, result.assets[0].uri].slice(0, MAX_PHOTOS));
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
    closeAllDropdowns();

    setSubmitting(true);
    try {
      const uploadedUrls: string[] = [];
      for (const uri of imageUris.slice(0, MAX_PHOTOS)) {
        if (uri.startsWith('https://res.cloudinary.com/')) {
          uploadedUrls.push(uri);
        } else {
          const url = await compressAndUploadImage(uri, authToken);
          uploadedUrls.push(url);
        }
      }
      const primaryImageUrl = uploadedUrls[0] || null;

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
            course_tags: selectedCourses,
            image_url: primaryImageUrl,
            image_urls: uploadedUrls,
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
            course_tags: selectedCourses,
            image_url: primaryImageUrl,
            image_urls: uploadedUrls,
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
        setSelectedCourses([]);
        setImageUris([]);
        onCreated();
      }
    } catch (err: unknown) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEditing
          ? 'Could not update listing.'
          : 'Could not post listing.',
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
        nestedScrollEnabled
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
          onFocus={closeAllDropdowns}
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
          onFocus={closeAllDropdowns}
          placeholder="Condition notes, edition, included accessories..."
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            styles.textArea,
            { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary },
          ]}
          multiline
        />

        {/* ALIGNED ROW 1: Price (PHP) | Qty | Condition (Dropdown) */}
        <View style={styles.rowFields}>
          <View style={{ flex: 1.35 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Price (PHP)</Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              onFocus={closeAllDropdowns}
              onBlur={handlePriceBlur}
              placeholder="350.00"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              style={[
                styles.input,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary },
              ]}
            />
          </View>
          <View style={{ flex: 0.65 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Qty</Text>
            <TextInput
              value={quantity}
              onChangeText={(val) => setQuantity(val.replace(/[^0-9]/g, ''))}
              onFocus={closeAllDropdowns}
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
          <View style={{ flex: 1.2 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Condition</Text>
            <Pressable
              onPress={() => {
                setConditionOpen((prev) => !prev);
                setCollegeOpen(false);
                setCourseOpen(false);
              }}
              style={[
                styles.dropdownTrigger,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.dropdownText, { color: colors.textPrimary }]} numberOfLines={1}>
                {conditionTag}
              </Text>
              <Ionicons
                name={conditionOpen ? 'chevron-up' : 'chevron-down'}
                size={15}
                color={colors.textSecondary}
              />
            </Pressable>
          </View>
        </View>
        {price.trim() && !Number.isNaN(Number(price.replace(/,/g, ''))) ? (
          <Text style={[styles.pricePreview, { color: colors.primary }]}>
            Listed price: {Number(price.replace(/,/g, '')).toFixed(2)} PHP
          </Text>
        ) : null}

        {conditionOpen ? (
          <View
            style={[
              styles.dropdownPanel,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {CONDITION_TAGS.map((tag) => {
              const active = conditionTag === tag;
              return (
                <Pressable
                  key={tag}
                  onPress={() => {
                    setConditionTag(tag);
                    setConditionOpen(false);
                  }}
                  style={[
                    styles.dropdownItem,
                    { borderBottomColor: colors.border },
                    active && { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      { color: active ? colors.primary : colors.textPrimary },
                      active && { fontWeight: '700' },
                    ]}
                  >
                    {tag}
                  </Text>
                  {active ? <Ionicons name="checkmark" size={16} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* ALIGNED ROW 2: Colleges (Dropdown) | Course (Interactive Multi-Select Dropdown) */}
        <View style={styles.rowFields}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Colleges</Text>
            <Pressable
              onPress={() => {
                setCollegeOpen((prev) => !prev);
                setConditionOpen(false);
                setCourseOpen(false);
              }}
              style={[
                styles.dropdownTrigger,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.dropdownText, { color: colors.textPrimary }]} numberOfLines={1}>
                {selectedCollege ? selectedCollege.college_code : 'All / None'}
              </Text>
              <Ionicons
                name={collegeOpen ? 'chevron-up' : 'chevron-down'}
                size={15}
                color={colors.textSecondary}
              />
            </Pressable>
          </View>

          <View style={{ flex: 1.35 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Course</Text>
            {!courseOpen ? (
              /* First click opens scrollable multi-select WITHOUT popping keyboard yet */
              <Pressable
                onPress={() => {
                  setCourseOpen(true);
                  setConditionOpen(false);
                  setCollegeOpen(false);
                }}
                style={[
                  styles.dropdownTrigger,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text
                  style={[
                    styles.dropdownText,
                    { color: selectedCourses.length > 0 ? colors.textPrimary : colors.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {selectedCourses.length > 0
                    ? `${selectedCourses.length} selected (${selectedCourses.slice(0, 2).join(', ')})`
                    : 'Select courses...'}
                </Text>
                <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
              </Pressable>
            ) : (
              /* Second click focuses typing to live-filter the dropdown options */
              <View
                style={[
                  styles.courseInputWrap,
                  { backgroundColor: colors.surface, borderColor: colors.primary },
                ]}
              >
                <TextInput
                  ref={courseInputRef}
                  value={courseSearch}
                  onChangeText={setCourseSearch}
                  placeholder="Tap again to type (e.g. BSIT)"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  style={[styles.courseFilterInput, { color: colors.textPrimary }]}
                />
                <Pressable
                  onPress={() => {
                    setCourseOpen(false);
                    setCourseSearch('');
                  }}
                  hitSlop={8}
                >
                  <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                </Pressable>
              </View>
            )}
          </View>
        </View>

        {collegeOpen ? (
          <View
            style={[
              styles.dropdownPanel,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => handleSelectCollege(null)}
              style={[
                styles.dropdownItem,
                { borderBottomColor: colors.border },
                selectedCollegeId === null && { backgroundColor: colors.primarySoft },
              ]}
            >
              <Text
                style={[
                  styles.dropdownItemText,
                  { color: selectedCollegeId === null ? colors.primary : colors.textPrimary },
                  selectedCollegeId === null && { fontWeight: '700' },
                ]}
              >
                All / None
              </Text>
              {selectedCollegeId === null ? (
                <Ionicons name="checkmark" size={16} color={colors.primary} />
              ) : null}
            </Pressable>
            {colleges.map((col) => {
              const active = selectedCollegeId === col.college_id;
              return (
                <Pressable
                  key={col.college_id}
                  onPress={() => handleSelectCollege(col)}
                  style={[
                    styles.dropdownItem,
                    { borderBottomColor: colors.border },
                    active && { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      { color: active ? colors.primary : colors.textPrimary },
                      active && { fontWeight: '700' },
                    ]}
                    numberOfLines={1}
                  >
                    {col.college_code} — {col.college_name}
                  </Text>
                  {active ? <Ionicons name="checkmark" size={16} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {courseOpen ? (
          <View
            style={[
              styles.dropdownPanel,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.coursePanelHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.coursePanelHint, { color: colors.textSecondary }]}>
                {selectedCollege
                  ? `${selectedCollege.college_code} courses (${selectedCourses.length} selected)`
                  : `All NDMU courses (${selectedCourses.length} selected)`}
              </Text>
              <Pressable
                onPress={() => {
                  setCourseOpen(false);
                  setCourseSearch('');
                }}
              >
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>Done</Text>
              </Pressable>
            </View>
            <ScrollView
              style={{ maxHeight: 210 }}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {filteredCourses.length === 0 ? (
                <Text style={[styles.emptyCourseText, { color: colors.textMuted }]}>
                  No NDMU course matches "{courseSearch}".
                </Text>
              ) : (
                filteredCourses.map((c) => {
                  const selected = selectedCourses.includes(c.code);
                  return (
                    <Pressable
                      key={c.code}
                      onPress={() => toggleCourse(c.code)}
                      style={[
                        styles.dropdownItem,
                        { borderBottomColor: colors.border },
                        selected && { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text
                          style={[
                            styles.dropdownItemText,
                            { color: selected ? colors.primary : colors.textPrimary, fontWeight: '700' },
                          ]}
                        >
                          {c.code}
                        </Text>
                        <Text
                          style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}
                          numberOfLines={1}
                        >
                          {c.name}
                        </Text>
                      </View>
                      <Ionicons
                        name={selected ? 'checkbox' : 'square-outline'}
                        size={18}
                        color={selected ? colors.primary : colors.textMuted}
                      />
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        ) : null}

        {selectedCourses.length > 0 ? (
          <View style={styles.selectedCoursesWrap}>
            {selectedCourses.map((code) => (
              <Pressable
                key={code}
                onPress={() => toggleCourse(code)}
                style={[
                  styles.coursePill,
                  { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                ]}
              >
                <Text style={[styles.coursePillText, { color: colors.primary }]}>{code}</Text>
                <Ionicons name="close" size={13} color={colors.primary} />
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Item Photos ({imageUris.length}/{MAX_PHOTOS} max)
        </Text>
        <View style={styles.photoRow}>
          <Pressable
            onPress={takePhoto}
            disabled={imageUris.length >= MAX_PHOTOS}
            style={[
              styles.photoBtn,
              { flex: 1, backgroundColor: colors.primarySoft, borderColor: colors.primary },
              imageUris.length >= MAX_PHOTOS && styles.disabled,
            ]}
          >
            <Text style={[styles.photoBtnText, { color: colors.textPrimary }]}>Take Photo</Text>
          </Pressable>
          <Pressable
            onPress={() => pickPhoto(undefined, false)}
            disabled={imageUris.length >= MAX_PHOTOS}
            style={[
              styles.photoBtn,
              { flex: 1, backgroundColor: colors.primarySoft, borderColor: colors.primary },
              imageUris.length >= MAX_PHOTOS && styles.disabled,
            ]}
          >
            <Text style={[styles.photoBtnText, { color: colors.textPrimary }]}>
              {imageUris.length >= MAX_PHOTOS ? 'Limit Reached (4/4)' : 'Pick Gallery'}
            </Text>
          </Pressable>
        </View>
        {imageUris.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 10 }}
            contentContainerStyle={{ gap: 10 }}
          >
            {imageUris.map((uri, idx) => (
              <View
                key={`${uri}-${idx}`}
                style={{
                  width: 150,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: NDMU_RADIUS.sm,
                  overflow: 'hidden',
                  backgroundColor: colors.surface,
                }}
              >
                <Image source={{ uri }} style={{ width: 150, height: 112 }} resizeMode="cover" />
                <View style={{ flexDirection: 'row', gap: 4, padding: 6 }}>
                  <Pressable
                    onPress={() => pickPhoto(idx, true)}
                    style={[
                      styles.cropBtn,
                      { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder, paddingVertical: 5 },
                    ]}
                  >
                    <Text style={[styles.cropBtnText, { color: colors.gold, fontSize: 11 }]}>Crop</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setImageUris((prev) => prev.filter((_, i) => i !== idx));
                      onNotify('Photo removed.', 'info');
                    }}
                    style={[
                      styles.cropBtn,
                      { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder, paddingVertical: 5 },
                    ]}
                  >
                    <Text style={[styles.cropBtnText, { color: colors.dangerText, fontSize: 11 }]}>
                      Remove
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </ScrollView>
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
  rowFields: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  pricePreview: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 13,
    minHeight: 42,
  },
  textArea: { minHeight: 88, textAlignVertical: 'top' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 42,
  },
  dropdownText: { flex: 1, fontSize: 12, fontWeight: '600' },
  courseInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: NDMU_RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 42,
  },
  courseFilterInput: { flex: 1, fontSize: 12, paddingVertical: 8 },
  dropdownPanel: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.sm,
    overflow: 'hidden',
  },
  coursePanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  coursePanelHint: { fontSize: 11, fontWeight: '600' },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  dropdownItemText: { fontSize: 12 },
  emptyCourseText: { fontSize: 12, textAlign: 'center', padding: 14 },
  selectedCoursesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  coursePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: NDMU_RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  coursePillText: { fontSize: 11, fontWeight: '700' },
  photoRow: { flexDirection: 'row', gap: 10 },
  photoBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: NDMU_RADIUS.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  photoBtnText: { fontWeight: '700', fontSize: 13 },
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
