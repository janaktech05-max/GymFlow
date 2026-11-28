import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BellRing, QrCode, UserPlus, CreditCard } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { Avatar, EmptyState, KpiCard, StatusIndicator } from '../components/UiPrimitives';
import { QuickActionsMenu } from '../components/QuickActionsMenu';
import { daysUntilDate, formatCurrency, todayIsoDate } from '../lib/utils';
import type { PageRoute } from '../types/gym';

export function OwnerDashboardPage({
  onNavigate,
  onSelectMember,
}: {
  onNavigate: (route: PageRoute) => void;
  onSelectMember: (memberId: string) => void;
}) {
  const {
    loadingData,
    settings,
    members,
    trainers,
    attendance,
    payments,
    generateExpiryReminders,
  } = useGymData();

  const today = todayIsoDate();
  const currentMonth = today.slice(0, 7);
  const symbol = settings.currencySymbol || '₹';

  const stats = useMemo(() => {
    const totalMembers = members.length;
    const activeMembers = members.filter((m) => m.status === 'active').length;
    const inactiveMembers = members.filter((m) => m.status !== 'active').length;
    const expiringSoon = members.filter((m) => {
      if (m.status !== 'active') return false;
      const d = daysUntilDate(m.expiryDate);
      return d >= 0 && d <= 7;
    });
    const todayAttendance = attendance.filter((a) => a.dateKey === today).length;
    const totalTrainers = trainers.length;
    const todayRevenue = payments
      .filter((p) => p.paymentDate === today && p.status !== 'refunded')
      .reduce((acc, p) => acc + (p.paidAmount || 0), 0);
    const monthlyRevenue = payments
      .filter((p) => p.paymentDate.startsWith(currentMonth) && p.status !== 'refunded')
      .reduce((acc, p) => acc + (p.paidAmount || 0), 0);
    const pendingPayments = payments
      .filter((p) => p.status === 'pending' || p.status === 'partial')
      .reduce((acc, p) => acc + (p.pendingAmount || 0), 0);

    return {
      totalMembers,
      activeMembers,
      inactiveMembers,
      expiringSoon,
      todayAttendance,
      totalTrainers,
      todayRevenue,
      monthlyRevenue,
      pendingPayments,
    };
  }, [members, attendance, trainers, payments, today, currentMonth]);

  // Last 6 months revenue & member growth series derived strictly from Firestore records
  const monthlySeries = useMemo(() => {
    const months: { key: string; label: string; revenue: number; newMembers: number }[] = [];
    const base = new Date(`${today}T00:00:00`);
    for (let i = 5; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      const revenue = payments
        .filter((p) => p.paymentDate.startsWith(key) && p.status !== 'refunded')
        .reduce((acc, p) => acc + (p.paidAmount || 0), 0);
      const newMembers = members.filter((m) => m.joiningDate.startsWith(key)).length;
      months.push({ key, label, revenue, newMembers });
    }
    return months;
  }, [payments, members, today]);

  // Last 7 days attendance series derived strictly from Firestore records
  const dailyAttendanceSeries = useMemo(() => {
    const days: { date: string; label: string; checkIns: number }[] = [];
    const base = new Date(`${today}T00:00:00`);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const checkIns = attendance.filter((a) => a.dateKey === iso).length;
      days.push({ date: iso, label, checkIns });
    }
    return days;
  }, [attendance, today]);

  if (loadingData) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-[#121418] border border-[#242830] rounded-xl" />
          ))}
        </div>
        <div className="h-80 bg-[#121418] border border-[#242830] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Quick Operations Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white tracking-tight">
            Club Performance Overview
          </h2>
          <p className="text-sm text-zinc-400">
            Live operational metrics synchronized from Firestore records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('qr-scanner')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50 whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4 text-[#4ADE80]" />
            QR Check-In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('payments')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50 whitespace-nowrap shrink-0"
          >
            <CreditCard className="w-4 h-4 text-[#4ADE80]" />
            Record Payment
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add-member')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            New Member
          </button>
        </div>
      </div>

      {/* 9 Core Live KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard
          label="Total Registered Members"
          value={stats.totalMembers}
          subtext={`${stats.activeMembers} active · ${stats.inactiveMembers} inactive/expired`}
          onClick={() => onNavigate('members')}
        />
        <KpiCard
          label="Active Members"
          value={stats.activeMembers}
          subtext="Valid floor & QR access"
          accent
          onClick={() => onNavigate('members')}
        />
        <KpiCard
          label="Inactive / Expired Members"
          value={stats.inactiveMembers}
          subtext="Requires renewal or reactivation"
          onClick={() => onNavigate('plans')}
        />
        <KpiCard
          label="Expiring Soon (≤ 7 Days)"
          value={stats.expiringSoon.length}
          subtext="Eligible for renewal reminders"
          onClick={() => onNavigate('plans')}
        />
        <KpiCard
          label="Today's Attendance"
          value={stats.todayAttendance}
          subtext={`Date ${today}`}
          accent
          onClick={() => onNavigate('attendance')}
        />
        <KpiCard
          label="Total Trainers"
          value={stats.totalTrainers}
          subtext="Active coaching roster"
          onClick={() => onNavigate('trainers')}
        />
        <KpiCard
          label="Today's Revenue"
          value={formatCurrency(stats.todayRevenue, symbol)}
          subtext="Confirmed collections today"
          accent
          onClick={() => onNavigate('payments')}
        />
        <KpiCard
          label="Monthly Revenue"
          value={formatCurrency(stats.monthlyRevenue, symbol)}
          subtext={`Billing cycle ${currentMonth}`}
          onClick={() => onNavigate('reports')}
        />
        <KpiCard
          label="Pending Payments"
          value={formatCurrency(stats.pendingPayments, symbol)}
          subtext="Unpaid & partial balances"
          onClick={() => onNavigate('payments')}
        />
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Revenue Analytics */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-display font-semibold text-white">Revenue Analytics</h3>
            <p className="text-xs text-zinc-400">6-month collected revenue ({settings.currency})</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1F232B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D0F12',
                    border: '1px solid #242830',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F3F4F6',
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#22C55E" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Membership Growth */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-display font-semibold text-white">Membership Growth</h3>
            <p className="text-xs text-zinc-400">New registrations per month</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries}>
                <CartesianGrid stroke="#1F232B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D0F12',
                    border: '1px solid #242830',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F3F4F6',
                  }}
                />
                <Bar dataKey="newMembers" fill="#4ADE80" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Attendance Graph */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-display font-semibold text-white">Daily Attendance</h3>
            <p className="text-xs text-zinc-400">Check-ins over the past 7 days</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyAttendanceSeries}>
                <CartesianGrid stroke="#1F232B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D0F12',
                    border: '1px solid #242830',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F3F4F6',
                  }}
                />
                <Bar dataKey="checkIns" fill="#22C55E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Member Registrations */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-white">Recent Registrations</h3>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="text-xs text-[#4ADE80] hover:underline"
            >
              View All
            </button>
          </div>
          {members.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              title="No members yet"
              description="Register your first member to track active memberships."
              actionLabel="Add Member"
              onAction={() => onNavigate('add-member')}
            />
          ) : (
            <div className="divide-y divide-[#1F232B]">
              {members.slice(0, 5).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMember(m.id)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#161920] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={m.photoUrl} name={m.fullName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{m.fullName}</p>
                      <p className="text-xs text-zinc-400 truncate">
                        {m.memberCode} · {m.planName}
                      </p>
                    </div>
                  </div>
                  <StatusIndicator status={m.status} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Payments */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-white">Recent Payments</h3>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs text-[#4ADE80] hover:underline"
            >
              Ledger
            </button>
          </div>
          {payments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No payments recorded"
              description="Record a membership payment to generate receipts."
              actionLabel="Record Payment"
              onAction={() => onNavigate('payments')}
            />
          ) : (
            <div className="divide-y divide-[#1F232B]">
              {payments.slice(0, 5).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{p.memberName}</p>
                    <p className="text-xs text-zinc-400 font-mono truncate">
                      {p.invoiceNumber} · {p.paymentMethod.toUpperCase()}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono font-semibold text-white tabular-nums">
                      {formatCurrency(p.paidAmount, symbol)}
                    </p>
                    <StatusIndicator status={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Expiring Membership Notifications */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-display font-semibold text-white">Expiring Memberships</h3>
            <button
              type="button"
              onClick={generateExpiryReminders}
              className="inline-flex items-center gap-1.5 text-xs text-[#4ADE80] hover:underline whitespace-nowrap shrink-0"
            >
              <BellRing className="w-3.5 h-3.5" />
              Send Reminders
            </button>
          </div>
          {stats.expiringSoon.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              No active memberships expiring in the next 7 days.
            </div>
          ) : (
            <div className="divide-y divide-[#1F232B]">
              {stats.expiringSoon.slice(0, 5).map((m) => {
                const daysLeft = daysUntilDate(m.expiryDate);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMember(m.id)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#161920] -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{m.fullName}</p>
                      <p className="text-xs text-zinc-400 truncate">
                        {m.planName} · Expires {m.expiryDate}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-300 shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {daysLeft}d
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <QuickActionsMenu onNavigate={onNavigate} />
    </div>
  );
}
