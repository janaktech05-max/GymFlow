import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { useToast } from '../components/Toast';
import {
  FIELD_LIMITS,
  type AttendanceRecord,
  type DietPlan,
  type FitnessProgress,
  type GymSettings,
  type Member,
  type MembershipPlan,
  type NotificationItem,
  type NotificationType,
  type PaymentMethod,
  type PaymentRecord,
  type PaymentStatus,
  type PlanCategory,
  type Trainer,
  type TrainerSession,
  type UserAccount,
  type UserRole,
  type WorkoutExercise,
  type WorkoutPlan,
} from '../types/gym';
import {
  addDaysToIso,
  calculateBmi,
  daysUntilDate,
  generateId,
  generateInvoiceNumber,
  generateMemberCode,
  generateTrainerCode,
  nowTimeFormatted,
  sanitizeStr,
  todayIsoDate,
} from '../lib/utils';

export const DEFAULT_GYM_SETTINGS: GymSettings = {
  id: 'gym',
  gymName: 'IronGrid Performance Club',
  gymLogoUrl: '/src/assets/images/gym_brand_emblem_1795850783302.jpg',
  address: '420 Kinetic Avenue, Indiranagar, Bengaluru 560038',
  phone: '+91 98450 11220',
  email: 'desk@irongrid.club',
  currency: 'INR',
  currencySymbol: '₹',
  reminderDays: [7, 3, 1],
  whatsappEnabled: false,
  smsEnabled: false,
  whatsappNumber: '+91 98450 11220',
  autoMarkExpired: true,
  accentColor: '#22C55E',
  visibility: 'public_authenticated',
};

interface GymDataContextValue {
  loadingData: boolean;
  settings: GymSettings;
  plans: MembershipPlan[];
  members: Member[];
  trainers: Trainer[];
  attendance: AttendanceRecord[];
  payments: PaymentRecord[];
  trainerSessions: TrainerSession[];
  workouts: WorkoutPlan[];
  dietPlans: DietPlan[];
  fitnessProgress: FitnessProgress[];
  notifications: NotificationItem[];
  usersList: UserAccount[];

