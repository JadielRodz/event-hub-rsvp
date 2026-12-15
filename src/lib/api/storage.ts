import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFirebase } from '../firebase';
import { asApiError, ok, type ApiResult } from '../result';
import { requireHostId } from './auth';

export interface StorageApi {
  uploadInvitationImage(file: File): Promise<ApiResult<{ url: string; path: string }>>;
}

export function createFirebaseStorageApi(): StorageApi {
  return {
    async uploadInvitationImage(file) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const ext = file.name.split('.').pop() || 'jpg';
        const path = `invitation-images/${host.data}/${Date.now()}.${ext}`;
        const { storage } = getFirebase();
        const stored = ref(storage, path);
        await uploadBytes(stored, file, {
          contentType: file.type,
          cacheControl: 'public, max-age=3600',
        });
        const url = await getDownloadURL(stored);
        return ok({ url, path });
      } catch (error) {
        return asApiError(error);
      }
    },
  };
}
