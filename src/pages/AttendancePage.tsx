import React, { useMemo, useState } from 'react';
import { CalendarCheck, LogOut, QrCode, Search, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { EmptyState, KpiCard, StatusIndicator } from '../components/UiPrimitives';
import { todayIsoDate } from '../lib/utils';

export function AttendancePage({ onOpenQrScanner }: { onOpenQrScanner: () => void }) {
  const { activeViewRole } = useAuth();
  const { members, attendance, checkInMember, checkOutMember } = useGymData();
  const { showToast } = useToast();

  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [dateFilter, setDateFilter] = useState(todayIsoDate());
  const [monthFilter, setMonthFilter] = useState(todayIsoDate().slice(0, 7));
  const [viewMode, setViewMode] = useState<'daily' | 'monthly' | 'member'>('daily');
  const [memberFilterId, setMemberFilterId] = useState('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const canRecord = activeViewRole === 'owner' || activeViewRole === 'trainer';
  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active'),
    [members]
  );

  const today = todayIsoDate();
  const todayLogs = useMemo(() => attendance.filter((a) => a.dateKey === today), [attendance, today]);
  const currentlyInside = useMemo(
    () => todayLogs.filter((a) => a.status === 'checked_in'),
    [todayLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendance.filter((a) => {
      if (viewMode === 'daily' && a.dateKey !== dateFilter) return false;
      if (viewMode === 'monthly' && !a.dateKey.startsWith(monthFilter)) return false;
      if (viewMode === 'member' && memberFilterId !== 'all' && a.memberId !== memberFilterId) return false;
      if (!q) return true;
      return (
        a.memberName.toLowerCase().includes(q) ||
        a.memberCode.toLowerCase().includes(q)
      );
    });
  }, [attendance, viewMode, dateFilter, monthFilter, memberFilterId, search]);

  const handleManualCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = members.find((m) => m.id === selectedMemberId);
    if (!member) {
      showToast('Select an active member to check in.', 'error');
      return;
    }
    setBusy(true);
    try {
      await checkInMember(member, 'manual');
      setSelectedMemberId('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check-in failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Attendance Management</h2>
          <p className="text-sm text-zinc-400">
            Active-member floor check-in, check-out, and duplicate entry protection.
          </p>
        </div>
        {canRecord && (
          <button
            type="button"
            onClick={onOpenQrScanner}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4" />
            Open QR Scanner
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard label="Today's Check-Ins" value={todayLogs.length} subtext={today} accent />
        <KpiCard
          label="Currently Checked In"
          value={currentlyInside.length}
          subtext="On gym floor now"
        />
        <KpiCard
          label="Monthly Visits"
          value={attendance.filter((a) => a.dateKey.startsWith(today.slice(0, 7))).length}
          subtext={`Month ${today.slice(0, 7)}`}
        />
      </div>

      {/* Manual Entry Bar (Owner / Trainer) */}
      {canRecord && (
        <form
          onSubmit={handleManualCheckIn}
          className="bg-[#121418] border border-[#242830] rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Manual Check-In (Active Members Only)
            </label>
            <select
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            >
              <option value="">Select active member...</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode}) — {m.planName}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={busy || !selectedMemberId}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <UserCheck className="w-4 h-4" />
            {busy ? 'Checking In...' : 'Check In'}
          </button>
        </form>
      )}

      {/* Report Mode & Filter Bar */}
      <div className="bg-[#121418] border border-[#242830] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0D0F12] border border-[#242830] rounded-lg">
          {(
            [
              { id: 'daily', label: 'Daily Report' },
              { id: 'monthly', label: 'Monthly Report' },
              { id: 'member', label: 'Member-Wise' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === m.id ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {viewMode === 'daily' && (
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
            />
          )}
          {viewMode === 'monthly' && (
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
            />
          )}
          {viewMode === 'member' && (
            <select
              value={memberFilterId}
              onChange={(e) => setMemberFilterId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
            >
              <option value="all">All Members</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode})
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter name / ID..."
              className="pl-8 pr-3 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
            />
          </div>
        </div>
      </div>

      {/* Attendance Table */}
      {filteredLogs.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No attendance records"
          description="Check-in records for the selected period will appear here."
        />
      ) : (
        <div className="bg-[#121418] border border-[#242830] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#242830] bg-[#0D0F12] text-xs font-medium text-zinc-400">
                  <th className="py-3 px-4">Member Name</th>
                  <th className="py-3 px-4">Member ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Check-In Time</th>
                  <th className="py-3 px-4">Check-Out Time</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F232B] text-sm">
                {filteredLogs.map((a) => (
                  <tr key={a.id} className="hover:bg-[#161920]">
                    <td className="py-3 px-4 font-medium text-white">{a.memberName}</td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-300">{a.memberCode}</td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-300">{a.dateKey}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#4ADE80]">{a.checkInTime}</td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-300">
                      {a.checkOutTime || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs uppercase text-zinc-400">{a.method}</td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={a.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {a.status === 'checked_in' ? (
                        <button
                          type="button"
                          onClick={() => checkOutMember(a.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-[#22C55E]"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Check Out
                        </button>
                      ) : (
                        <span className="text-xs text-zinc-600">Completed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
