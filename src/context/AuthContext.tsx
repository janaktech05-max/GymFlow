import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import type { UserAccount, UserRole } from '../types/gym';
import { sanitizeStr } from '../lib/utils';

interface AuthContextValue {
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  authLoading: boolean;
  needsEmailVerification: boolean;
  activeViewRole: UserRole;
  setActiveViewRole: (role: UserRole) => void;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  updateOwnProfile: (updates: { displayName: string; phone?: string; photoUrl?: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeViewRole, setActiveViewRole] = useState<UserRole>('member');

  const syncUserAccount = useCallback(async (user: User) => {
    const emailLower = (user.email || '').toLowerCase();
    const isBootstrap = emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    // Ensure admins/{uid} exists for bootstrap admin
    if (isBootstrap) {
      const adminRef = doc(db, 'admins', user.uid);
      try {
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: user.uid,
            email: emailLower,
            name: sanitizeStr(user.displayName || 'Gym Owner', 120),
            createdAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `admins/${user.uid}`);
      }
    }

    // Check existing user profile
    const userRef = doc(db, 'users', user.uid);
    let accountSnap;
    try {
      accountSnap = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }

    if (accountSnap.exists()) {
      const data = accountSnap.data() as UserAccount;
      // Ensure bootstrap admin keeps owner role
      if (isBootstrap && data.role !== 'owner') {
        try {
          await updateDoc(userRef, { role: 'owner', updatedAt: serverTimestamp() });
          data.role = 'owner';
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
      setUserAccount(data);
      setActiveViewRole(data.role);
      return;
    }

    // Determine role for new user
    let determinedRole: UserRole = isBootstrap ? 'owner' : 'member';
    let linkedTrainerId = '';
    if (!isBootstrap && emailLower) {
      try {
        const inviteSnap = await getDoc(doc(db, 'trainerInvites', emailLower));
        if (inviteSnap.exists()) {
          determinedRole = 'trainer';
          linkedTrainerId = String(inviteSnap.data().trainerId || '');
        }
      } catch {
        // Not invited as trainer; remain member
      }
    }

    // Try linking existing member record by email
    let linkedMemberId = '';
    if (emailLower) {
      try {
        const mQ = query(collection(db, 'members'), where('email', '==', emailLower));
        const mSnap = await getDocs(mQ);
        if (!mSnap.empty) {
          const mDoc = mSnap.docs[0];
          linkedMemberId = mDoc.id;
          if (!mDoc.data().uid) {
            await updateDoc(doc(db, 'members', mDoc.id), {
              uid: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch {
        // Non-fatal if no matching member record
      }
    }

    // Try linking existing trainer record by email
    if (determinedRole === 'trainer' && emailLower) {
      try {
        const tQ = query(collection(db, 'trainers'), where('email', '==', emailLower));
        const tSnap = await getDocs(tQ);
        if (!tSnap.empty) {
          const tDoc = tSnap.docs[0];
          linkedTrainerId = tDoc.id;
          if (!tDoc.data().uid) {
            await updateDoc(doc(db, 'trainers', tDoc.id), {
              uid: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch {
        // Non-fatal
      }
    }

    const newAccount: UserAccount = {
      uid: user.uid,
      email: emailLower,
      displayName: sanitizeStr(user.displayName || emailLower.split('@')[0] || 'Gym User', 120),
      role: determinedRole,
      phone: '',
      photoUrl: '',
      memberId: linkedMemberId,
      trainerId: linkedTrainerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newAccount);
      setUserAccount(newAccount);
      setActiveViewRole(newAccount.role);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        try {
          await syncUserAccount(user);
        } catch (err) {
          console.error('Failed to sync user account:', err);
        }
      } else {
        setUserAccount(null);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [syncUserAccount]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (name: string, email: string, password: string, phone?: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    if (phone) {
      sessionStorage.setItem('pending_reg_phone', phone);
    }
    await sendEmailVerification(cred.user);
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    if (refreshed.emailVerified) {
      await syncUserAccount(refreshed);
      return true;
    }
    return false;
  };

  const updateOwnProfile = async (updates: { displayName: string; phone?: string; photoUrl?: string }) => {
    if (!firebaseUser || !userAccount) return;
    const userRef = doc(db, 'users', firebaseUser.uid);
    const payload = {
      displayName: sanitizeStr(updates.displayName, 120),
      phone: sanitizeStr(updates.phone || '', 30),
      photoUrl: sanitizeStr(updates.photoUrl ?? userAccount.photoUrl ?? '', 300000),
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(userRef, payload);
      await updateProfile(firebaseUser, { displayName: payload.displayName });
      setUserAccount((prev) => (prev ? { ...prev, ...payload } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUserAccount(null);
  };

  const needsEmailVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userAccount,
        authLoading,
        needsEmailVerification,
        activeViewRole,
        setActiveViewRole,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshVerificationStatus,
        updateOwnProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
