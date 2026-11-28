import React, { useMemo } from 'react';
import {
  CalendarCheck,
  CheckSquare,
  CreditCard,
  Download,
  Dumbbell,
  Square,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { Avatar, EmptyState, KpiCard, QrCodeCard, StatusIndicator } from '../components/UiPrimitives';
import { downloadPaymentReceiptPdf } from '../lib/exports';
import { daysUntilDate, encodeMemberQrPayload, formatCurrency } from '../lib/utils';
import type { PageRoute } from '../types/gym';

export function MemberDashboardPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { userAccount } = useAuth();
  const {
    settings,
    members,
    attendance,
    payments,
    workouts,
    dietPlans,
    fitnessProgress,
    checkInMember,
    toggleWorkoutExercise,
  } = useGymData();
  const { showToast } = useToast();

  const symbol = settings.currencySymbol || '₹';

  const myMember = useMemo(() => {
    if (!userAccount) return members[0];
    return (
      members.find((m) => m.email.toLowerCase() === userAccount.email.toLowerCase()) ||
      members[0]
    );
  }, [members, userAccount]);

  const myAttendance = useMemo(
    () => (myMember ? attendance.filter((a) => a.memberId === myMember.id) : attendance),
    [attendance, myMember]
  );

  const myPayments = useMemo(
    () => (myMember ? payments.filter((p) => p.memberId === myMember.id) : payments),
    [payments, myMember]
  );

  const myWorkouts = useMemo(
    () => (myMember ? workouts.filter((w) => w.memberId === myMember.id) : workouts),
    [workouts, myMember]
  );

  const myDiet = useMemo(
    () => (myMember ? dietPlans.find((d) => d.memberId === myMember.id) : dietPlans[0]),
    [dietPlans, myMember]
  );

  const latestProgress = useMemo(() => {
    const list = myMember
      ? fitnessProgress.filter((p) => p.memberId === myMember.id)
      : fitnessProgress;
    return list[list.length - 1];
  }, [fitnessProgress, myMember]);

  const daysLeft = myMember ? daysUntilDate(myMember.expiryDate) : 0;

  const handleSelfCheckIn = async () => {
    if (!myMember) return;
    try {
      await checkInMember(myMember, 'qr');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check-in failed.', 'error');
    }
  };

  if (!myMember) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="Member Profile Pending Link"
        description="Your login email is not yet linked to an active gym membership profile. Ask the club desk to register your email address."
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Membership Digital Pass & Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#121418] border border-[#242830] rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar src={myMember.photoUrl} name={myMember.fullName} size="lg" />
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl font-display font-bold text-white">{myMember.fullName}</h2>
                  <StatusIndicator status={myMember.status} />
                </div>
                <p className="text-sm text-zinc-400 font-mono mt-0.5">
                  {myMember.memberCode} · {myMember.planName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSelfCheckIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] whitespace-nowrap shrink-0"
            >
              <CalendarCheck className="w-4 h-4" />
              Check In Now
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#1F232B]">
            <div>
              <p className="text-xs text-zinc-500">Valid Until</p>
              <p className="text-sm font-mono font-semibold text-white mt-1">
                {myMember.expiryDate}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Days Remaining</p>
              <p className="text-sm font-mono font-semibold text-[#4ADE80] mt-1">
                {daysLeft >= 0 ? `${daysLeft} days` : 'Expired'}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Assigned Coach</p>
              <p className="text-sm font-medium text-white mt-1 truncate">
                {myMember.assignedTrainerName || 'Unassigned'}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Total Check-Ins</p>
              <p className="text-sm font-mono font-semibold text-white mt-1">
                {myAttendance.length}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#121418] border border-[#242830] rounded-xl p-6 flex flex-col items-center justify-center">
          <QrCodeCard
            payload={encodeMemberQrPayload(myMember.id, myMember.memberCode)}
            filename={`QR_${myMember.memberCode}`}
            label={`Digital Pass · ${myMember.memberCode}`}
            size={140}
          />
        </div>
      </div>

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Active Workouts"
          value={myWorkouts.filter((w) => w.status === 'active').length}
          subtext="Assigned routines"
          accent
          onClick={() => onNavigate('workouts')}
        />
        <KpiCard
          label="Current Weight"
          value={latestProgress ? `${latestProgress.weightKg} kg` : '—'}
          subtext={latestProgress ? `BMI ${latestProgress.bmi}` : 'Log first check-in'}
          onClick={() => onNavigate('progress')}
        />
        <KpiCard
          label="Daily Calorie Target"
          value={myDiet ? `${myDiet.dailyCalories} kcal` : '—'}
          subtext={myDiet ? `${myDiet.proteinGrams}g protein` : 'No diet plan assigned'}
          onClick={() => onNavigate('diet-plans')}
        />
        <KpiCard
          label="Paid Invoices"
          value={myPayments.filter((p) => p.status === 'paid').length}
          subtext="Downloadable PDF receipts"
          onClick={() => onNavigate('payments')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interactive Workout Checklist */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-white">Today's Workout Plan</h3>
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="text-xs text-[#4ADE80] hover:underline"
            >
              All Workouts
            </button>
          </div>
          {myWorkouts.length === 0 ? (
            <EmptyState
              icon={Dumbbell}
              title="No workout plans assigned"
              description="Your coach will publish your training routine here."
            />
          ) : (
            <div className="space-y-4">
              {myWorkouts.slice(0, 2).map((w) => (
                <div key={w.id} className="space-y-2.5 pb-3 border-b border-[#1F232B] last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">{w.title}</p>
                      <p className="text-xs text-zinc-400">
                        {w.scheduleDay} · {w.durationMinutes} min
                      </p>
                    </div>
                    <StatusIndicator status={w.status} />
                  </div>
                  <div className="space-y-1.5">
                    {w.exercises.map((ex, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleWorkoutExercise(w.id, idx)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#0D0F12] border border-[#1F232B] hover:border-[#22C55E]/40 text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {ex.completed ? (
                            <CheckSquare className="w-4 h-4 text-[#22C55E] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-zinc-500 shrink-0" />
                          )}
                          <span
                            className={`text-xs font-medium truncate ${
                              ex.completed ? 'line-through text-zinc-500' : 'text-zinc-200'
                            }`}
                          >
                            {ex.name}
                          </span>
                        </div>
                        <span className="text-xs font-mono text-zinc-400 shrink-0">
                          {ex.sets} × {ex.reps}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payments & Receipts + Diet Summary */}
        <div className="space-y-6">
          <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-semibold text-white">Recent Payments</h3>
              <button
                type="button"
                onClick={() => onNavigate('payments')}
                className="text-xs text-[#4ADE80] hover:underline"
              >
                All Invoices
              </button>
            </div>
            {myPayments.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No billing records"
                description="Your membership payment receipts will appear here."
              />
            ) : (
              <div className="divide-y divide-[#1F232B]">
                {myPayments.slice(0, 4).map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{p.planName}</p>
                      <p className="text-xs text-zinc-400 font-mono">
                        {p.invoiceNumber} · {p.paymentDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-mono font-semibold text-white tabular-nums">
                        {formatCurrency(p.paidAmount, symbol)}
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadPaymentReceiptPdf(p, settings)}
                        title="Download PDF Receipt"
                        className="p-1.5 rounded-lg bg-[#181B20] border border-[#242830] text-zinc-300 hover:text-[#4ADE80]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-semibold text-white">Diet & Progress</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('diet-plans')}
                  className="inline-flex items-center gap-1 text-xs text-[#4ADE80] hover:underline"
                >
                  <Utensils className="w-3.5 h-3.5" />
                  Diet
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('progress')}
                  className="inline-flex items-center gap-1 text-xs text-[#4ADE80] hover:underline"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Progress
                </button>
              </div>
            </div>
            {myDiet ? (
              <div className="text-xs text-zinc-300 space-y-1.5">
                <p className="font-medium text-white">{myDiet.title}</p>
                <p className="font-mono text-zinc-400">
                  {myDiet.dailyCalories} kcal · P {myDiet.proteinGrams}g · C {myDiet.carbsGrams}g · F {myDiet.fatsGrams}g
                </p>
                <p className="text-zinc-400 line-clamp-2">{myDiet.mealsDescription}</p>
              </div>
            ) : (
              <p className="text-xs text-zinc-500">No diet plan assigned yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
