import React, { useMemo, useState } from 'react';
import { Bell, BellRing, Check, Copy, Megaphone, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/UiPrimitives';
import type { NotificationType } from '../types/gym';

export function NotificationsPage() {
  const { activeViewRole } = useAuth();
  const {
    settings,
    notifications,
    members,
    createNotification,
    markNotificationRead,
    generateExpiryReminders,
  } = useGymData();
  const { showToast } = useToast();

  const [typeFilter, setTypeFilter] = useState<'all' | NotificationType>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [targetRole, setTargetRole] = useState<'all' | 'trainer' | 'member'>('all');
  const [targetMemberId, setTargetMemberId] = useState('');
  const [type, setType] = useState<NotificationType>('announcement');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const canBroadcast = activeViewRole === 'owner' || activeViewRole === 'trainer';

  const filtered = useMemo(
    () =>
      notifications.filter((n) =>
        typeFilter === 'all' ? true : n.type === typeFilter
      ),
    [notifications, typeFilter]
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const targetMember =
        targetRole === 'member' && targetMemberId
          ? members.find((m) => m.id === targetMemberId)
          : undefined;
      await createNotification({
        targetUid: targetMember?.uid,
        targetEmail: targetMember?.email,
        targetRole,
        type,
        title,
        message,
        memberId: targetMember?.id,
      });
      showToast('Notification dispatched.');
      setModalOpen(false);
      setTitle('');
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  const copyMessageTemplate = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied message for WhatsApp/SMS.');
    } catch {
      showToast('Clipboard access unavailable.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Notifications & Reminders</h2>
          <p className="text-sm text-zinc-400">
            Automated expiry alerts (7d/3d/1d), billing updates, workout notices, and club announcements.
          </p>
        </div>
        {canBroadcast && (
          <div className="flex flex-wrap items-center gap-2.5">
            {activeViewRole === 'owner' && (
              <button
                type="button"
                onClick={generateExpiryReminders}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50"
              >
                <BellRing className="w-4 h-4 text-[#4ADE80]" />
                Generate Expiry Alerts
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
            >
              <Plus className="w-4 h-4" />
              New Announcement
            </button>
          </div>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#121418] border border-[#242830] rounded-lg w-fit">
        {(
          [
            'all',
            'expiry',
            'payment_due',
            'payment_success',
            'renewal',
            'workout',
            'schedule',
            'announcement',
          ] as const
        ).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
              typeFilter === t ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.replace('_', ' ')}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="System reminders, payment alerts, and club announcements will appear here."
          actionLabel={canBroadcast ? 'Post Announcement' : undefined}
          onAction={canBroadcast ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="bg-[#121418] border border-[#242830] rounded-xl divide-y divide-[#1F232B]">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                !n.isRead ? 'bg-[#141A16]' : ''
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Megaphone className="w-3.5 h-3.5 text-[#4ADE80]" />
                  <span className="capitalize">{n.type.replace('_', ' ')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">Audience: {n.targetRole}</span>
                  {!n.isRead && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#4ADE80] font-medium">Unread</span>
                    </>
                  )}
                </div>
                <p className="text-sm font-semibold text-white">{n.title}</p>
                <p className="text-xs text-zinc-300 leading-relaxed">{n.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(settings.whatsappEnabled || settings.smsEnabled) && (
                  <button
                    type="button"
                    onClick={() => copyMessageTemplate(`${n.title}: ${n.message}`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg hover:text-white"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy SMS/WA
                  </button>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181B20] border border-[#242830] text-[#4ADE80] rounded-lg hover:border-[#22C55E]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">
                Send Notification / Announcement
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSend} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Audience</label>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value as 'all' | 'trainer' | 'member')}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="all">Everyone</option>
                    <option value="trainer">Trainers Only</option>
                    <option value="member">Specific Member</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Category</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as NotificationType)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="announcement">Announcement</option>
                    <option value="payment_due">Payment Due</option>
                    <option value="expiry">Expiry Alert</option>
                    <option value="schedule">Schedule Update</option>
                    <option value="workout">Workout Update</option>
                  </select>
                </div>
              </div>

              {targetRole === 'member' && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Select Member *</label>
                  <select
                    required
                    value={targetMemberId}
                    onChange={(e) => setTargetMemberId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="">Choose member...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.memberCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Weekend Deadlift Clinic"
                  className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Message *</label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg"
                >
                  {sending ? 'Sending...' : 'Send Notification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
