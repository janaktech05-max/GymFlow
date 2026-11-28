import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Plus,
  QrCode,
  UserCheck,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { useToast } from './Toast';
import { downloadPaymentReceiptPdf } from '../lib/exports';
import { addDaysToIso, formatCurrency, todayIsoDate } from '../lib/utils';
import type { PageRoute, PaymentMethod, PaymentRecord, PaymentStatus } from '../types/gym';

type ActiveModal = 'member' | 'payment' | 'trainer' | 'checkin' | null;

export function QuickActionsMenu({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const {
    settings,
    plans,
    members,
    trainers,
    saveMember,
    seedStarterPlans,
    recordPayment,
    saveTrainer,
    checkInMember,
  } = useGymData();
  const { showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [saving, setSaving] = useState(false);

  const symbol = settings.currencySymbol || '₹';
  const today = todayIsoDate();

  // Add Member state
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mGender, setMGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [mAge, setMAge] = useState('25');
  const [mPlanId, setMPlanId] = useState('');
  const [mTrainerId, setMTrainerId] = useState('');
  const [mStartDate, setMStartDate] = useState(today);

  // Record Payment state
  const [pMemberId, setPMemberId] = useState('');
  const [pPlanId, setPPlanId] = useState('');
  const [pAmount, setPAmount] = useState('2499');
  const [pDiscount, setPDiscount] = useState('0');
  const [pPaidAmount, setPPaidAmount] = useState('2499');
  const [pMethod, setPMethod] = useState<PaymentMethod>('upi');
  const [pStatus, setPStatus] = useState<PaymentStatus>('pending');
  const [pConfirmPaid, setPConfirmPaid] = useState(false);
  const [pNotes, setPNotes] = useState('');
  const [lastReceipt, setLastReceipt] = useState<PaymentRecord | null>(null);

  // New Trainer state
  const [tName, setTName] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tSpec, setTSpec] = useState('Strength & Conditioning');
  const [tSalary, setTSalary] = useState('35000');
  const [tHours, setTHours] = useState('06:00 AM - 02:00 PM');

  // Quick Check-in state
  const [cMemberId, setCMemberId] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openModal = (modal: ActiveModal) => {
    setMenuOpen(false);
    setLastReceipt(null);
    if (modal === 'member') {
      setMName('');
      setMPhone('');
      setMEmail('');
      setMGender('Male');
      setMAge('25');
      setMPlanId(plans[0]?.id || '');
      setMTrainerId('');
      setMStartDate(today);
    }
    if (modal === 'payment') {
      const firstMember = members[0];
      setPMemberId(firstMember?.id || '');
      const plan = plans.find((p) => p.id === firstMember?.planId) || plans[0];
      setPPlanId(plan?.id || '');
      const price = plan?.price ?? 2499;
      const disc = plan ? Math.round((plan.price * plan.discountPercent) / 100) : 0;
      setPAmount(String(price));
      setPDiscount(String(disc));
      setPPaidAmount(String(Math.max(0, price - disc)));
      setPMethod('upi');
      setPStatus('pending');
      setPConfirmPaid(false);
      setPNotes('');
    }
    if (modal === 'trainer') {
      setTName('');
      setTPhone('');
      setTEmail('');
      setTSpec('Strength & Conditioning');
      setTSalary('35000');
      setTHours('06:00 AM - 02:00 PM');
    }
    if (modal === 'checkin') {
      const firstActive = members.find((m) => m.status === 'active');
      setCMemberId(firstActive?.id || '');
    }
    setActiveModal(modal);
  };

  const selectedPlan = plans.find((p) => p.id === mPlanId);
  const memberExpiryPreview = selectedPlan
    ? addDaysToIso(mStartDate, selectedPlan.durationDays)
    : addDaysToIso(mStartDate, 30);

  const handleQuickAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mPlanId) {
      showToast('Please select or initialize a membership plan first.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveMember({
        fullName: mName,
        phone: mPhone,
        email: mEmail,
        gender: mGender,
        age: Math.max(10, Math.min(120, Number(mAge) || 25)),
        joiningDate: today,
        planId: mPlanId,
        startDate: mStartDate,
        assignedTrainerId: mTrainerId || undefined,
        status: 'active',
      });
      setActiveModal(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to register member.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickNetAmount = Math.max(0, (Number(pAmount) || 0) - (Number(pDiscount) || 0));
  const quickPendingPreview =
    pStatus === 'pending' ? quickNetAmount : Math.max(0, quickNetAmount - Math.max(0, Number(pPaidAmount) || 0));

  const syncQuickPaymentTotals = (nextAmt: string, nextDisc: string) => {
    const nextNet = Math.max(0, (Number(nextAmt) || 0) - (Number(nextDisc) || 0));
    if (pStatus === 'paid') {
      setPPaidAmount(String(nextNet));
    } else if (pStatus === 'partial' && (Number(pPaidAmount) || 0) >= nextNet && nextNet > 0) {
      setPPaidAmount(String(nextNet));
      setPStatus('paid');
    }
  };

  const handleQuickPaidChange = (nextPaidStr: string) => {
    setPPaidAmount(nextPaidStr);
    const val = Math.max(0, Number(nextPaidStr) || 0);
    if (val <= 0) {
      setPStatus('pending');
      setPConfirmPaid(false);
    } else if (val < quickNetAmount) {
      setPStatus('partial');
      setPConfirmPaid(false);
    } else {
      setPStatus('paid');
    }
  };

  const handleQuickStatusChange = (next: PaymentStatus) => {
    setPStatus(next);
    if (next === 'paid') {
      setPPaidAmount(String(quickNetAmount));
    } else if (next === 'pending') {
      setPPaidAmount('0');
      setPConfirmPaid(false);
    } else {
      setPConfirmPaid(false);
      const curr = Number(pPaidAmount) || 0;
      if (curr <= 0 || curr >= quickNetAmount) {
        setPPaidAmount(String(Math.round(quickNetAmount / 2)));
      }
    }
  };

  const handlePaymentMemberChange = (id: string) => {
    setPMemberId(id);
    const m = members.find((mem) => mem.id === id);
    if (m) {
      setPPlanId(m.planId);
      const pl = plans.find((p) => p.id === m.planId);
      if (pl) {
        const disc = Math.round((pl.price * pl.discountPercent) / 100);
        const net = Math.max(0, pl.price - disc);
        setPAmount(String(pl.price));
        setPDiscount(String(disc));
        setPPaidAmount(pStatus === 'pending' ? '0' : String(net));
      }
    }
  };

  const handleQuickPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pMemberId) {
      showToast('Please select a member.', 'error');
      return;
    }
    if (pStatus === 'paid' && !pConfirmPaid) {
      showToast('Please check the confirmation box before marking Paid.', 'error');
      return;
    }
    const plan = plans.find((p) => p.id === pPlanId);
    const member = members.find((m) => m.id === pMemberId);
    setSaving(true);
    try {
      const created = await recordPayment({
        memberId: pMemberId,
        planId: pPlanId,
        planName: plan?.name || member?.planName || 'Membership Fee',
        amount: Number(pAmount),
        discountAmount: Number(pDiscount),
        paidAmount: pStatus === 'pending' ? 0 : Number(pPaidAmount),
        paymentMethod: pMethod,
        paymentDate: today,
        status: pStatus,
        confirmedPaid: pConfirmPaid,
        notes: pNotes,
      });
      setLastReceipt(created);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveTrainer({
        fullName: tName,
        phone: tPhone,
        email: tEmail,
        specialization: tSpec,
        joiningDate: today,
        salary: Math.max(0, Number(tSalary) || 0),
        workingHours: tHours,
        status: 'active',
      });
      setActiveModal(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add trainer.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = members.find((m) => m.id === cMemberId);
    if (!member) {
      showToast('Select an active member.', 'error');
      return;
    }
    setSaving(true);
    try {
      await checkInMember(member, 'manual');
      setActiveModal(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check-in failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeMembers = members.filter((m) => m.status === 'active');

  return (
    <>
      {/* Backdrop when menu is open */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px]"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Floating Quick Actions Menu */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
        {menuOpen && (
          <div
            role="menu"
            aria-label="Owner quick actions"
            className="w-60 bg-[#121418] border border-[#242830] rounded-xl p-2 shadow-2xl space-y-1 transition-all duration-150"
          >
            <div className="px-3 py-1.5 border-b border-[#1F232B] mb-1">
              <p className="text-xs font-medium text-zinc-400">Instant Club Actions</p>
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={() => openModal('member')}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-zinc-100 hover:bg-[#1A1F1C] hover:text-[#4ADE80] rounded-lg transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 text-[#4ADE80] shrink-0" />
              <span>Add Member</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => openModal('payment')}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-zinc-100 hover:bg-[#1A1F1C] hover:text-[#4ADE80] rounded-lg transition-colors whitespace-nowrap"
            >
              <CreditCard className="w-4 h-4 text-[#4ADE80] shrink-0" />
              <span>Record Payment</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => openModal('trainer')}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-zinc-100 hover:bg-[#1A1F1C] hover:text-[#4ADE80] rounded-lg transition-colors whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-[#4ADE80] shrink-0" />
              <span>New Trainer</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => openModal('checkin')}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-zinc-100 hover:bg-[#1A1F1C] hover:text-[#4ADE80] rounded-lg transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4 text-[#4ADE80] shrink-0" />
              <span>Quick Check-In</span>
            </button>

            <div className="pt-1 mt-1 border-t border-[#1F232B]">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('qr-scanner');
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-zinc-300 hover:bg-[#181B20] hover:text-white rounded-lg transition-colors whitespace-nowrap"
              >
                <QrCode className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>Open QR Scanner</span>
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label="Toggle Quick Actions menu"
          className="h-12 px-4 inline-flex items-center gap-2.5 rounded-xl bg-[#22C55E] text-[#050708] font-display font-semibold text-sm shadow-xl hover:bg-[#16A34A] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
        >
          {menuOpen ? (
            <X className="w-4 h-4 shrink-0" />
          ) : (
            <Zap className="w-4 h-4 shrink-0" />
          )}
          <span>Quick Actions</span>
        </button>
      </div>

      {/* Inline Quick Modal: Add Member */}
      {activeModal === 'member' && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-semibold text-white">Quick Add Member</h3>
                <p className="text-xs text-zinc-400">Saves directly to Firestore & activates membership.</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {plans.length === 0 && (
              <div className="p-3 rounded-lg bg-[#0D0F12] border border-amber-500/40 flex items-center justify-between gap-2 text-xs text-amber-200">
                <span>No plans found. Create starter plans first.</span>
                <button
                  type="button"
                  onClick={seedStarterPlans}
                  className="px-3 py-1.5 font-semibold bg-[#22C55E] text-[#050708] rounded-md whitespace-nowrap"
                >
                  Create Starter Plans
                </button>
              </div>
            )}

            <form onSubmit={handleQuickAddMember} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    placeholder="Karan Mehta"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Phone *</label>
                  <input
                    type="tel"
                    required
                    value={mPhone}
                    onChange={(e) => setMPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={mEmail}
                    onChange={(e) => setMEmail(e.target.value)}
                    placeholder="karan@example.com"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Gender</label>
                    <select
                      value={mGender}
                      onChange={(e) => setMGender(e.target.value as 'Male' | 'Female' | 'Other')}
                      className="w-full px-2.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Age *</label>
                    <input
                      type="number"
                      min={10}
                      max={120}
                      required
                      value={mAge}
                      onChange={(e) => setMAge(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Membership Plan *</label>
                  <select
                    required
                    value={mPlanId}
                    onChange={(e) => setMPlanId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="">Select plan...</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.durationDays}d)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Assigned Trainer</label>
                  <select
                    value={mTrainerId}
                    onChange={(e) => setMTrainerId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="">Unassigned</option>
                    {trainers
                      .filter((t) => t.status === 'active')
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={mStartDate}
                    onChange={(e) => setMStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Expiry Date</label>
                  <input
                    type="text"
                    disabled
                    value={memberExpiryPreview}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12]/60 border border-[#242830] rounded-lg text-[#4ADE80] font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#1F232B]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onNavigate('add-member');
                  }}
                  className="text-xs text-zinc-400 hover:text-white underline"
                >
                  Open full registration form
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-3.5 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] disabled:opacity-50"
                  >
                    {saving ? 'Registering...' : 'Register Member'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Quick Modal: Record Payment */}
      {activeModal === 'payment' && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-semibold text-white">Quick Record Payment</h3>
                <p className="text-xs text-zinc-400">Generates invoice & updates revenue immediately.</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {lastReceipt ? (
              <div className="space-y-4 py-2">
                <div className="p-4 rounded-lg bg-[#0D0F12] border border-[#22C55E]/40 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="text-sm font-semibold text-white">
                      Invoice {lastReceipt.invoiceNumber} Recorded
                    </p>
                    <p className="text-zinc-300">
                      {lastReceipt.memberName} · {formatCurrency(lastReceipt.paidAmount, symbol)} ({lastReceipt.status.toUpperCase()})
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => downloadPaymentReceiptPdf(lastReceipt, settings)}
                    className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                  >
                    Download PDF Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-200 rounded-lg"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : members.length === 0 ? (
              <div className="py-4 space-y-3 text-center">
                <p className="text-sm text-zinc-400">Register a member before recording a payment.</p>
                <button
                  type="button"
                  onClick={() => openModal('member')}
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg"
                >
                  Add Member First
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuickPayment} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Member *</label>
                    <select
                      required
                      value={pMemberId}
                      onChange={(e) => handlePaymentMemberChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                    >
                      <option value="">Select member...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({m.memberCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Method</label>
                    <select
                      value={pMethod}
                      onChange={(e) => setPMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                    >
                      <option value="upi">UPI</option>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Amount ({symbol})</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={pAmount}
                      onChange={(e) => {
                        setPAmount(e.target.value);
                        syncQuickPaymentTotals(e.target.value, pDiscount);
                      }}
                      className="w-full px-2.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Discount ({symbol})</label>
                    <input
                      type="number"
                      min={0}
                      value={pDiscount}
                      onChange={(e) => {
                        setPDiscount(e.target.value);
                        syncQuickPaymentTotals(pAmount, e.target.value);
                      }}
                      className="w-full px-2.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Paid ({symbol})</label>
                    <input
                      type="number"
                      min={0}
                      max={quickNetAmount}
                      value={pStatus === 'pending' ? '0' : pPaidAmount}
                      onChange={(e) => handleQuickPaidChange(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0D0F12] border border-[#1F232B] text-xs">
                  <span className="text-zinc-400">
                    Net: <strong className="font-mono text-white">{formatCurrency(quickNetAmount, symbol)}</strong>
                  </span>
                  <span className="text-zinc-400">
                    Pending: <strong className="font-mono text-amber-300">{formatCurrency(quickPendingPreview, symbol)}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Status (Auto-Synced)</label>
                    <select
                      value={pStatus}
                      onChange={(e) => handleQuickStatusChange(e.target.value as PaymentStatus)}
                      className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="partial">Partial</option>
                      <option value="paid">Paid</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Notes</label>
                    <input
                      type="text"
                      value={pNotes}
                      onChange={(e) => setPNotes(e.target.value)}
                      placeholder="Ref / notes"
                      className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                    />
                  </div>
                </div>

                {pStatus === 'paid' && (
                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0D0F12] border border-[#22C55E]/30 text-xs text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pConfirmPaid}
                      onChange={(e) => setPConfirmPaid(e.target.checked)}
                      className="mt-0.5 accent-[#22C55E]"
                    />
                    <span>
                      I confirm receipt of{' '}
                      <strong className="font-mono text-[#4ADE80]">
                        {formatCurrency(Number(pPaidAmount), symbol)}
                      </strong>{' '}
                      via {pMethod.toUpperCase()}.
                    </span>
                  </label>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1F232B]">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-3.5 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                  >
                    {saving ? 'Recording...' : 'Record Payment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Inline Quick Modal: New Trainer */}
      {activeModal === 'trainer' && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-semibold text-white">Quick Add Trainer</h3>
                <p className="text-xs text-zinc-400">Creates trainer profile & enables coach role invite.</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickTrainer} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={tName}
                    onChange={(e) => setTName(e.target.value)}
                    placeholder="Vikram Rathore"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Phone *</label>
                  <input
                    type="tel"
                    required
                    value={tPhone}
                    onChange={(e) => setTPhone(e.target.value)}
                    placeholder="+91 98765 12345"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                    placeholder="coach@irongrid.club"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Specialization *</label>
                  <input
                    type="text"
                    required
                    value={tSpec}
                    onChange={(e) => setTSpec(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Salary ({symbol}) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={tSalary}
                    onChange={(e) => setTSalary(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Working Hours *</label>
                  <input
                    type="text"
                    required
                    value={tHours}
                    onChange={(e) => setTHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1F232B]">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-3.5 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                >
                  {saving ? 'Adding...' : 'Add Trainer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Quick Modal: Quick Check-In */}
      {activeModal === 'checkin' && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">Quick Member Check-In</h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {activeMembers.length === 0 ? (
              <p className="text-sm text-zinc-400 py-2">No active members available to check in.</p>
            ) : (
              <form onSubmit={handleQuickCheckIn} className="space-y-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Active Member *</label>
                  <select
                    required
                    value={cMemberId}
                    onChange={(e) => setCMemberId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="">Select member...</option>
                    {activeMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.memberCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-3.5 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                  >
                    {saving ? 'Checking In...' : 'Check In'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
