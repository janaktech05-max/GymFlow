import React, { useMemo, useState } from 'react';
import { BellRing, CalendarCheck, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { EmptyState, StatusIndicator } from '../components/UiPrimitives';
import { daysUntilDate, formatCurrency, todayIsoDate } from '../lib/utils';
import type { MembershipPlan, PlanCategory } from '../types/gym';

export function MembershipPlansPage({ onSelectMember }: { onSelectMember: (id: string) => void }) {
  const {
    settings,
    plans,
    members,
    savePlan,
    deletePlan,
    seedStarterPlans,
    renewOrChangeMemberPlan,
    generateExpiryReminders,
  } = useGymData();

  const [tab, setTab] = useState<'plans' | 'expiring' | 'expired'>('plans');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<PlanCategory>('monthly');
  const [durationDays, setDurationDays] = useState('30');
  const [price, setPrice] = useState('2499');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const symbol = settings.currencySymbol || '₹';

  const expiringMembers = useMemo(
    () =>
      members.filter((m) => {
        if (m.status !== 'active') return false;
        const d = daysUntilDate(m.expiryDate);
        return d >= 0 && d <= 7;
      }),
    [members]
  );

  const expiredMembers = useMemo(
    () =>
      members.filter((m) => m.status === 'expired' || daysUntilDate(m.expiryDate) < 0),
    [members]
  );

  const openCreate = () => {
    setEditingPlan(null);
    setName('');
    setCategory('monthly');
    setDurationDays('30');
    setPrice('2499');
    setDiscountPercent('0');
    setDescription('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (p: MembershipPlan) => {
    setEditingPlan(p);
    setName(p.name);
    setCategory(p.category);
    setDurationDays(String(p.durationDays));
    setPrice(String(p.price));
    setDiscountPercent(String(p.discountPercent));
    setDescription(p.description || '');
    setIsActive(p.isActive);
    setModalOpen(true);
  };

  const handleCategoryChange = (cat: PlanCategory) => {
    setCategory(cat);
    if (cat === 'monthly') setDurationDays('30');
    if (cat === 'quarterly') setDurationDays('90');
    if (cat === 'half_yearly') setDurationDays('180');
    if (cat === 'yearly') setDurationDays('365');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await savePlan(
        {
          name,
          category,
          durationDays: Number(durationDays),
          price: Number(price),
          discountPercent: Number(discountPercent),
          description,
          isActive,
        },
        editingPlan?.id
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Membership Plans & Renewals</h2>
          <p className="text-sm text-zinc-400">
            Configure plan tiers, pricing, discounts, and track 7d / 3d / 1d expirations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={generateExpiryReminders}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50"
          >
            <BellRing className="w-4 h-4 text-[#4ADE80]" />
            Run Expiry Reminders
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
          >
            <Plus className="w-4 h-4" />
            Create Plan
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#121418] border border-[#242830] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('plans')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'plans' ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Plans ({plans.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('expiring')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'expiring' ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Expiring Soon ({expiringMembers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('expired')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'expired' ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Expired ({expiredMembers.length})
        </button>
      </div>

      {tab === 'plans' && (
        <>
          {plans.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No membership plans yet"
              description="Create custom plans or initialize standard Monthly, Quarterly, Half-Yearly, and Yearly tiers."
              actionLabel="Initialize Starter Plans"
              onAction={seedStarterPlans}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {plans.map((p) => {
                const netPrice = p.price - (p.price * p.discountPercent) / 100;
                const subscriberCount = members.filter((m) => m.planId === p.id && m.status === 'active').length;
                return (
                  <div
                    key={p.id}
                    className="bg-[#121418] border border-[#242830] rounded-xl p-5 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-zinc-400 capitalize">
                            {p.category.replace('_', ' ')} · {p.durationDays} days
                          </p>
                          <h3 className="text-base font-display font-bold text-white mt-0.5">
                            {p.name}
                          </h3>
                        </div>
                        <StatusIndicator status={p.isActive ? 'active' : 'inactive'} />
                      </div>

                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-display font-bold font-mono text-[#4ADE80] tabular-nums">
                          {formatCurrency(netPrice, symbol)}
                        </span>
                        {p.discountPercent > 0 && (
                          <span className="text-xs font-mono text-zinc-500 line-through tabular-nums">
                            {formatCurrency(p.price, symbol)}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-zinc-400 leading-relaxed">
                        {p.description || 'Standard club floor and locker room access.'}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#1F232B] flex items-center justify-between text-xs text-zinc-400">
                      <span className="font-mono tabular-nums">{subscriberCount} active</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-lg hover:bg-[#181B20] text-zinc-300 hover:text-white"
                          title="Edit Plan"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePlan(p.id)}
                          className="p-1.5 rounded-lg hover:bg-[#181B20] text-zinc-400 hover:text-red-400"
                          title="Delete Plan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {(tab === 'expiring' || tab === 'expired') && (
        <div className="bg-[#121418] border border-[#242830] rounded-xl overflow-hidden">
          {(tab === 'expiring' ? expiringMembers : expiredMembers).length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              {tab === 'expiring'
                ? 'No active memberships expiring in the next 7 days.'
                : 'No expired memberships found.'}
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#242830] bg-[#0D0F12] text-xs font-medium text-zinc-400">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Quick Renew</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F232B] text-sm">
                {(tab === 'expiring' ? expiringMembers : expiredMembers).map((m) => (
                  <tr key={m.id} className="hover:bg-[#161920]">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectMember(m.id)}
                        className="text-left hover:text-[#4ADE80]"
                      >
                        <p className="font-medium text-white">{m.fullName}</p>
                        <p className="text-xs font-mono text-zinc-400">{m.memberCode}</p>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-zinc-200">{m.planName}</td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-300 tabular-nums">
                      {m.expiryDate} ({daysUntilDate(m.expiryDate)}d)
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={m.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          renewOrChangeMemberPlan(m.id, m.planId, todayIsoDate(), 'renew')
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
                      >
                        Renew Now
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Create/Edit Plan Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">
                {editingPlan ? 'Edit Membership Plan' : 'Create Membership Plan'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Plan Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Quarterly Performance"
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as PlanCategory)}
                    className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="half_yearly">Half-Yearly</option>
                    <option value="yearly">Yearly</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Duration (Days) *</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    required
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Price ({symbol}) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Discount (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#22C55E]"
                />
                Plan is active and available for new registrations
              </label>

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
                  {saving ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
