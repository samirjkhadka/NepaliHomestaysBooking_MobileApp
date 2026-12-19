import { Platform } from 'react-native';
import { API_BASE_URL } from '@/constants/config';

/** Most photos a listing can have in the app (same as the web host screens). */
export const MAX_LISTING_IMAGES = 10;

/**
 * Uploads photos picked on the device and returns their server paths (e.g. /images/abc.jpg).
 * Native apps send file URIs; in a browser the picker returns blob/data URIs, which are sent as real files.
 */
export async function uploadListingImages(token: string, uris: string[]): Promise<string[]> {
  if (uris.length === 0) return [];
  const formData = new FormData();
  for (let i = 0; i < uris.length; i++) {
    const uri = uris[i];
    if (Platform.OS === 'web') {
      const blob = await (await fetch(uri)).blob();
      formData.append('images', blob, `image-${i}.${blob.type === 'image/png' ? 'png' : 'jpg'}`);
    } else {
      formData.append('images', {
        uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
        type: 'image/jpeg',
        name: `image-${i}.jpg`,
      } as unknown as Blob);
    }
  }
  const res = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/api/listings/images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { message?: string })?.message || 'Photo upload failed');
  return (data as { urls?: string[] }).urls ?? [];
}
