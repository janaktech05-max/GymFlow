import React, { useMemo, useState } from 'react';
import { ArrowLeft, CalendarCheck, Download, Pencil, RefreshCw, X } from 'lucide-react';
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { Avatar, QrCodeCard, StatusIndicator } from '../components/UiPrimitives';
import { downloadPaymentReceiptPdf } from '../lib/exports';
import { daysUntilDate, encodeMemberQrPayload, formatCurrency, todayIsoDate } from '../lib/utils';

export function MemberProfilePage({
  memberId,
  onBack,
  onEdit,
}: {
  memberId: string | null;
  onBack: () => void;
  onEdit: (id: string) => void;
}) {
  const { activeViewRole } = useAuth();
  const {
    settings,
    members,
    plans,
    attendance,
    payments,
    workouts,
    dietPlans,
    fitnessProgress,
    checkInMember,
    renewOrChangeMemberPlan,
  } = useGymData();
  const { showToast } = useToast();

  const [planModalMode, setPlanModalMode] = useState<'renew' | 'upgrade' | 'downgrade' | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [startDate, setStartDate] = useState(todayIsoDate());
  const [busy, setBusy] = useState(false);

  const member = useMemo(
    () => members.find((m) => m.id === memberId) || members[0],
    [members, memberId]
  );

  const symbol = settings.currencySymbol || '₹';

  const memberAttendance = useMemo(
    () => (member ? attendance.filter((a) => a.memberId === member.id) : []),
    [attendance, member]
  );
  const memberPayments = useMemo(
    () => (member ? payments.filter((p) => p.memberId === member.id) : []),
    [payments, member]
  );
  const memberWorkouts = useMemo(
    () => (member ? workouts.filter((w) => w.memberId === member.id) : []),
    [workouts, member]
  );
  const memberDiet = useMemo(
    () => (member ? dietPlans.filter((d) => d.memberId === member.id) : []),
    [dietPlans, member]
  );
  const memberProgress = useMemo(
    () => (member ? fitnessProgress.filter((p) => p.memberId === member.id) : []),
    [fitnessProgress, member]
  );

  if (!member) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Members
        </button>
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-8 text-center text-zinc-400">
          Member not found.
        </div>
      </div>
    );
  }

  const daysLeft = daysUntilDate(member.expiryDate);

  const handleOpenPlanModal = (mode: 'renew' | 'upgrade' | 'downgrade') => {
    setPlanModalMode(mode);
    setSelectedPlanId(member.planId || plans[0]?.id || '');
    setStartDate(todayIsoDate());
  };

  const handleConfirmPlanChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planModalMode || !selectedPlanId) return;
    setBusy(true);
    try {
      await renewOrChangeMemberPlan(member.id, selectedPlanId, startDate, planModalMode);
      setPlanModalMode(null);
    } finally {
      setBusy(false);
    }
  };

  const handleManualCheckIn = async () => {
    try {
      await checkInMember(member, 'manual');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check-in failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Directory
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleManualCheckIn}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50"
          >
            <CalendarCheck className="w-4 h-4 text-[#4ADE80]" />
            Check In
          </button>
          {activeViewRole === 'owner' && (
            <>
              <button
                type="button"
                onClick={() => handleOpenPlanModal('renew')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50"
              >
                <RefreshCw className="w-4 h-4 text-[#4ADE80]" />
                Renew / Change Plan
              </button>
              <button
                type="button"
                onClick={() => onEdit(member.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
              >
                <Pencil className="w-4 h-4" />
                Edit Profile
              </button>
            </>
          )}
        </div>
      </div>

      {/* Top Profile & QR Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#121418] border border-[#242830] rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-5">
            <Avatar src={member.photoUrl} name={member.fullName} size="xl" />
            <div className="space-y-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-2xl font-display font-bold text-white">{member.fullName}</h2>
                <StatusIndicator status={member.status} />
              </div>
              <p className="text-sm font-mono text-[#4ADE80]">{member.memberCode}</p>
              <p className="text-xs text-zinc-400">
                {member.email} · {member.phone}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#1F232B] text-xs">
            <div>
              <p className="text-zinc-500">Current Plan</p>
              <p className="text-sm font-medium text-white mt-1">{member.planName}</p>
            </div>
            <div>
              <p className="text-zinc-500">Start / Expiry</p>
              <p className="text-sm font-mono text-white mt-1">
                {member.startDate} → {member.expiryDate}
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                {daysLeft >= 0 ? `${daysLeft} days remaining` : `Expired ${Math.abs(daysLeft)}d ago`}
              </p>
            </div>
            <div>
              <p className="text-zinc-500">Assigned Trainer</p>
              <p className="text-sm font-medium text-white mt-1">
                {member.assignedTrainerName || 'Unassigned'}
              </p>
            </div>
            <div>
              <p className="text-zinc-500">Demographics</p>
              <p className="text-sm text-white mt-1">
                {member.gender} · {member.age} yrs
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-zinc-500">Address</p>
              <p className="text-sm text-zinc-200 mt-1">{member.address || '—'}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-zinc-500">Emergency Contact</p>
              <p className="text-sm text-zinc-200 mt-1">{member.emergencyContact || '—'}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#121418] border border-[#242830] rounded-xl p-6 flex flex-col items-center justify-center">
          <QrCodeCard
            payload={encodeMemberQrPayload(member.id, member.memberCode)}
            filename={`QR_${member.memberCode}`}
            label={`QR Check-In · ${member.memberCode}`}
          />
        </div>
      </div>

      {/* Attendance & Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-display font-semibold text-white">
            Attendance History ({memberAttendance.length})
          </h3>
          {memberAttendance.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 text-center">No check-ins recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#1F232B] max-h-72 overflow-y-auto">
              {memberAttendance.slice(0, 15).map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-mono text-white">{a.dateKey}</p>
                    <p className="text-zinc-400">
                      In: {a.checkInTime}
                      {a.checkOutTime ? ` · Out: ${a.checkOutTime}` : ''} · {a.method.toUpperCase()}
                    </p>
                  </div>
                  <StatusIndicator status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-display font-semibold text-white">
            Payment History ({memberPayments.length})
          </h3>
          {memberPayments.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 text-center">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#1F232B] max-h-72 overflow-y-auto">
              {memberPayments.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-mono text-white">{p.invoiceNumber}</p>
                    <p className="text-zinc-400">
                      {p.paymentDate} · {p.paymentMethod.toUpperCase()} · {p.planName}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono font-semibold text-white">
                        {formatCurrency(p.paidAmount, symbol)}
                      </p>
                      <StatusIndicator status={p.status} />
                    </div>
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
      </div>

      {/* Workouts, Diet & Progress Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-display font-semibold text-white">
            Workouts & Diet Plans
          </h3>
          <div className="space-y-3 text-xs">
            {memberWorkouts.map((w) => (
              <div key={w.id} className="p-3 rounded-lg bg-[#0D0F12] border border-[#1F232B]">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-white">{w.title}</p>
                  <StatusIndicator status={w.status} />
                </div>
                <p className="text-zinc-400 mt-1">
                  {w.scheduleDay} · {w.exercises.length} exercises · {w.durationMinutes} min
                </p>
              </div>
            ))}
            {memberDiet.map((d) => (
              <div key={d.id} className="p-3 rounded-lg bg-[#0D0F12] border border-[#1F232B]">
                <p className="font-medium text-white">{d.title} (Diet Plan)</p>
                <p className="font-mono text-zinc-400 mt-1">
                  {d.dailyCalories} kcal · P {d.proteinGrams}g / C {d.carbsGrams}g / F {d.fatsGrams}g
                </p>
              </div>
            ))}
            {memberWorkouts.length === 0 && memberDiet.length === 0 && (
              <p className="text-sm text-zinc-500 py-4 text-center">No workouts or diet plans assigned yet.</p>
            )}
          </div>
        </div>

        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-display font-semibold text-white">Weight Progress</h3>
          {memberProgress.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 text-center">No fitness progress logs yet.</p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={memberProgress}>
                  <CartesianGrid stroke="#1F232B" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="recordedDate" stroke="#71717A" fontSize={11} />
                  <YAxis stroke="#71717A" fontSize={11} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D0F12',
                      border: '1px solid #242830',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                  />
                  <Line type="monotone" dataKey="weightKg" stroke="#22C55E" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Renew / Upgrade / Downgrade Plan Modal */}
      {planModalMode && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">
                Renew or Change Membership Plan
              </h3>
              <button
                type="button"
                onClick={() => setPlanModalMode(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmPlanChange} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Action Type</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#0D0F12] border border-[#242830] rounded-lg">
                  {(['renew', 'upgrade', 'downgrade'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPlanModalMode(m)}
                      className={`py-1.5 text-xs font-medium rounded-md capitalize ${
                        planModalMode === m ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Select Plan</label>
                <select
                  required
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCurrency(p.price, symbol)} ({p.durationDays}d)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Effective Start Date</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanModalMode(null)}
                  className="px-4 py-2 text-xs font-medium bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                >
                  {busy ? 'Updating...' : 'Confirm Plan Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
