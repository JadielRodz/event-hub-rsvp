import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { asApiError, fail, ok, type ApiResult } from '../result';
import type { AuthSession, SessionUser, SignUpResult } from './types';

export interface AuthApi {
  signUp(email: string, password: string, fullName: string): Promise<ApiResult<SignUpResult>>;
  signIn(email: string, password: string): Promise<ApiResult<AuthSession>>;
  signOut(): Promise<ApiResult<null>>;
  getSession(): Promise<ApiResult<AuthSession | null>>;
  onAuthStateChange(callback: (event: string, session: AuthSession | null) => void): () => void;
}

export function mapAuthUser(user: User): SessionUser {
  return {
    id: user.uid,
    email: user.email ?? '',
    full_name: user.displayName?.trim() ? user.displayName : null,
  };
}

async function toSession(user: User): Promise<AuthSession> {
  return { accessToken: await user.getIdToken(), user: mapAuthUser(user) };
}

export function createFirebaseAuthApi(): AuthApi {
  return {
    async signUp(email, password, fullName) {
      try {
        const { auth, db } = getFirebase();
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, { displayName: fullName });
        await setDoc(doc(db, 'profiles', credential.user.uid), {
          email,
          fullName,
          createdAt: new Date().toISOString(),
        });
        const session = await toSession(credential.user);
        return ok({ user: session.user, session });
      } catch (error) {
        return asApiError(error);
      }
    },

    async signIn(email, password) {
      try {
        const { auth } = getFirebase();
        const credential = await signInWithEmailAndPassword(auth, email, password);
        return ok(await toSession(credential.user));
      } catch (error) {
        return asApiError(error);
      }
    },

    async signOut() {
      try {
        const { auth } = getFirebase();
        await signOut(auth);
        return ok(null);
      } catch (error) {
        return asApiError(error);
      }
    },

    async getSession() {
      try {
        const { auth } = getFirebase();
        await auth.authStateReady();
        if (!auth.currentUser) return ok(null);
        return ok(await toSession(auth.currentUser));
      } catch (error) {
        return asApiError(error);
      }
    },

    onAuthStateChange(callback) {
      const { auth } = getFirebase();
      let first = true;
      return onAuthStateChanged(auth, (user) => {
        const event = first ? 'INITIAL_SESSION' : user ? 'SIGNED_IN' : 'SIGNED_OUT';
        first = false;
        if (!user) {
          callback(event, null);
          return;
        }
        void user.getIdToken().then((accessToken) => {
          callback(event, { accessToken, user: mapAuthUser(user) });
        });
      });
    },
  };
}

export async function requireHostId(): Promise<ApiResult<string>> {
  try {
    const { auth } = getFirebase();
    await auth.authStateReady();
    if (!auth.currentUser) return fail('auth', 'User not authenticated');
    return ok(auth.currentUser.uid);
  } catch (error) {
    return asApiError(error);
  }
}
