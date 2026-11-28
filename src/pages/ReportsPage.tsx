import React, { useMemo, useState } from 'react';
import { BarChart3, FileSpreadsheet, FileText } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { EmptyState, KpiCard } from '../components/UiPrimitives';
import { exportDataToExcel, exportTableToPdf } from '../lib/exports';
import { daysUntilDate, formatCurrency } from '../lib/utils';

type ReportTab =
  | 'revenue'
  | 'memberships'
  | 'attendance'
  | 'growth'
  | 'trainers'
  | 'payments'
  | 'expired'
  | 'pending';

const REPORT_TABS: { id: ReportTab; label: string }[] = [
  { id: 'revenue', label: 'Total Revenue' },
  { id: 'memberships', label: 'Memberships' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'growth', label: 'Member Growth' },
  { id: 'trainers', label: 'Trainer Performance' },
  { id: 'payments', label: 'Payment History' },
  { id: 'expired', label: 'Expired Memberships' },
  { id: 'pending', label: 'Pending Payments' },
];

export function ReportsPage() {
  const { settings, members, plans, trainers, attendance, payments, trainerSessions } = useGymData();
  const [activeTab, setActiveTab] = useState<ReportTab>('revenue');
  const symbol = settings.currencySymbol || '₹';

  const reportPayload = useMemo((): {
    title: string;
    headers: string[];
    rows: (string | number)[][];
    excelRows: Record<string, string | number>[];
  } => {
    if (activeTab === 'revenue') {
      const byMonth: Record<string, { count: number; billed: number; collected: number; pending: number }> = {};
      payments
        .filter((p) => p.status !== 'refunded')
        .forEach((p) => {
          const ym = p.paymentDate.slice(0, 7);
          if (!byMonth[ym]) byMonth[ym] = { count: 0, billed: 0, collected: 0, pending: 0 };
          byMonth[ym].count += 1;
          byMonth[ym].billed += p.finalAmount;
          byMonth[ym].collected += p.paidAmount;
          byMonth[ym].pending += p.pendingAmount;
        });
      const keys = Object.keys(byMonth).sort().reverse();
      return {
        title: 'Total Revenue Report',
        headers: ['Month', 'Invoices', 'Net Billed', 'Collected', 'Pending'],
        rows: keys.map((k) => [
          k,
          byMonth[k].count,
          formatCurrency(byMonth[k].billed, symbol),
          formatCurrency(byMonth[k].collected, symbol),
          formatCurrency(byMonth[k].pending, symbol),
        ]),
        excelRows: keys.map((k) => ({
          Month: k,
          Invoices: byMonth[k].count,
          NetBilled: byMonth[k].billed,
          Collected: byMonth[k].collected,
          Pending: byMonth[k].pending,
        })),
      };
    }

    if (activeTab === 'memberships') {
      return {
        title: 'Membership Plan Distribution',
        headers: ['Plan Name', 'Category', 'Duration (Days)', 'Net Price', 'Active Members', 'Status'],
        rows: plans.map((p) => {
          const net = p.price - (p.price * p.discountPercent) / 100;
          const count = members.filter((m) => m.planId === p.id && m.status === 'active').length;
          return [p.name, p.category, p.durationDays, formatCurrency(net, symbol), count, p.isActive ? 'Active' : 'Inactive'];
        }),
        excelRows: plans.map((p) => ({
          Plan: p.name,
          Category: p.category,
          DurationDays: p.durationDays,
          NetPrice: p.price - (p.price * p.discountPercent) / 100,
          ActiveMembers: members.filter((m) => m.planId === p.id && m.status === 'active').length,
          Active: p.isActive ? 'Yes' : 'No',
        })),
      };
    }

    if (activeTab === 'attendance') {
      return {
        title: 'Attendance Report',
        headers: ['Date', 'Member ID', 'Member Name', 'Check-In', 'Check-Out', 'Method', 'Status'],
        rows: attendance.map((a) => [
          a.dateKey,
          a.memberCode,
          a.memberName,
          a.checkInTime,
          a.checkOutTime || '—',
          a.method.toUpperCase(),
          a.status,
        ]),
        excelRows: attendance.map((a) => ({
          Date: a.dateKey,
          MemberCode: a.memberCode,
          MemberName: a.memberName,
          CheckIn: a.checkInTime,
          CheckOut: a.checkOutTime || '',
          Method: a.method,
          Status: a.status,
        })),
      };
    }

    if (activeTab === 'growth') {
      const byMonth: Record<string, number> = {};
      members.forEach((m) => {
        const ym = m.joiningDate.slice(0, 7);
        byMonth[ym] = (byMonth[ym] || 0) + 1;
      });
      const keys = Object.keys(byMonth).sort().reverse();
      return {
        title: 'Member Growth Report',
        headers: ['Joining Month', 'New Registrations', 'Cumulative Members'],
        rows: keys.map((k) => [
          k,
          byMonth[k],
          members.filter((m) => m.joiningDate.slice(0, 7) <= k).length,
        ]),
        excelRows: keys.map((k) => ({
          Month: k,
          NewRegistrations: byMonth[k],
          CumulativeMembers: members.filter((m) => m.joiningDate.slice(0, 7) <= k).length,
        })),
      };
    }

    if (activeTab === 'trainers') {
      return {
        title: 'Trainer Performance Report',
        headers: ['Trainer ID', 'Name', 'Specialization', 'Assigned Members', 'PT Sessions Completed', 'Salary'],
        rows: trainers.map((t) => [
          t.trainerCode,
          t.fullName,
          t.specialization,
          members.filter((m) => m.assignedTrainerId === t.id).length,
          trainerSessions.filter(
            (s) => s.trainerId === t.id && s.sessionType === 'personal_training' && s.status === 'completed'
          ).length,
          formatCurrency(t.salary, symbol),
        ]),
        excelRows: trainers.map((t) => ({
          TrainerCode: t.trainerCode,
          Name: t.fullName,
          Specialization: t.specialization,
          AssignedMembers: members.filter((m) => m.assignedTrainerId === t.id).length,
          CompletedPT: trainerSessions.filter(
            (s) => s.trainerId === t.id && s.sessionType === 'personal_training' && s.status === 'completed'
          ).length,
          Salary: t.salary,
        })),
      };
    }

    if (activeTab === 'payments') {
      return {
        title: 'Complete Payment History',
        headers: ['Invoice #', 'Date', 'Member', 'Plan', 'Method', 'Paid', 'Pending', 'Status'],
        rows: payments.map((p) => [
          p.invoiceNumber,
          p.paymentDate,
          p.memberName,
          p.planName,
          p.paymentMethod.toUpperCase(),
          formatCurrency(p.paidAmount, symbol),
          formatCurrency(p.pendingAmount, symbol),
          p.status.toUpperCase(),
        ]),
        excelRows: payments.map((p) => ({
          Invoice: p.invoiceNumber,
          Date: p.paymentDate,
          Member: p.memberName,
          MemberCode: p.memberCode,
          Plan: p.planName,
          Method: p.paymentMethod,
          Paid: p.paidAmount,
          Pending: p.pendingAmount,
          Status: p.status,
        })),
      };
    }

    if (activeTab === 'expired') {
      const expired = members.filter((m) => m.status === 'expired' || daysUntilDate(m.expiryDate) < 0);
      return {
        title: 'Expired Memberships Report',
        headers: ['Member ID', 'Name', 'Phone', 'Plan', 'Expiry Date', 'Status'],
        rows: expired.map((m) => [m.memberCode, m.fullName, m.phone, m.planName, m.expiryDate, m.status]),
        excelRows: expired.map((m) => ({
          MemberCode: m.memberCode,
          Name: m.fullName,
          Phone: m.phone,
          Email: m.email,
          Plan: m.planName,
          ExpiryDate: m.expiryDate,
          Status: m.status,
        })),
      };
    }

    const pending = payments.filter((p) => p.status === 'pending' || p.status === 'partial');
    return {
      title: 'Pending Payments Report',
      headers: ['Invoice #', 'Member', 'Member ID', 'Date', 'Final Amount', 'Paid', 'Pending Due'],
      rows: pending.map((p) => [
        p.invoiceNumber,
        p.memberName,
        p.memberCode,
        p.paymentDate,
        formatCurrency(p.finalAmount, symbol),
        formatCurrency(p.paidAmount, symbol),
        formatCurrency(p.pendingAmount, symbol),
      ]),
      excelRows: pending.map((p) => ({
        Invoice: p.invoiceNumber,
        Member: p.memberName,
        MemberCode: p.memberCode,
        Date: p.paymentDate,
        FinalAmount: p.finalAmount,
        Paid: p.paidAmount,
        PendingDue: p.pendingAmount,
      })),
    };
  }, [activeTab, payments, plans, members, attendance, trainers, trainerSessions, symbol]);

  const totalCollected = payments
    .filter((p) => p.status !== 'refunded')
    .reduce((acc, p) => acc + p.paidAmount, 0);
  const totalPending = payments
    .filter((p) => p.status === 'pending' || p.status === 'partial')
    .reduce((acc, p) => acc + p.pendingAmount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Reports & Analytics</h2>
          <p className="text-sm text-zinc-400">
            Export operational, financial, attendance, and trainer performance reports to PDF or Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={reportPayload.rows.length === 0}
            onClick={() =>
              exportTableToPdf(
                reportPayload.title,
                `${reportPayload.rows.length} records`,
                reportPayload.headers,
                reportPayload.rows,
                `irongrid_${activeTab}_report`,
                settings.gymName
              )
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50 disabled:opacity-40"
          >
            <FileText className="w-4 h-4 text-[#4ADE80]" />
            Export PDF
          </button>
          <button
            type="button"
            disabled={reportPayload.excelRows.length === 0}
            onClick={() =>
              exportDataToExcel(
                reportPayload.title,
                reportPayload.excelRows,
                `irongrid_${activeTab}_report`
              )
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Collected" value={formatCurrency(totalCollected, symbol)} accent />
        <KpiCard label="Outstanding Dues" value={formatCurrency(totalPending, symbol)} />
        <KpiCard label="Total Members" value={members.length} />
        <KpiCard label="Total Check-Ins" value={attendance.length} />
      </div>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#121418] border border-[#242830] rounded-lg">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === t.id ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {reportPayload.rows.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title={`No data for ${reportPayload.title}`}
          description="Records will populate automatically as members, payments, and attendance logs are added."
        />
      ) : (
        <div className="bg-[#121418] border border-[#242830] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#242830] flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-white">{reportPayload.title}</h3>
            <span className="text-xs font-mono text-zinc-400 tabular-nums">
              {reportPayload.rows.length} rows
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#242830] bg-[#0D0F12] text-xs font-medium text-zinc-400">
                  {reportPayload.headers.map((h) => (
                    <th key={h} className="py-3 px-4 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F232B] text-xs">
                {reportPayload.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#161920]">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-3 px-4 text-zinc-200 font-mono tabular-nums whitespace-nowrap">
                        {cell}
                      </td>
                    ))}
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