  // Settings & Plans
  saveSettings: (updates: Partial<GymSettings>) => Promise<void>;
  savePlan: (plan: Omit<MembershipPlan, 'id' | 'visibility' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deletePlan: (planId: string) => Promise<void>;
  seedStarterPlans: () => Promise<void>;

  // Members
  saveMember: (
    data: {
      fullName: string;
      phone: string;
      email: string;
      gender: 'Male' | 'Female' | 'Other';
      age: number;
      address?: string;
      joiningDate: string;
      planId: string;
      startDate: string;
      emergencyContact?: string;
      assignedTrainerId?: string;
      status: 'active' | 'inactive' | 'expired';
      photoUrl?: string;
    },
    existingId?: string
  ) => Promise<string>;
  updateMemberStatus: (memberId: string, status: 'active' | 'inactive' | 'expired') => Promise<void>;
  renewOrChangeMemberPlan: (
    memberId: string,
    planId: string,
    startDate: string,
    mode: 'renew' | 'upgrade' | 'downgrade'
  ) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;

  // Attendance
  checkInMember: (member: Member, method: 'qr' | 'manual') => Promise<void>;
  checkOutMember: (attendanceId: string) => Promise<void>;

  // Payments
  recordPayment: (input: {
    memberId: string;
    planId?: string;
    planName: string;
    amount: number;
    discountAmount: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    paymentDate: string;
    status: PaymentStatus;
    confirmedPaid: boolean;
    notes?: string;
  }) => Promise<PaymentRecord>;
  updatePaymentStatus: (paymentId: string, status: PaymentStatus, paidAmount: number, confirmedPaid: boolean) => Promise<void>;

  // Trainers & Sessions
  saveTrainer: (
    data: {
      fullName: string;
      phone: string;
      email: string;
      specialization: string;
      joiningDate: string;
      salary: number;
      workingHours: string;
      status: 'active' | 'inactive';
      photoUrl?: string;
    },
    existingId?: string
  ) => Promise<string>;
  deleteTrainer: (trainerId: string) => Promise<void>;
  saveTrainerSession: (data: {
    trainerId: string;
    memberId?: string;
    sessionDate: string;
    startTime: string;
    endTime?: string;
    sessionType: 'personal_training' | 'shift_attendance';
    status: 'scheduled' | 'completed' | 'cancelled';
    notes?: string;
  }) => Promise<void>;
  updateTrainerSessionStatus: (sessionId: string, status: 'scheduled' | 'completed' | 'cancelled') => Promise<void>;

  // Workouts & Diet & Progress
  saveWorkoutPlan: (
    data: {
      title: string;
      memberId: string;
      trainerId?: string;
      scheduleDay: string;
      durationMinutes: number;
      goal?: string;
      exercises: WorkoutExercise[];
      status: 'active' | 'completed';
    },
    existingId?: string
  ) => Promise<void>;
  toggleWorkoutExercise: (workoutId: string, exerciseIndex: number) => Promise<void>;
  deleteWorkoutPlan: (workoutId: string) => Promise<void>;

  saveDietPlan: (
    data: {
      title: string;
      memberId: string;
      trainerId?: string;
      dailyCalories: number;
      proteinGrams: number;
      carbsGrams: number;
      fatsGrams: number;
      mealsDescription: string;
      recommendations?: string;
      startDate?: string;
      endDate?: string;
    },
    existingId?: string
  ) => Promise<void>;
  deleteDietPlan: (dietId: string) => Promise<void>;

  addFitnessProgress: (data: {
    memberId: string;
    recordedDate: string;
    weightKg: number;
    heightCm: number;
    chestCm?: number;
    waistCm?: number;
    armsCm?: number;
    thighsCm?: number;
    bodyFatPercent?: number;
    goal?: string;
    notes?: string;
    photoUrl?: string;
  }) => Promise<void>;
  deleteFitnessProgress: (progressId: string) => Promise<void>;

  // Notifications & Reminders
  createNotification: (data: {
    targetUid?: string;
    targetEmail?: string;
    targetRole: 'all' | 'owner' | 'trainer' | 'member';
    type: NotificationType;
    title: string;
    message: string;
    memberId?: string;
  }) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  generateExpiryReminders: () => Promise<number>;

  // User Role Permissions
  updateUserRole: (targetUser: UserAccount, newRole: UserRole) => Promise<void>;
}

const GymDataContext = createContext<GymDataContextValue | null>(null);

function tsMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function GymDataProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, userAccount, authLoading, needsEmailVerification } = useAuth();
  const { showToast } = useToast();

  const [loadingData, setLoadingData] = useState(true);
  const [settings, setSettings] = useState<GymSettings>(DEFAULT_GYM_SETTINGS);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [trainerSessions, setTrainerSessions] = useState<TrainerSession[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutPlan[]>([]);
  const [dietPlans, setDietPlans] = useState<DietPlan[]>([]);
  const [fitnessProgress, setFitnessProgress] = useState<FitnessProgress[]>([]);
  const [notificationsMap, setNotificationsMap] = useState<Record<string, NotificationItem>>({});
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const initSettingsAttemptedRef = useRef(false);

  const notifications = useMemo(() => {
    return Object.values(notificationsMap).sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
  }, [notificationsMap]);

  // Attach role-scoped real-time Firestore listeners once authenticated & verified
  useEffect(() => {
    if (authLoading) return;
    if (!firebaseUser || needsEmailVerification || !userAccount) {
      setLoadingData(false);
      setPlans([]);
      setMembers([]);
      setTrainers([]);
      setAttendance([]);
      setPayments([]);
      setTrainerSessions([]);
      setWorkouts([]);
      setDietPlans([]);
      setFitnessProgress([]);
      setNotificationsMap({});
      setUsersList([]);
      return;
    }

    setLoadingData(true);
    const unsubs: Unsubscribe[] = [];
    const role = userAccount.role;
    const emailLower = (firebaseUser.email || '').toLowerCase();

    // 1. Settings (public_authenticated)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'settings'), where('visibility', '==', 'public_authenticated')),
        (snap) => {
          if (!snap.empty) {
            const docData = snap.docs[0].data() as GymSettings;
            setSettings({ ...DEFAULT_GYM_SETTINGS, ...docData, id: snap.docs[0].id });
          } else if (role === 'owner' && !initSettingsAttemptedRef.current) {
            initSettingsAttemptedRef.current = true;
            // Auto-initialize default gym settings document for owner (without client-only `id`)
            const { id: _ignoredId, ...settingsPayload } = DEFAULT_GYM_SETTINGS;
            setDoc(doc(db, 'settings', 'gym'), {
              ...settingsPayload,
              updatedAt: serverTimestamp(),
            }).catch((err) => console.error('Default settings init error:', err));
          }
          setLoadingData(false);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'settings')
      )
    );

    // 2. Plans (public_authenticated)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'plans'), where('visibility', '==', 'public_authenticated')),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Omit<MembershipPlan, 'id'>), id: d.id }));
          list.sort((a, b) => a.durationDays - b.durationDays);
          setPlans(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'plans')
      )
    );

    // 3. Role-scoped collections
    if (role === 'owner') {
      unsubs.push(
        onSnapshot(
          collection(db, 'members'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Member, 'id'>), id: d.id }));
            list.sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
            setMembers(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'members')
        ),
        onSnapshot(
          collection(db, 'trainers'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Trainer, 'id'>), id: d.id }));
            list.sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
            setTrainers(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'trainers')
        ),
        onSnapshot(
          collection(db, 'attendance'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<AttendanceRecord, 'id'>), id: d.id }));
            list.sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
            setAttendance(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
        ),
        onSnapshot(
          collection(db, 'payments'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<PaymentRecord, 'id'>), id: d.id }));
            list.sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
            setPayments(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
        ),
        onSnapshot(
          collection(db, 'trainerSessions'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<TrainerSession, 'id'>), id: d.id }));
            list.sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
            setTrainerSessions(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'trainerSessions')
        ),
        onSnapshot(
          collection(db, 'workouts'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<WorkoutPlan, 'id'>), id: d.id }));
            list.sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
            setWorkouts(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'workouts')
        ),
        onSnapshot(
          collection(db, 'dietPlans'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<DietPlan, 'id'>), id: d.id }));
            list.sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
            setDietPlans(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'dietPlans')
        ),
        onSnapshot(
          collection(db, 'fitnessProgress'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<FitnessProgress, 'id'>), id: d.id }));
            list.sort((a, b) => (a.recordedDate > b.recordedDate ? 1 : -1));
            setFitnessProgress(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'fitnessProgress')
        ),
        onSnapshot(
          collection(db, 'notifications'),
          (snap) => {
            const next: Record<string, NotificationItem> = {};
            snap.docs.forEach((d) => {
              next[d.id] = { ...(d.data() as Omit<NotificationItem, 'id'>), id: d.id };
            });
            setNotificationsMap(next);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        ),
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as UserAccount);
            setUsersList(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
    } else if (role === 'trainer') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'trainers'), where('email', '==', emailLower)),
          (snap) => setTrainers(snap.docs.map((d) => ({ ...(d.data() as Omit<Trainer, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'trainers')
        ),
        onSnapshot(
          query(collection(db, 'members'), where('assignedTrainerEmail', '==', emailLower)),
          (snap) => setMembers(snap.docs.map((d) => ({ ...(d.data() as Omit<Member, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'members')
        ),
        onSnapshot(
          query(collection(db, 'attendance'), where('assignedTrainerEmail', '==', emailLower)),
          (snap) => setAttendance(snap.docs.map((d) => ({ ...(d.data() as Omit<AttendanceRecord, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
        ),
        onSnapshot(
          query(collection(db, 'trainerSessions'), where('trainerEmail', '==', emailLower)),
          (snap) => setTrainerSessions(snap.docs.map((d) => ({ ...(d.data() as Omit<TrainerSession, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'trainerSessions')
        ),
        onSnapshot(
          query(collection(db, 'workouts'), where('trainerEmail', '==', emailLower)),
          (snap) => setWorkouts(snap.docs.map((d) => ({ ...(d.data() as Omit<WorkoutPlan, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'workouts')
        ),
        onSnapshot(
          query(collection(db, 'dietPlans'), where('trainerEmail', '==', emailLower)),
          (snap) => setDietPlans(snap.docs.map((d) => ({ ...(d.data() as Omit<DietPlan, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'dietPlans')
        ),
        onSnapshot(
          query(collection(db, 'fitnessProgress'), where('trainerEmail', '==', emailLower)),
          (snap) => setFitnessProgress(snap.docs.map((d) => ({ ...(d.data() as Omit<FitnessProgress, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'fitnessProgress')
        ),
        onSnapshot(
          query(collection(db, 'notifications'), where('targetRole', '==', 'all')),
          (snap) =>
            setNotificationsMap((prev) => {
              const copy = { ...prev };
              snap.docs.forEach((d) => {
                copy[d.id] = { ...(d.data() as Omit<NotificationItem, 'id'>), id: d.id };
              });
              return copy;
            }),
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        ),
        onSnapshot(
          query(collection(db, 'notifications'), where('targetRole', '==', 'trainer')),
          (snap) =>
            setNotificationsMap((prev) => {
              const copy = { ...prev };
              snap.docs.forEach((d) => {
                copy[d.id] = { ...(d.data() as Omit<NotificationItem, 'id'>), id: d.id };
              });
              return copy;
            }),
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        ),
        onSnapshot(
          query(collection(db, 'notifications'), where('targetEmail', '==', emailLower)),
          (snap) =>
            setNotificationsMap((prev) => {
              const copy = { ...prev };
              snap.docs.forEach((d) => {
                copy[d.id] = { ...(d.data() as Omit<NotificationItem, 'id'>), id: d.id };
              });
              return copy;
            }),
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        )
      );
    } else {
      // Member role
      unsubs.push(
        onSnapshot(
          query(collection(db, 'members'), where('email', '==', emailLower)),
          (snap) => setMembers(snap.docs.map((d) => ({ ...(d.data() as Omit<Member, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'members')
        ),
        onSnapshot(
          query(collection(db, 'attendance'), where('memberEmail', '==', emailLower)),
          (snap) => setAttendance(snap.docs.map((d) => ({ ...(d.data() as Omit<AttendanceRecord, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
        ),
        onSnapshot(
          query(collection(db, 'payments'), where('memberEmail', '==', emailLower)),
          (snap) => setPayments(snap.docs.map((d) => ({ ...(d.data() as Omit<PaymentRecord, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
        ),
        onSnapshot(
          query(collection(db, 'workouts'), where('memberEmail', '==', emailLower)),
          (snap) => setWorkouts(snap.docs.map((d) => ({ ...(d.data() as Omit<WorkoutPlan, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'workouts')
        ),
        onSnapshot(
          query(collection(db, 'dietPlans'), where('memberEmail', '==', emailLower)),
          (snap) => setDietPlans(snap.docs.map((d) => ({ ...(d.data() as Omit<DietPlan, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'dietPlans')
        ),
        onSnapshot(
          query(collection(db, 'fitnessProgress'), where('memberEmail', '==', emailLower)),
          (snap) => setFitnessProgress(snap.docs.map((d) => ({ ...(d.data() as Omit<FitnessProgress, 'id'>), id: d.id }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'fitnessProgress')
        ),
        onSnapshot(
          query(collection(db, 'notifications'), where('targetRole', '==', 'all')),
          (snap) =>
            setNotificationsMap((prev) => {
              const copy = { ...prev };
              snap.docs.forEach((d) => {
                copy[d.id] = { ...(d.data() as Omit<NotificationItem, 'id'>), id: d.id };
              });
              return copy;
            }),
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        ),
        onSnapshot(
          query(collection(db, 'notifications'), where('targetEmail', '==', emailLower)),
          (snap) =>
            setNotificationsMap((prev) => {
              const copy = { ...prev };
              snap.docs.forEach((d) => {
                copy[d.id] = { ...(d.data() as Omit<NotificationItem, 'id'>), id: d.id };
              });
              return copy;
            }),
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authLoading, firebaseUser, needsEmailVerification, userAccount]);

  const createNotification = useCallback(
    async (data: {
      targetUid?: string;
      targetEmail?: string;
      targetRole: 'all' | 'owner' | 'trainer' | 'member';
      type: NotificationType;
      title: string;
      message: string;
      memberId?: string;
    }) => {
      if (!firebaseUser) return;
      const id = generateId('NTF');
      try {
        await setDoc(doc(db, 'notifications', id), {
          targetUid: sanitizeStr(data.targetUid || '', 128),
          targetEmail: sanitizeStr((data.targetEmail || '').toLowerCase(), 200),
          targetRole: data.targetRole,
          type: data.type,
          title: sanitizeStr(data.title, 140),
          message: sanitizeStr(data.message, 600),
          memberId: sanitizeStr(data.memberId || '', 128),
          isRead: false,
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
      }
    },
    [firebaseUser]
  );

  const saveSettings = async (updates: Partial<GymSettings>) => {
    const merged: Record<string, unknown> = {
      gymName: sanitizeStr(updates.gymName ?? settings.gymName, FIELD_LIMITS.NAME_MAX),
      gymLogoUrl: sanitizeStr(updates.gymLogoUrl ?? settings.gymLogoUrl ?? '', FIELD_LIMITS.PHOTO_MAX),
      address: sanitizeStr(updates.address ?? settings.address, FIELD_LIMITS.ADDRESS_MAX),
      phone: sanitizeStr(updates.phone ?? settings.phone, FIELD_LIMITS.PHONE_MAX),
      email: sanitizeStr(updates.email ?? settings.email, FIELD_LIMITS.EMAIL_MAX),
      currency: updates.currency ?? settings.currency,
      currencySymbol: sanitizeStr(updates.currencySymbol ?? settings.currencySymbol, 6),
      reminderDays: (updates.reminderDays ?? settings.reminderDays).slice(0, 10),
      whatsappEnabled: updates.whatsappEnabled ?? settings.whatsappEnabled,
      smsEnabled: updates.smsEnabled ?? settings.smsEnabled,
      whatsappNumber: sanitizeStr(updates.whatsappNumber ?? settings.whatsappNumber ?? '', FIELD_LIMITS.PHONE_MAX),
      autoMarkExpired: updates.autoMarkExpired ?? settings.autoMarkExpired,
      accentColor: sanitizeStr(updates.accentColor ?? settings.accentColor, 20),
      visibility: 'public_authenticated',
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'settings', 'gym'), merged, { merge: true });
      showToast('Gym settings saved successfully.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/gym');
    }
  };

  const savePlan = async (
    plan: Omit<MembershipPlan, 'id' | 'visibility' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const id = existingId || generateId('PLN');
    const existing = plans.find((p) => p.id === id);
    const payload = {
      name: sanitizeStr(plan.name, 100),
      category: plan.category,
      durationDays: Math.max(1, Math.min(3650, Number(plan.durationDays))),
      price: Math.max(0, Number(plan.price)),
      discountPercent: Math.max(0, Math.min(100, Number(plan.discountPercent))),
      description: sanitizeStr(plan.description || '', FIELD_LIMITS.DESC_MAX),
      isActive: Boolean(plan.isActive),
      visibility: 'public_authenticated',
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'plans', id), payload);
      showToast(existingId ? 'Membership plan updated.' : 'Membership plan created.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `plans/${id}`);
    }
  };

  const deletePlan = async (planId: string) => {
    try {
      await deleteDoc(doc(db, 'plans', planId));
      showToast('Membership plan deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `plans/${planId}`);
    }
  };

  const seedStarterPlans = async () => {
    const starters: { name: string; category: PlanCategory; durationDays: number; price: number; discountPercent: number; description: string }[] = [
      { name: 'Monthly Strength Pass', category: 'monthly', durationDays: 30, price: 2499, discountPercent: 0, description: 'Full gym floor access, locker rooms, and baseline assessment.' },
      { name: 'Quarterly Performance', category: 'quarterly', durationDays: 90, price: 6999, discountPercent: 8, description: '90-day unrestricted training with monthly progress tracking.' },
      { name: 'Half-Yearly Pro', category: 'half_yearly', durationDays: 180, price: 12999, discountPercent: 12, description: '6-month access including diet consultation & QR priority check-in.' },
      { name: 'Annual Elite Club', category: 'yearly', durationDays: 365, price: 22999, discountPercent: 18, description: '12-month all-access membership with trainer check-ins and body scans.' },
    ];
    for (const s of starters) {
      await savePlan({ ...s, isActive: true });
    }
  };

  const saveMember = async (
    data: {
      fullName: string;
      phone: string;
      email: string;
      gender: 'Male' | 'Female' | 'Other';
      age: number;
      address?: string;
      joiningDate: string;
      planId: string;
      startDate: string;
      emergencyContact?: string;
      assignedTrainerId?: string;
      status: 'active' | 'inactive' | 'expired';
      photoUrl?: string;
    },
    existingId?: string
  ): Promise<string> => {
    const id = existingId || generateId('MEM');
    const existing = members.find((m) => m.id === id);
    const selectedPlan = plans.find((p) => p.id === data.planId);
    const trainer = trainers.find((t) => t.id === data.assignedTrainerId);
    const expiryDate = selectedPlan
      ? addDaysToIso(data.startDate, selectedPlan.durationDays)
      : existing?.expiryDate || addDaysToIso(data.startDate, 30);

    const payload = {
      memberCode: existing?.memberCode || generateMemberCode(members.length),
      uid: existing?.uid || '',
      fullName: sanitizeStr(data.fullName, FIELD_LIMITS.NAME_MAX),
      phone: sanitizeStr(data.phone, FIELD_LIMITS.PHONE_MAX),
      email: sanitizeStr(data.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
      gender: data.gender,
      age: Math.max(10, Math.min(120, Number(data.age))),
      address: sanitizeStr(data.address || '', FIELD_LIMITS.ADDRESS_MAX),
      joiningDate: sanitizeStr(data.joiningDate, 30),
      planId: sanitizeStr(data.planId, 128),
      planName: sanitizeStr(selectedPlan?.name || existing?.planName || 'Standard Plan', 100),
      startDate: sanitizeStr(data.startDate, 30),
      expiryDate,
      emergencyContact: sanitizeStr(data.emergencyContact || '', FIELD_LIMITS.NAME_MAX),
      assignedTrainerId: sanitizeStr(trainer?.id || '', 128),
      assignedTrainerName: sanitizeStr(trainer?.fullName || '', FIELD_LIMITS.NAME_MAX),
      assignedTrainerUid: sanitizeStr(trainer?.uid || '', 128),
      assignedTrainerEmail: sanitizeStr((trainer?.email || '').toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
      status: data.status,
      photoUrl: sanitizeStr(data.photoUrl ?? existing?.photoUrl ?? '', FIELD_LIMITS.PHOTO_MAX),
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'members', id), payload);
      showToast(existingId ? 'Member profile updated.' : `Member ${payload.fullName} added (${payload.memberCode}).`);
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `members/${id}`);
    }
  };

  const updateMemberStatus = async (memberId: string, status: 'active' | 'inactive' | 'expired') => {
    try {
      await updateDoc(doc(db, 'members', memberId), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(`Member status updated to ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${memberId}`);
    }
  };

  const renewOrChangeMemberPlan = async (
    memberId: string,
    planId: string,
    startDate: string,
    mode: 'renew' | 'upgrade' | 'downgrade'
  ) => {
    const member = members.find((m) => m.id === memberId);
    const plan = plans.find((p) => p.id === planId);
    if (!member || !plan) return;
    const expiryDate = addDaysToIso(startDate, plan.durationDays);
    try {
      await updateDoc(doc(db, 'members', memberId), {
        planId: plan.id,
        planName: sanitizeStr(plan.name, 100),
        startDate,
        expiryDate,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        targetUid: member.uid,
        targetEmail: member.email,
        targetRole: 'member',
        type: 'renewal',
        title: `Membership ${mode === 'renew' ? 'Renewed' : mode === 'upgrade' ? 'Upgraded' : 'Updated'}`,
        message: `${member.fullName}'s plan is now ${plan.name}, valid until ${expiryDate}.`,
        memberId: member.id,
      });
      showToast(`Membership ${mode} completed for ${member.fullName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${memberId}`);
    }
  };

  const deleteMember = async (memberId: string) => {
    try {
      await deleteDoc(doc(db, 'members', memberId));
      showToast('Member deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `members/${memberId}`);
    }
  };

  const checkInMember = async (member: Member, method: 'qr' | 'manual') => {
    if (!firebaseUser) return;
    if (member.status !== 'active') {
      throw new Error(`Check-in denied: ${member.fullName} has status "${member.status}". Only active members may check in.`);
    }
    const today = todayIsoDate();
    const duplicate = attendance.find(
      (a) => a.memberId === member.id && a.dateKey === today && a.status === 'checked_in'
    );
    if (duplicate) {
      throw new Error(`${member.fullName} is already checked in today at ${duplicate.checkInTime}.`);
    }

    const id = generateId('ATT');
    try {
      await setDoc(doc(db, 'attendance', id), {
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: sanitizeStr(member.fullName, FIELD_LIMITS.NAME_MAX),
        memberUid: sanitizeStr(member.uid || '', 128),
        memberEmail: sanitizeStr(member.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
        assignedTrainerUid: sanitizeStr(member.assignedTrainerUid || '', 128),
        assignedTrainerEmail: sanitizeStr((member.assignedTrainerEmail || '').toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
        dateKey: today,
        checkInTime: nowTimeFormatted(),
        checkOutTime: '',
        method,
        status: 'checked_in',
        recordedByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Checked in: ${member.fullName} (${member.memberCode})`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `attendance/${id}`);
    }
  };

  const checkOutMember = async (attendanceId: string) => {
    try {
      await updateDoc(doc(db, 'attendance', attendanceId), {
        checkOutTime: nowTimeFormatted(),
        status: 'checked_out',
        updatedAt: serverTimestamp(),
      });
      showToast('Member checked out.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `attendance/${attendanceId}`);
    }
  };

  const syncMembershipOnPaymentPaid = async (
    member: Member,
    planId: string | undefined,
    paymentDate: string
  ) => {
    const targetPlanId = planId || member.planId;
    const plan = plans.find((p) => p.id === targetPlanId);
    const isExpiredOrInactive =
      member.status !== 'active' || daysUntilDate(member.expiryDate) < 0;
    const isPlanChanged = Boolean(plan && plan.id !== member.planId);

    if (!isExpiredOrInactive && !isPlanChanged) {
      return;
    }

    const duration = plan?.durationDays ?? 30;
    const nextExpiry = addDaysToIso(paymentDate || todayIsoDate(), duration);

    await updateDoc(doc(db, 'members', member.id), {
      planId: plan?.id || member.planId,
      planName: sanitizeStr(plan?.name || member.planName, 100),
      startDate: isPlanChanged || isExpiredOrInactive ? paymentDate || todayIsoDate() : member.startDate,
      expiryDate: nextExpiry,
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  };

  const recordPayment = async (input: {
    memberId: string;
    planId?: string;
    planName: string;
    amount: number;
    discountAmount: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    paymentDate: string;
    status: PaymentStatus;
    confirmedPaid: boolean;
    notes?: string;
  }): Promise<PaymentRecord> => {
    if (!firebaseUser) throw new Error('Not authenticated.');
    const member = members.find((m) => m.id === input.memberId);
    if (!member) throw new Error('Selected member does not exist.');

    const rawAmount = Math.max(0, Number(input.amount));
    const rawDiscount = Math.max(0, Math.min(rawAmount, Number(input.discountAmount)));
    const finalAmount = Math.max(0, rawAmount - rawDiscount);
    const paidAmount =
      input.status === 'pending'
        ? 0
        : Math.max(0, Math.min(finalAmount, Number(input.paidAmount)));

    // Auto-derive status from paidAmount unless explicitly refunded
    let resolvedStatus: PaymentStatus = input.status;
    if (resolvedStatus !== 'refunded') {
      if (paidAmount <= 0) {
        resolvedStatus = finalAmount === 0 && input.confirmedPaid ? 'paid' : 'pending';
      } else if (paidAmount < finalAmount) {
        resolvedStatus = 'partial';
      } else {
        resolvedStatus = 'paid';
      }
    }

    if (resolvedStatus === 'paid' && !input.confirmedPaid) {
      throw new Error('Explicit confirmation is required before marking a payment as Paid.');
    }

    const pendingAmount =
      resolvedStatus === 'refunded' ? 0 : Math.max(0, finalAmount - paidAmount);

    const id = generateId('PAY');
    const invoiceNumber = generateInvoiceNumber();
    const payload = {
      invoiceNumber,
      memberId: member.id,
      memberCode: member.memberCode,
      memberName: sanitizeStr(member.fullName, FIELD_LIMITS.NAME_MAX),
      memberUid: sanitizeStr(member.uid || '', 128),
      memberEmail: sanitizeStr(member.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
      planId: sanitizeStr(input.planId || member.planId, 128),
      planName: sanitizeStr(input.planName, 100),
      amount: rawAmount,
      discountAmount: rawDiscount,
      finalAmount,
      paidAmount,
      pendingAmount,
      paymentMethod: input.paymentMethod,
      paymentDate: sanitizeStr(input.paymentDate, 30),
      status: resolvedStatus,
      confirmedByUid: resolvedStatus === 'paid' ? firebaseUser.uid : '',
      notes: sanitizeStr(input.notes || '', FIELD_LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'payments', id), payload);

      if (resolvedStatus === 'paid') {
        await syncMembershipOnPaymentPaid(member, input.planId, payload.paymentDate);
      }

      await createNotification({
        targetUid: member.uid,
        targetEmail: member.email,
        targetRole: 'member',
        type: resolvedStatus === 'paid' ? 'payment_success' : 'payment_due',
        title:
          resolvedStatus === 'paid'
            ? `Payment Received (${invoiceNumber})`
            : `Payment Invoice (${invoiceNumber})`,
        message:
          resolvedStatus === 'paid'
            ? `Payment of ${settings.currencySymbol}${paidAmount} for ${input.planName} confirmed.`
            : `Pending balance of ${settings.currencySymbol}${pendingAmount} for ${input.planName}.`,
        memberId: member.id,
      });
      showToast(
        resolvedStatus === 'paid'
          ? `Payment ${invoiceNumber} completed & account updated.`
          : `Invoice ${invoiceNumber} recorded.`
      );
      return { ...(payload as unknown as PaymentRecord), id };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `payments/${id}`);
    }
  };

  const updatePaymentStatus = async (
    paymentId: string,
    status: PaymentStatus,
    paidAmount: number,
    confirmedPaid: boolean
  ) => {
    if (!firebaseUser) return;
    const existing = payments.find((p) => p.id === paymentId);
    if (!existing) return;

    const clampedPaid =
      status === 'refunded'
        ? existing.paidAmount
        : Math.max(0, Math.min(existing.finalAmount, Number(paidAmount)));

    let resolvedStatus: PaymentStatus = status;
    if (resolvedStatus !== 'refunded') {
      if (clampedPaid <= 0) {
        resolvedStatus = existing.finalAmount === 0 && confirmedPaid ? 'paid' : 'pending';
      } else if (clampedPaid < existing.finalAmount) {
        resolvedStatus = 'partial';
      } else {
        resolvedStatus = 'paid';
      }
    }

    if (resolvedStatus === 'paid' && !confirmedPaid) {
      throw new Error('Explicit confirmation is required before marking a payment as Paid.');
    }

    const pendingAmount =
      resolvedStatus === 'refunded' ? 0 : Math.max(0, existing.finalAmount - clampedPaid);
    const settledDate = resolvedStatus === 'paid' ? todayIsoDate() : existing.paymentDate;

    try {
      await updateDoc(doc(db, 'payments', paymentId), {
        status: resolvedStatus,
        paidAmount: clampedPaid,
        pendingAmount,
        paymentDate: settledDate,
        confirmedByUid: resolvedStatus === 'paid' ? firebaseUser.uid : existing.confirmedByUid || '',
        updatedAt: serverTimestamp(),
      });

      const member = members.find((m) => m.id === existing.memberId);
      if (resolvedStatus === 'paid' && member) {
        await syncMembershipOnPaymentPaid(member, existing.planId, settledDate);
        await createNotification({
          targetUid: member.uid,
          targetEmail: member.email,
          targetRole: 'member',
          type: 'payment_success',
          title: `Payment Completed (${existing.invoiceNumber})`,
          message: `Payment of ${settings.currencySymbol}${clampedPaid} for ${existing.planName} has been settled.`,
          memberId: member.id,
        });
      }

      showToast(
        resolvedStatus === 'paid'
          ? `Payment ${existing.invoiceNumber} settled & membership synced.`
          : `Payment ${existing.invoiceNumber} updated to ${resolvedStatus}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payments/${paymentId}`);
    }
  };

  const saveTrainer = async (
    data: {
      fullName: string;
      phone: string;
      email: string;
      specialization: string;
      joiningDate: string;
      salary: number;
      workingHours: string;
      status: 'active' | 'inactive';
      photoUrl?: string;
    },
    existingId?: string
  ): Promise<string> => {
    if (!firebaseUser) throw new Error('Not authenticated.');
    const id = existingId || generateId('TRN');
    const existing = trainers.find((t) => t.id === id);
    const emailLower = sanitizeStr(data.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX);

    const payload = {
      trainerCode: existing?.trainerCode || generateTrainerCode(trainers.length),
      uid: existing?.uid || '',
      fullName: sanitizeStr(data.fullName, FIELD_LIMITS.NAME_MAX),
      phone: sanitizeStr(data.phone, FIELD_LIMITS.PHONE_MAX),
      email: emailLower,
      specialization: sanitizeStr(data.specialization, FIELD_LIMITS.NAME_MAX),
      joiningDate: sanitizeStr(data.joiningDate, 30),
      salary: Math.max(0, Number(data.salary)),
      workingHours: sanitizeStr(data.workingHours, 80),
      status: data.status,
      photoUrl: sanitizeStr(data.photoUrl ?? existing?.photoUrl ?? '', FIELD_LIMITS.PHOTO_MAX),
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'trainers', id), payload);
      // Create/update trainerInvite so when trainer logs in with email, they claim 'trainer' role securely
      if (emailLower) {
        await setDoc(doc(db, 'trainerInvites', emailLower), {
          email: emailLower,
          trainerId: id,
          name: payload.fullName,
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      showToast(existingId ? 'Trainer profile updated.' : `Trainer ${payload.fullName} added.`);
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `trainers/${id}`);
    }
  };

  const deleteTrainer = async (trainerId: string) => {
    try {
      await deleteDoc(doc(db, 'trainers', trainerId));
      showToast('Trainer removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `trainers/${trainerId}`);
    }
  };

  const saveTrainerSession = async (data: {
    trainerId: string;
    memberId?: string;
    sessionDate: string;
    startTime: string;
    endTime?: string;
    sessionType: 'personal_training' | 'shift_attendance';
    status: 'scheduled' | 'completed' | 'cancelled';
    notes?: string;
  }) => {
    const trainer = trainers.find((t) => t.id === data.trainerId);
    if (!trainer) throw new Error('Trainer not found.');
    const member = data.memberId ? members.find((m) => m.id === data.memberId) : undefined;
    const id = generateId('SES');
    try {
      await setDoc(doc(db, 'trainerSessions', id), {
        trainerId: trainer.id,
        trainerUid: sanitizeStr(trainer.uid || '', 128),
        trainerEmail: sanitizeStr(trainer.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
        trainerName: sanitizeStr(trainer.fullName, FIELD_LIMITS.NAME_MAX),
        memberId: sanitizeStr(member?.id || '', 128),
        memberUid: sanitizeStr(member?.uid || '', 128),
        memberEmail: sanitizeStr((member?.email || '').toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
        memberName: sanitizeStr(member?.fullName || '', FIELD_LIMITS.NAME_MAX),
        sessionDate: sanitizeStr(data.sessionDate, 30),
        startTime: sanitizeStr(data.startTime, 20),
        endTime: sanitizeStr(data.endTime || '', 20),
        sessionType: data.sessionType,
        status: data.status,
        notes: sanitizeStr(data.notes || '', FIELD_LIMITS.NOTES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (member) {
        await createNotification({
          targetUid: member.uid,
          targetEmail: member.email,
          targetRole: 'member',
          type: 'schedule',
          title: 'Personal Training Session Scheduled',
          message: `Session with ${trainer.fullName} on ${data.sessionDate} at ${data.startTime}.`,
          memberId: member.id,
        });
      }
      showToast('Trainer session logged.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `trainerSessions/${id}`);
    }
  };

  const updateTrainerSessionStatus = async (
    sessionId: string,
    status: 'scheduled' | 'completed' | 'cancelled'
  ) => {
    try {
      await updateDoc(doc(db, 'trainerSessions', sessionId), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(`Session marked ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trainerSessions/${sessionId}`);
    }
  };

  const saveWorkoutPlan = async (
    data: {
      title: string;
      memberId: string;
      trainerId?: string;
      scheduleDay: string;
      durationMinutes: number;
      goal?: string;
      exercises: WorkoutExercise[];
      status: 'active' | 'completed';
    },
    existingId?: string
  ) => {
    const member = members.find((m) => m.id === data.memberId);
    if (!member) throw new Error('Member not found.');
    const trainer =
      trainers.find((t) => t.id === data.trainerId) ||
      trainers.find((t) => t.id === member.assignedTrainerId) ||
      trainers[0];

    const id = existingId || generateId('WRK');
    const existing = workouts.find((w) => w.id === id);

    const payload = {
      title: sanitizeStr(data.title, FIELD_LIMITS.NAME_MAX),
      memberId: member.id,
      memberName: sanitizeStr(member.fullName, FIELD_LIMITS.NAME_MAX),
      memberUid: sanitizeStr(member.uid || '', 128),
      memberEmail: sanitizeStr(member.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
      trainerId: sanitizeStr(trainer?.id || '', 128),
      trainerUid: sanitizeStr(trainer?.uid || firebaseUser?.uid || '', 128),
      trainerEmail: sanitizeStr((trainer?.email || firebaseUser?.email || '').toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
      trainerName: sanitizeStr(trainer?.fullName || userAccount?.displayName || 'Coach', FIELD_LIMITS.NAME_MAX),
      scheduleDay: sanitizeStr(data.scheduleDay, 60),
      durationMinutes: Math.max(5, Math.min(600, Number(data.durationMinutes))),
      goal: sanitizeStr(data.goal || '', 160),
      exercises: data.exercises.slice(0, 40).map((ex) => ({
        name: sanitizeStr(ex.name, 100),
        sets: Math.max(1, Number(ex.sets)),
        reps: sanitizeStr(ex.reps, 30),
        restSeconds: Math.max(0, Number(ex.restSeconds)),
        completed: Boolean(ex.completed),
      })),
      status: data.status,
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'workouts', id), payload);
      if (!existingId) {
        await createNotification({
          targetUid: member.uid,
          targetEmail: member.email,
          targetRole: 'member',
          type: 'workout',
          title: 'New Workout Plan Assigned',
          message: `"${payload.title}" (${payload.scheduleDay}) has been assigned to you.`,
          memberId: member.id,
        });
      }
      showToast(existingId ? 'Workout plan updated.' : 'Workout plan assigned.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `workouts/${id}`);
    }
  };

  const toggleWorkoutExercise = async (workoutId: string, exerciseIndex: number) => {
    const plan = workouts.find((w) => w.id === workoutId);
    if (!plan) return;
    const nextExercises = plan.exercises.map((ex, idx) =>
      idx === exerciseIndex ? { ...ex, completed: !ex.completed } : ex
    );
    const allCompleted = nextExercises.length > 0 && nextExercises.every((ex) => ex.completed);
    try {
      await updateDoc(doc(db, 'workouts', workoutId), {
        exercises: nextExercises,
        status: allCompleted ? 'completed' : 'active',
        updatedAt: serverTimestamp(),
      });
      showToast(allCompleted ? 'Workout completed!' : 'Exercise progress saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `workouts/${workoutId}`);
    }
  };

  const deleteWorkoutPlan = async (workoutId: string) => {
    try {
      await deleteDoc(doc(db, 'workouts', workoutId));
      showToast('Workout plan deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `workouts/${workoutId}`);
    }
  };

  const saveDietPlan = async (
    data: {
      title: string;
      memberId: string;
      trainerId?: string;
      dailyCalories: number;
      proteinGrams: number;
      carbsGrams: number;
      fatsGrams: number;
      mealsDescription: string;
      recommendations?: string;
      startDate?: string;
      endDate?: string;
    },
    existingId?: string
  ) => {
    const member = members.find((m) => m.id === data.memberId);
    if (!member) throw new Error('Member not found.');
    const trainer = trainers.find((t) => t.id === data.trainerId) || trainers[0];
    const id = existingId || generateId('DIT');
    const existing = dietPlans.find((d) => d.id === id);

    try {
      await setDoc(doc(db, 'dietPlans', id), {
        title: sanitizeStr(data.title, FIELD_LIMITS.NAME_MAX),
        memberId: member.id,
        memberName: sanitizeStr(member.fullName, FIELD_LIMITS.NAME_MAX),
        memberUid: sanitizeStr(member.uid || '', 128),
        memberEmail: sanitizeStr(member.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
        trainerId: sanitizeStr(trainer?.id || '', 128),
        trainerUid: sanitizeStr(trainer?.uid || firebaseUser?.uid || '', 128),
        trainerEmail: sanitizeStr((trainer?.email || firebaseUser?.email || '').toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
        trainerName: sanitizeStr(trainer?.fullName || userAccount?.displayName || 'Coach', FIELD_LIMITS.NAME_MAX),
        dailyCalories: Math.max(400, Math.min(12000, Number(data.dailyCalories))),
        proteinGrams: Math.max(0, Math.min(1000, Number(data.proteinGrams))),
        carbsGrams: Math.max(0, Math.min(1500, Number(data.carbsGrams))),
        fatsGrams: Math.max(0, Math.min(500, Number(data.fatsGrams))),
        mealsDescription: sanitizeStr(data.mealsDescription, FIELD_LIMITS.MEALS_MAX),
        recommendations: sanitizeStr(data.recommendations || '', 1000),
        startDate: sanitizeStr(data.startDate || todayIsoDate(), 30),
        endDate: sanitizeStr(data.endDate || addDaysToIso(todayIsoDate(), 30), 30),
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(existingId ? 'Diet plan updated.' : 'Diet plan assigned.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `dietPlans/${id}`);
    }
  };

  const deleteDietPlan = async (dietId: string) => {
    try {
      await deleteDoc(doc(db, 'dietPlans', dietId));
      showToast('Diet plan deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `dietPlans/${dietId}`);
    }
  };

  const addFitnessProgress = async (data: {
    memberId: string;
    recordedDate: string;
    weightKg: number;
    heightCm: number;
    chestCm?: number;
    waistCm?: number;
    armsCm?: number;
    thighsCm?: number;
    bodyFatPercent?: number;
    goal?: string;
    notes?: string;
    photoUrl?: string;
  }) => {
    const member = members.find((m) => m.id === data.memberId);
    if (!member) throw new Error('Member not found.');
    const id = generateId('PRG');
    const bmi = calculateBmi(data.weightKg, data.heightCm);
    const payload: Record<string, unknown> = {
      memberId: member.id,
      memberName: sanitizeStr(member.fullName, FIELD_LIMITS.NAME_MAX),
      memberUid: sanitizeStr(member.uid || firebaseUser?.uid || '', 128),
      memberEmail: sanitizeStr(member.email.toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
      trainerUid: sanitizeStr(member.assignedTrainerUid || firebaseUser?.uid || '', 128),
      trainerEmail: sanitizeStr((member.assignedTrainerEmail || '').toLowerCase(), FIELD_LIMITS.EMAIL_MAX),
      recordedDate: sanitizeStr(data.recordedDate, 30),
      weightKg: Number(data.weightKg),
      heightCm: Number(data.heightCm),
      bmi,
      goal: sanitizeStr(data.goal || '', 200),
      notes: sanitizeStr(data.notes || '', FIELD_LIMITS.DESC_MAX),
      photoUrl: sanitizeStr(data.photoUrl || '', FIELD_LIMITS.PHOTO_MAX),
      createdAt: serverTimestamp(),
    };
    if (data.chestCm !== undefined && data.chestCm > 0) payload.chestCm = Number(data.chestCm);
    if (data.waistCm !== undefined && data.waistCm > 0) payload.waistCm = Number(data.waistCm);
    if (data.armsCm !== undefined && data.armsCm > 0) payload.armsCm = Number(data.armsCm);
    if (data.thighsCm !== undefined && data.thighsCm > 0) payload.thighsCm = Number(data.thighsCm);
    if (data.bodyFatPercent !== undefined && data.bodyFatPercent > 0) payload.bodyFatPercent = Number(data.bodyFatPercent);

    try {
      await setDoc(doc(db, 'fitnessProgress', id), payload);
      showToast('Fitness progress entry logged.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `fitnessProgress/${id}`);
    }
  };

  const deleteFitnessProgress = async (progressId: string) => {
    try {
      await deleteDoc(doc(db, 'fitnessProgress', progressId));
      showToast('Progress entry removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `fitnessProgress/${progressId}`);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    const item = notificationsMap[notificationId];
    if (!item) return;
    if (userAccount?.role === 'owner' || item.targetUid === firebaseUser?.uid || item.targetEmail === firebaseUser?.email?.toLowerCase()) {
      try {
        await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
      }
    } else {
      setNotificationsMap((prev) => ({
        ...prev,
        [notificationId]: { ...prev[notificationId], isRead: true },
      }));
    }
  };

  const generateExpiryReminders = async (): Promise<number> => {
    const thresholds = settings.reminderDays || [7, 3, 1];
    let createdCount = 0;
    for (const m of members) {
      if (m.status !== 'active') continue;
      const daysLeft = daysUntilDate(m.expiryDate);
      if (daysLeft < 0) {
        await updateDoc(doc(db, 'members', m.id), { status: 'expired', updatedAt: serverTimestamp() });
        continue;
      }
      if (thresholds.includes(daysLeft) || (daysLeft <= 7 && daysLeft >= 0)) {
        const tag = `${m.id}_${daysLeft}d_${todayIsoDate()}`;
        const alreadySent = Object.values(notificationsMap).some(
          (n) => n.memberId === m.id && n.type === 'expiry' && n.message.includes(`(${daysLeft} day`)
        );
        if (!alreadySent) {
          await createNotification({
            targetUid: m.uid,
            targetEmail: m.email,
            targetRole: 'member',
            type: 'expiry',
            title: `Membership Expiring in ${daysLeft} Day${daysLeft === 1 ? '' : 's'}`,
            message: `${m.fullName} (${m.memberCode}) — ${m.planName} expires on ${m.expiryDate} (${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining). [${tag}]`,
            memberId: m.id,
          });
          createdCount++;
        }
      }
    }
    showToast(
      createdCount > 0
        ? `Generated ${createdCount} renewal reminder${createdCount === 1 ? '' : 's'}.`
        : 'All upcoming expiry reminders are already up to date.'
    );
    return createdCount;
  };

  const updateUserRole = async (targetUser: UserAccount, newRole: UserRole) => {
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: newRole,
        updatedAt: serverTimestamp(),
      });
      if (newRole === 'owner') {
        const adminRef = doc(db, 'admins', targetUser.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: targetUser.uid,
            email: targetUser.email,
            name: targetUser.displayName,
            createdAt: serverTimestamp(),
          });
        }
      }
      showToast(`Updated ${targetUser.displayName}'s role to ${newRole}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  return (
    <GymDataContext.Provider
      value={{
        loadingData,
        settings,
        plans,
        members,
        trainers,
        attendance,
        payments,
        trainerSessions,
        workouts,
        dietPlans,
        fitnessProgress,
        notifications,
        usersList,
        saveSettings,
        savePlan,
        deletePlan,
        seedStarterPlans,
        saveMember,
        updateMemberStatus,
        renewOrChangeMemberPlan,
        deleteMember,
        checkInMember,
        checkOutMember,
        recordPayment,
        updatePaymentStatus,
        saveTrainer,
        deleteTrainer,
        saveTrainerSession,
        updateTrainerSessionStatus,
        saveWorkoutPlan,
        toggleWorkoutExercise,
        deleteWorkoutPlan,
        saveDietPlan,
        deleteDietPlan,
        addFitnessProgress,
        deleteFitnessProgress,
        createNotification,
        markNotificationRead,
        generateExpiryReminders,
        updateUserRole,
      }}
    >
      {children}
    </GymDataContext.Provider>
  );
}

export function useGymData() {
  const ctx = useContext(GymDataContext);
  if (!ctx) throw new Error('useGymData must be used inside GymDataProvider');
  return ctx;
}
