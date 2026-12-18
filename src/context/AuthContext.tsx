import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';

const BOOTSTRAP_ADMIN_EMAIL = 'abbas65mismos@gmail.com';

export type ProfileRole = 'owner' | 'driver';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  profileRole: ProfileRole;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  switchProfileRole: (role: ProfileRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileRole, setProfileRole] = useState<ProfileRole>('owner');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureUserProfile = useCallback(async (firebaseUser: User) => {
    const userPath = `users/${firebaseUser.uid}`;
    const privatePath = `users/${firebaseUser.uid}/private/info`;
    const adminPath = `admins/${firebaseUser.uid}`;

    try {
      // Check admin role via verified bootstrap email or /admins/{uid}
      let adminFlag =
        firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
        firebaseUser.emailVerified === true;

      if (!adminFlag) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          if (adminSnap.exists()) {
            adminFlag = true;
          }
        } catch {
          // Non-admin read denial or missing doc is expected
        }
      }
      setIsAdmin(adminFlag);

      // Load or create public-safe profile
      const profileRef = doc(db, 'users', firebaseUser.uid);
      const profileSnap = await getDoc(profileRef);
      const safeDisplayName = (firebaseUser.displayName || 'ABBAS AUTO User').trim().slice(0, 80);

      if (!profileSnap.exists()) {
        await setDoc(profileRef, {
          uid: firebaseUser.uid,
          displayName: safeDisplayName,
          role: 'owner',
          wilaya: '31',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfileRole('owner');
      } else {
        const data = profileSnap.data();
        const roleVal = data?.role === 'driver' ? 'driver' : 'owner';
        setProfileRole(roleVal);
      }

      // Sync private PII isolated doc
      const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
      await setDoc(
        privateRef,
        {
          email: (firebaseUser.email || 'unknown@abbasauto.dz').slice(0, 160),
          phone: (firebaseUser.phoneNumber || '+213 554 00 00 00').slice(0, 32),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath} / ${adminPath}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setIsAdmin(false);
        setProfileRole('owner');
        setAuthReady(true);
        return;
      }
      setAuthReady(true);
      void ensureUserProfile(nextUser).catch((err) => {
        setAuthError(err instanceof Error ? err.message : 'Profile sync error');
      });
    });
    return () => unsubscribe();
  }, [ensureUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const switchProfileRole = useCallback(
    async (role: ProfileRole) => {
      if (!user) return;
      const profileRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(profileRef, {
          role,
          updatedAt: serverTimestamp(),
        });
        setProfileRole(role);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        profileRole,
        signingIn,
        authError,
        signInWithGoogle,
        signOutUser,
        switchProfileRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
