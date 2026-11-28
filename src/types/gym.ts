export type UserRole = 'owner' | 'trainer' | 'member';

export type PageRoute =
  | 'dashboard'
  | 'trainer-dashboard'
  | 'member-dashboard'
  | 'members'
  | 'add-member'
  | 'member-profile'
  | 'plans'
  | 'attendance'
  | 'qr-scanner'
  | 'payments'
  | 'trainers'
  | 'workouts'
  | 'diet-plans'
  | 'progress'
  | 'notifications'
  | 'reports'
  | 'settings';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  phone?: string;
  photoUrl?: string;
  memberId?: string;
  trainerId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GymSettings {
  id?: string;
  gymName: string;
  gymLogoUrl?: string;
  address: string;
  phone: string;
  email: string;
  currency: 'INR' | 'USD' | 'EUR' | 'GBP';
  currencySymbol: string;
  reminderDays: number[];
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  whatsappNumber?: string;
  autoMarkExpired: boolean;
  accentColor: string;
  visibility: 'public_authenticated';
  updatedAt?: unknown;
}

export type PlanCategory = 'monthly' | 'quarterly' | 'half_yearly' | 'yearly' | 'custom';

export interface MembershipPlan {
  id: string;
  name: string;
  category: PlanCategory;
  durationDays: number;
  price: number;
  discountPercent: number;
  description?: string;
  isActive: boolean;
  visibility: 'public_authenticated';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Trainer {
  id: string;
  trainerCode: string;
  uid?: string;
  fullName: string;
  phone: string;
  email: string;
  specialization: string;
  joiningDate: string;
  salary: number;
  workingHours: string;
  status: 'active' | 'inactive';
  photoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Member {
  id: string;
  memberCode: string;
  uid?: string;
  fullName: string;
  phone: string;
  email: string;
  gender: 'Male' | 'Female' | 'Other';
  age: number;
  address?: string;
  joiningDate: string;
  planId: string;
  planName: string;
  startDate: string;
  expiryDate: string;
  emergencyContact?: string;
  assignedTrainerId?: string;
  assignedTrainerName?: string;
  assignedTrainerUid?: string;
  assignedTrainerEmail?: string;
  status: 'active' | 'inactive' | 'expired';
  photoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  memberUid?: string;
  memberEmail?: string;
  assignedTrainerUid?: string;
  assignedTrainerEmail?: string;
  dateKey: string;
  checkInTime: string;
  checkOutTime?: string;
  method: 'qr' | 'manual';
  status: 'checked_in' | 'checked_out';
  recordedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer';
export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'refunded';

export interface PaymentRecord {
  id: string;
  invoiceNumber: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  memberUid?: string;
  memberEmail?: string;
  planId?: string;
  planName: string;
  amount: number;
  discountAmount: number;
  finalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  status: PaymentStatus;
  confirmedByUid?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrainerSession {
  id: string;
  trainerId: string;
  trainerUid?: string;
  trainerEmail?: string;
  trainerName: string;
  memberId?: string;
  memberUid?: string;
  memberEmail?: string;
  memberName?: string;
  sessionDate: string;
  startTime: string;
  endTime?: string;
  sessionType: 'personal_training' | 'shift_attendance';
  status: 'scheduled' | 'completed' | 'cancelled';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkoutExercise {
  name: string;
  sets: number;
  reps: string;
  restSeconds: number;
  completed: boolean;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  memberId: string;
  memberName: string;
  memberUid?: string;
  memberEmail?: string;
  trainerId?: string;
  trainerUid?: string;
  trainerEmail?: string;
  trainerName?: string;
  scheduleDay: string;
  durationMinutes: number;
  goal?: string;
  exercises: WorkoutExercise[];
  status: 'active' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DietPlan {
  id: string;
  title: string;
  memberId: string;
  memberName: string;
  memberUid?: string;
  memberEmail?: string;
  trainerId?: string;
  trainerUid?: string;
  trainerEmail?: string;
  trainerName?: string;
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  mealsDescription: string;
  recommendations?: string;
  startDate?: string;
  endDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FitnessProgress {
  id: string;
  memberId: string;
  memberName: string;
  memberUid?: string;
  memberEmail?: string;
  trainerUid?: string;
  trainerEmail?: string;
  recordedDate: string;
  weightKg: number;
  heightCm: number;
  bmi: number;
  chestCm?: number;
  waistCm?: number;
  armsCm?: number;
  thighsCm?: number;
  bodyFatPercent?: number;
  goal?: string;
  notes?: string;
  photoUrl?: string;
  createdAt?: unknown;
}

export type NotificationType =
  | 'expiry'
  | 'payment_due'
  | 'payment_success'
  | 'renewal'
  | 'workout'
  | 'schedule'
  | 'announcement';

export interface NotificationItem {
  id: string;
  targetUid?: string;
  targetEmail?: string;
  targetRole: 'all' | 'owner' | 'trainer' | 'member';
  type: NotificationType;
  title: string;
  message: string;
  memberId?: string;
  isRead: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

// Validation limits mirrored from firebase-blueprint.json
export const FIELD_LIMITS = {
  NAME_MAX: 120,
  EMAIL_MAX: 200,
  PHONE_MAX: 30,
  ADDRESS_MAX: 300,
  NOTES_MAX: 400,
  DESC_MAX: 500,
  MEALS_MAX: 2000,
  PHOTO_MAX: 300000,
};
