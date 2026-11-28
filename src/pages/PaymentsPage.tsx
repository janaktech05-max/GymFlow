import React, { useMemo, useState } from 'react';
import { CreditCard, Download, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { EmptyState, KpiCard, StatusIndicator } from '../components/UiPrimitives';
import { downloadPaymentReceiptPdf } from '../lib/exports';
import { addDaysToIso, formatCurrency, todayIsoDate } from '../lib/utils';
import type { PaymentMethod, PaymentRecord, PaymentStatus } from '../types/gym';

export function PaymentsPage() {
  const { activeViewRole } = useAuth();
  const {
    settings,
    members,
    plans,
    payments,
    recordPayment,
    updatePaymentStatus,
  } = useGymData();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [memberId, setMemberId] = useState('');
  const [planId, setPlanId] = useState('');
  const [amount, setAmount] = useState('2499');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('2499');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [paymentDate, setPaymentDate] = useState(todayIsoDate());
  const [status, setStatus] = useState<PaymentStatus>('pending');
  const [confirmedPaid, setConfirmedPaid] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Confirm settlement modal
  const [settlePayment, setSettlePayment] = useState<PaymentRecord | null>(null);
  const [settleAmount, setSettleAmount] = useState('0');
  const [settleConfirm, setSettleConfirm] = useState(false);

  const isOwner = activeViewRole === 'owner';
  const symbol = settings.currencySymbol || '₹';
  const today = todayIsoDate();
  const weekAgo = addDaysToIso(today, -6);
  const currentMonth = today.slice(0, 7);

  const revenueSummary = useMemo(() => {
    const valid = payments.filter((p) => p.status !== 'refunded');
    const daily = valid
      .filter((p) => p.paymentDate === today)
      .reduce((acc, p) => acc + p.paidAmount, 0);
    const weekly = valid
      .filter((p) => p.paymentDate >= weekAgo && p.paymentDate <= today)
      .reduce((acc, p) => acc + p.paidAmount, 0);
    const monthly = valid
      .filter((p) => p.paymentDate.startsWith(currentMonth))
      .reduce((acc, p) => acc + p.paidAmount, 0);
    const pending = valid
      .filter((p) => p.status === 'pending' || p.status === 'partial')
      .reduce((acc, p) => acc + p.pendingAmount, 0);
    return { daily, weekly, monthly, pending };
  }, [payments, today, weekAgo, currentMonth]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.memberName.toLowerCase().includes(q) ||
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.memberCode.toLowerCase().includes(q)
      );
    });
  }, [payments, statusFilter, search]);

  const netAmount = Math.max(0, (Number(amount) || 0) - (Number(discountAmount) || 0));
  const pendingPreview =
    status === 'pending' ? netAmount : Math.max(0, netAmount - Math.max(0, Number(paidAmount) || 0));

  const syncAfterTotalsChange = (nextAmountStr: string, nextDiscountStr: string) => {
    const nextNet = Math.max(0, (Number(nextAmountStr) || 0) - (Number(nextDiscountStr) || 0));
    if (status === 'paid') {
      setPaidAmount(String(nextNet));
    } else if (status === 'partial') {
      const currPaid = Number(paidAmount) || 0;
      if (currPaid >= nextNet && nextNet > 0) {
        setPaidAmount(String(nextNet));
        setStatus('paid');
      }
    }
  };

  const handlePaidNowChange = (nextPaidStr: string) => {
    setPaidAmount(nextPaidStr);
    const val = Math.max(0, Number(nextPaidStr) || 0);
    if (val <= 0) {
      setStatus('pending');
      setConfirmedPaid(false);
    } else if (val < netAmount) {
      setStatus('partial');
      setConfirmedPaid(false);
    } else {
      setStatus('paid');
    }
  };

  const handleStatusChange = (next: PaymentStatus) => {
    setStatus(next);
    if (next === 'paid') {
      setPaidAmount(String(netAmount));
    } else if (next === 'pending') {
      setPaidAmount('0');
      setConfirmedPaid(false);
    } else {
      setConfirmedPaid(false);
      const curr = Number(paidAmount) || 0;
      if (curr <= 0 || curr >= netAmount) {
        setPaidAmount(String(Math.round(netAmount / 2)));
      }
    }
  };

  const handleMemberSelect = (id: string) => {
    setMemberId(id);
    const m = members.find((mem) => mem.id === id);
    if (m) {
      setPlanId(m.planId);
      const pl = plans.find((p) => p.id === m.planId);
      if (pl) {
        const disc = Math.round((pl.price * pl.discountPercent) / 100);
        const net = Math.max(0, pl.price - disc);
        setAmount(String(pl.price));
        setDiscountAmount(String(disc));
        setPaidAmount(status === 'pending' ? '0' : String(net));
      }
    }
  };

  const handlePlanSelect = (id: string) => {
    setPlanId(id);
    const pl = plans.find((p) => p.id === id);
    if (pl) {
      const disc = Math.round((pl.price * pl.discountPercent) / 100);
      const net = Math.max(0, pl.price - disc);
      setAmount(String(pl.price));
      setDiscountAmount(String(disc));
      setPaidAmount(status === 'pending' ? '0' : String(net));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId) {
      showToast('Please select a member.', 'error');
      return;
    }
    if (status === 'paid' && !confirmedPaid) {
      showToast('Please check the confirmation box before marking payment Paid.', 'error');
      return;
    }
    const plan = plans.find((p) => p.id === planId);
    const member = members.find((m) => m.id === memberId);

    setSaving(true);
    try {
      await recordPayment({
        memberId,
        planId,
        planName: plan?.name || member?.planName || 'Membership Fee',
        amount: Number(amount),
        discountAmount: Number(discountAmount),
        paidAmount: status === 'pending' ? 0 : Number(paidAmount),
        paymentMethod,
        paymentDate,
        status,
        confirmedPaid,
        notes,
      });
      setModalOpen(false);
      setConfirmedPaid(false);
      setNotes('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const settlePaidNow = Math.max(0, Number(settleAmount) || 0);
  const settleNewTotalPaid = settlePayment
    ? Math.min(settlePayment.finalAmount, settlePayment.paidAmount + settlePaidNow)
    : 0;
  const settleNewPending = settlePayment
    ? Math.max(0, settlePayment.finalAmount - settleNewTotalPaid)
    : 0;
  const settleNextStatus: PaymentStatus =
    settleNewPending === 0 ? 'paid' : settleNewTotalPaid > 0 ? 'partial' : 'pending';

  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlePayment) return;
    if (settleNextStatus === 'paid' && !settleConfirm) {
      showToast('Please confirm receipt of payment before marking Paid.', 'error');
      return;
    }
    await updatePaymentStatus(
      settlePayment.id,
      settleNextStatus,
      settleNewTotalPaid,
      settleNextStatus === 'paid' ? settleConfirm : false
    );
    setSettlePayment(null);
    setSettleConfirm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Payments & Billing</h2>
          <p className="text-sm text-zinc-400">
            Track collections, pending balances, refunds, and generate PDF receipts.
          </p>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={() => {
              setStatus('pending');
              setConfirmedPaid(false);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Record Payment
          </button>
        )}
      </div>

      {/* Revenue Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Today's Revenue" value={formatCurrency(revenueSummary.daily, symbol)} accent />
        <KpiCard label="7-Day Revenue" value={formatCurrency(revenueSummary.weekly, symbol)} />
        <KpiCard label="Monthly Revenue" value={formatCurrency(revenueSummary.monthly, symbol)} />
        <KpiCard label="Pending Dues" value={formatCurrency(revenueSummary.pending, symbol)} />
      </div>

      {/* Filter Bar */}
      <div className="bg-[#121418] border border-[#242830] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0D0F12] border border-[#242830] rounded-lg">
          {(['all', 'paid', 'partial', 'pending', 'refunded'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                statusFilter === st ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice or member..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
          />
        </div>
      </div>

      {/* Ledger Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payment records"
          description="Record a membership payment or fee invoice to generate official PDF receipts."
          actionLabel={isOwner ? 'Record First Payment' : undefined}
          onAction={isOwner ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="bg-[#121418] border border-[#242830] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#242830] bg-[#0D0F12] text-xs font-medium text-zinc-400">
                  <th className="py-3 px-4">Invoice</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F232B] text-sm">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#161920]">
                    <td className="py-3 px-4 font-mono text-xs text-white">{p.invoiceNumber}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{p.memberName}</p>
                      <p className="text-xs font-mono text-zinc-500">{p.memberCode}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-300">{p.planName}</td>
                    <td className="py-3 px-4 text-xs uppercase text-zinc-400">{p.paymentMethod}</td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-300">{p.paymentDate}</td>
                    <td className="py-3 px-4 text-right font-mono text-white tabular-nums">
                      {formatCurrency(p.paidAmount, symbol)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-amber-300 tabular-nums">
                      {formatCurrency(p.pendingAmount, symbol)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={p.status} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadPaymentReceiptPdf(p, settings)}
                          title="Download PDF Receipt"
                          className="p-1.5 rounded-lg bg-[#181B20] border border-[#242830] text-zinc-300 hover:text-[#4ADE80]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {isOwner && (p.status === 'pending' || p.status === 'partial') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSettlePayment(p);
                              setSettleAmount(String(p.pendingAmount));
                              setSettleConfirm(false);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                          >
                            Confirm Paid
                          </button>
                        )}
                        {isOwner && p.status === 'paid' && (
                          <button
                            type="button"
                            onClick={() => updatePaymentStatus(p.id, 'refunded', p.paidAmount, true)}
                            title="Record Refund"
                            className="p-1.5 rounded-lg bg-[#181B20] border border-[#242830] text-zinc-400 hover:text-red-400"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">Record Payment</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Member *</label>
                <select
                  required
                  value={memberId}
                  onChange={(e) => handleMemberSelect(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                >
                  <option value="">Select member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.memberCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Plan</label>
                  <select
                    value={planId}
                    onChange={(e) => handlePlanSelect(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="">Custom / Fee</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="card">Credit / Debit Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Amount ({symbol})</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      syncAfterTotalsChange(e.target.value, discountAmount);
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Discount ({symbol})</label>
                  <input
                    type="number"
                    min={0}
                    value={discountAmount}
                    onChange={(e) => {
                      setDiscountAmount(e.target.value);
                      syncAfterTotalsChange(amount, e.target.value);
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Paid Now ({symbol})</label>
                  <input
                    type="number"
                    min={0}
                    max={netAmount}
                    value={status === 'pending' ? '0' : paidAmount}
                    onChange={(e) => handlePaidNowChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0D0F12] border border-[#1F232B] text-xs">
                <span className="text-zinc-400">
                  Net Payable: <strong className="font-mono text-white">{formatCurrency(netAmount, symbol)}</strong>
                </span>
                <span className="text-zinc-400">
                  Pending Due: <strong className="font-mono text-amber-300">{formatCurrency(pendingPreview, symbol)}</strong>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Payment Date</label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Status (Auto-Synced)</label>
                  <select
                    value={status}
                    onChange={(e) => handleStatusChange(e.target.value as PaymentStatus)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="partial">Partial</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
              </div>

              {status === 'paid' && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0D0F12] border border-[#22C55E]/30 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmedPaid}
                    onChange={(e) => setConfirmedPaid(e.target.checked)}
                    className="mt-0.5 accent-[#22C55E]"
                  />
                  <span>
                    I confirm that full payment of{' '}
                    <strong className="font-mono text-[#4ADE80]">
                      {formatCurrency(Number(paidAmount), symbol)}
                    </strong>{' '}
                    has been verified and received via {paymentMethod.toUpperCase()}.
                  </span>
                </label>
              )}

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Reference ID / remarks"
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                >
                  {saving ? 'Saving...' : 'Save Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settle Pending Payment Confirmation Modal */}
      {settlePayment && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              Confirm Payment Receipt ({settlePayment.invoiceNumber})
            </h3>
            <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-[#0D0F12] border border-[#1F232B] text-xs">
              <div>
                <p className="text-zinc-500">Invoice Net</p>
                <p className="font-mono text-white font-medium mt-0.5">
                  {formatCurrency(settlePayment.finalAmount, symbol)}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Already Paid</p>
                <p className="font-mono text-[#4ADE80] font-medium mt-0.5">
                  {formatCurrency(settlePayment.paidAmount, symbol)}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Remaining Due</p>
                <p className="font-mono text-amber-300 font-medium mt-0.5">
                  {formatCurrency(settleNewPending, symbol)}
                </p>
              </div>
            </div>
            <form onSubmit={handleSettleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  Payment Received Now ({symbol})
                </label>
                <input
                  type="number"
                  min={0}
                  max={settlePayment.pendingAmount}
                  required
                  value={settleAmount}
                  onChange={(e) => {
                    setSettleAmount(e.target.value);
                    setSettleConfirm(false);
                  }}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                />
              </div>
              {settleNextStatus === 'paid' && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0D0F12] border border-[#22C55E]/30 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settleConfirm}
                    onChange={(e) => setSettleConfirm(e.target.checked)}
                    className="mt-0.5 accent-[#22C55E]"
                  />
                  <span>
                    Confirm that {settlePayment.memberName}'s payment has cleared to mark Paid and activate membership.
                  </span>
                </label>
              )}
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSettlePayment(null)}
                  className="px-4 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg"
                >
                  {settleNextStatus === 'paid' ? 'Mark as Paid' : 'Save Partial Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
