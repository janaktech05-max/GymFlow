import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Pencil, Search, Trash2, UserCheck, UserPlus, UserX, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { Avatar, EmptyState, StatusIndicator } from '../components/UiPrimitives';
import { daysUntilDate } from '../lib/utils';

const PAGE_SIZE = 10;

export function MembersPage({
  onAddMember,
  onEditMember,
  onViewProfile,
}: {
  onAddMember: () => void;
  onEditMember: (memberId: string) => void;
  onViewProfile: (memberId: string) => void;
}) {
  const { activeViewRole } = useAuth();
  const { members, plans, updateMemberStatus, deleteMember } = useGymData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'expired'>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isOwner = activeViewRole === 'owner';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (planFilter !== 'all' && m.planId !== planFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter, planFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Member Management</h2>
          <p className="text-sm text-zinc-400">
            {filtered.length} member{filtered.length === 1 ? '' : 's'} shown
          </p>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={onAddMember}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Add Member
          </button>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-[#121418] border border-[#242830] rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, phone, email, or Member ID..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#22C55E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#0D0F12] border border-[#242830] rounded-lg">
            {(['all', 'active', 'inactive', 'expired'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[#22C55E] text-[#050708]'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-zinc-200 focus:outline-none focus:border-[#22C55E]"
          >
            <option value="all">All Plans</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Data Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={members.length === 0 ? 'No registered members' : 'No matching members'}
          description={
            members.length === 0
              ? 'Add your first gym member to generate their ID card, QR pass, and billing record.'
              : 'Adjust your search query or status filters.'
          }
          actionLabel={isOwner && members.length === 0 ? 'Add First Member' : undefined}
          onAction={isOwner && members.length === 0 ? onAddMember : undefined}
        />
      ) : (
        <div className="bg-[#121418] border border-[#242830] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#242830] bg-[#0D0F12] text-xs font-medium text-zinc-400">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Member ID</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Expiry</th>
                  <th className="py-3 px-4">Trainer</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F232B] text-sm">
                {paginated.map((m) => {
                  const daysLeft = daysUntilDate(m.expiryDate);
                  return (
                    <tr key={m.id} className="hover:bg-[#161920] transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onViewProfile(m.id)}
                          className="flex items-center gap-3 text-left group"
                        >
                          <Avatar src={m.photoUrl} name={m.fullName} size="sm" />
                          <div>
                            <p className="font-medium text-white group-hover:text-[#4ADE80] transition-colors">
                              {m.fullName}
                            </p>
                            <p className="text-xs text-zinc-500">{m.email}</p>
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-zinc-300 tabular-nums">
                        {m.memberCode}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-zinc-300 tabular-nums">
                        {m.phone}
                      </td>
                      <td className="py-3 px-4 text-zinc-200">{m.planName}</td>
                      <td className="py-3 px-4">
                        <p className="font-mono text-xs text-zinc-200 tabular-nums">{m.expiryDate}</p>
                        <p className="text-[11px] text-zinc-500">
                          {daysLeft >= 0 ? `${daysLeft}d left` : `${Math.abs(daysLeft)}d ago`}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-300">
                        {m.assignedTrainerName || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator status={m.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewProfile(m.id)}
                            title="View Profile"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1E222B]"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={() => onEditMember(m.id)}
                                title="Edit Member"
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1E222B]"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateMemberStatus(
                                    m.id,
                                    m.status === 'active' ? 'inactive' : 'active'
                                  )
                                }
                                title={m.status === 'active' ? 'Deactivate' : 'Activate'}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-[#4ADE80] hover:bg-[#1E222B]"
                              >
                                {m.status === 'active' ? (
                                  <UserX className="w-4 h-4" />
                                ) : (
                                  <UserCheck className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(m.id)}
                                title="Delete Member"
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-[#1E222B]"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#242830] flex items-center justify-between text-xs text-zinc-400">
              <span className="font-mono tabular-nums">
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg bg-[#0D0F12] border border-[#242830] disabled:opacity-40 hover:border-zinc-500"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg bg-[#0D0F12] border border-[#242830] disabled:opacity-40 hover:border-zinc-500"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">Delete Member?</h3>
            <p className="text-sm text-zinc-400">
              This permanently removes the member record from Firestore. You can deactivate them instead to preserve history.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-2 text-xs font-medium bg-[#181B20] border border-[#242830] text-zinc-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMember(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-red-500 text-white rounded-lg hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
