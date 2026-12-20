import * as ImageManipulator from 'expo-image-manipulator';
import { api } from './api';

/**
 * Compresses and resizes a listing photo client-side (max width 1080px, JPEG 0.7)
 * per ndmu-low-end-optimization, requests a signed upload signature from our backend
 * (keeping CLOUDINARY_API_SECRET strictly server-side), and uploads to Cloudinary CDN.
 */
export async function compressAndUploadImage(
  localUri: string,
  devUserId: string
): Promise<string> {
  const manipulated = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: 1080 } }],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
  );

  if (!manipulated.base64) {
    throw new Error('Failed to encode compressed image for upload.');
  }

  const sig = await api.getUploadSignature(devUserId);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file: `data:image/jpeg;base64,${manipulated.base64}`,
        api_key: sig.api_key,
        timestamp: sig.timestamp,
        signature: sig.signature,
        folder: sig.folder,
        allowed_formats: sig.allowed_formats,
      }),
    }
  );

  const data = await response.json();
  if (!response.ok || !data.secure_url) {
    throw new Error(data.error?.message || 'Cloudinary signed image upload failed.');
  }

  return data.secure_url as string;
}
