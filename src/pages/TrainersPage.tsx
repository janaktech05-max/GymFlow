import React, { useState } from 'react';
import { CalendarPlus, CheckCircle2, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { Avatar, EmptyState, StatusIndicator } from '../components/UiPrimitives';
import { compressImageFile, formatCurrency, todayIsoDate } from '../lib/utils';
import type { Trainer } from '../types/gym';

export function TrainersPage() {
  const { activeViewRole } = useAuth();
  const {
    settings,
    trainers,
    members,
    trainerSessions,
    saveTrainer,
    deleteTrainer,
    saveTrainerSession,
    updateTrainerSessionStatus,
  } = useGymData();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'roster' | 'sessions'>('roster');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Trainer | null>(null);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [specialization, setSpecialization] = useState('Strength & Conditioning');
  const [joiningDate, setJoiningDate] = useState(todayIsoDate());
  const [salary, setSalary] = useState('35000');
  const [workingHours, setWorkingHours] = useState('06:00 AM - 02:00 PM');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Session form
  const [sesTrainerId, setSesTrainerId] = useState('');
  const [sesMemberId, setSesMemberId] = useState('');
  const [sesDate, setSesDate] = useState(todayIsoDate());
  const [sesStart, setSesStart] = useState('07:00 AM');
  const [sesEnd, setSesEnd] = useState('08:00 AM');
  const [sesType, setSesType] = useState<'personal_training' | 'shift_attendance'>('personal_training');
  const [sesNotes, setSesNotes] = useState('');

  const isOwner = activeViewRole === 'owner';
  const symbol = settings.currencySymbol || '₹';

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setPhone('');
    setEmail('');
    setSpecialization('Strength & Conditioning');
    setJoiningDate(todayIsoDate());
    setSalary('35000');
    setWorkingHours('06:00 AM - 02:00 PM');
    setStatus('active');
    setPhotoUrl('');
    setModalOpen(true);
  };

  const openEdit = (t: Trainer) => {
    setEditing(t);
    setFullName(t.fullName);
    setPhone(t.phone);
    setEmail(t.email);
    setSpecialization(t.specialization);
    setJoiningDate(t.joiningDate);
    setSalary(String(t.salary));
    setWorkingHours(t.workingHours);
    setStatus(t.status);
    setPhotoUrl(t.photoUrl || '');
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setPhotoUrl(await compressImageFile(file));
    } catch {
      showToast('Failed to process photo.', 'error');
    }
  };

  const handleSubmitTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveTrainer(
        {
          fullName,
          phone,
          email,
          specialization,
          joiningDate,
          salary: Number(salary),
          workingHours,
          status,
          photoUrl,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save trainer.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesTrainerId) {
      showToast('Please select a trainer.', 'error');
      return;
    }
    try {
      await saveTrainerSession({
        trainerId: sesTrainerId,
        memberId: sesType === 'personal_training' ? sesMemberId : undefined,
        sessionDate: sesDate,
        startTime: sesStart,
        endTime: sesEnd,
        sessionType: sesType,
        status: sesType === 'shift_attendance' ? 'completed' : 'scheduled',
        notes: sesNotes,
      });
      setSessionModalOpen(false);
      setSesNotes('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log session.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Trainers & Scheduling</h2>
          <p className="text-sm text-zinc-400">
            Manage coaching staff, assigned members, shift attendance, and personal training sessions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSesTrainerId(trainers[0]?.id || '');
              setSessionModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50"
          >
            <CalendarPlus className="w-4 h-4 text-[#4ADE80]" />
            Schedule PT / Shift
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
            >
              <Plus className="w-4 h-4" />
              Add Trainer
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#121418] border border-[#242830] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('roster')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            tab === 'roster' ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Trainers ({trainers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('sessions')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            tab === 'sessions' ? 'bg-[#22C55E] text-[#050708]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          PT Sessions & Shifts ({trainerSessions.length})
        </button>
      </div>

      {tab === 'roster' && (
        <>
          {trainers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No trainers added"
              description="Add coaches to assign members, schedule personal training, and track shifts."
              actionLabel={isOwner ? 'Add First Trainer' : undefined}
              onAction={isOwner ? openCreate : undefined}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {trainers.map((t) => {
                const assignedCount = members.filter((m) => m.assignedTrainerId === t.id).length;
                const ptCount = trainerSessions.filter(
                  (s) => s.trainerId === t.id && s.sessionType === 'personal_training'
                ).length;
                return (
                  <div
                    key={t.id}
                    className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={t.photoUrl} name={t.fullName} size="md" />
                        <div className="min-w-0">
                          <p className="font-display font-semibold text-white truncate">
                            {t.fullName}
                          </p>
                          <p className="text-xs font-mono text-[#4ADE80]">{t.trainerCode}</p>
                        </div>
                      </div>
                      <StatusIndicator status={t.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#1F232B]">
                      <div>
                        <p className="text-zinc-500">Specialization</p>
                        <p className="text-zinc-200 mt-0.5 truncate">{t.specialization}</p>
                      </div>
                      <div>
                        <p className="text-zinc-500">Working Hours</p>
                        <p className="text-zinc-200 mt-0.5 truncate">{t.workingHours}</p>
                      </div>
                      <div>
                        <p className="text-zinc-500">Phone / Email</p>
                        <p className="text-zinc-300 mt-0.5 truncate">{t.phone}</p>
                        <p className="text-zinc-500 truncate">{t.email}</p>
                      </div>
                      <div>
                        <p className="text-zinc-500">Salary / Roster</p>
                        <p className="font-mono text-white mt-0.5">
                          {formatCurrency(t.salary, symbol)}
                        </p>
                        <p className="text-zinc-400">
                          {assignedCount} members · {ptCount} PT
                        </p>
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1F232B]">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#181B20] border border-[#242830] text-zinc-200 rounded-lg hover:border-zinc-500"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTrainer(t.id)}
                          className="p-1.5 rounded-lg bg-[#181B20] border border-[#242830] text-zinc-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'sessions' && (
        <div className="bg-[#121418] border border-[#242830] rounded-xl overflow-hidden">
          {trainerSessions.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              No personal training sessions or shift logs recorded yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#242830] bg-[#0D0F12] text-xs font-medium text-zinc-400">
                  <th className="py-3 px-4">Trainer</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F232B] text-sm">
                {trainerSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-[#161920]">
                    <td className="py-3 px-4 font-medium text-white">{s.trainerName}</td>
                    <td className="py-3 px-4 text-xs capitalize text-zinc-300">
                      {s.sessionType.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-300">{s.memberName || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-300">
                      {s.sessionDate} · {s.startTime}
                      {s.endTime ? ` - ${s.endTime}` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={s.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {s.status === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => updateTrainerSessionStatus(s.id, 'completed')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#181B20] border border-[#242830] text-[#4ADE80] rounded-lg"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Add/Edit Trainer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">
                {editing ? 'Edit Trainer Profile' : 'Add New Trainer'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitTrainer} className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar src={photoUrl} name={fullName || 'Trainer'} size="lg" />
                <label className="cursor-pointer px-3 py-1.5 text-xs bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg">
                  Upload Photo
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Phone *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Specialization *</label>
                  <input
                    type="text"
                    required
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Joining Date</label>
                  <input
                    type="date"
                    required
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Monthly Salary ({symbol})</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Working Hours</label>
                  <input
                    type="text"
                    required
                    value={workingHours}
                    onChange={(e) => setWorkingHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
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
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg"
                >
                  {saving ? 'Saving...' : 'Save Trainer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule PT / Shift Modal */}
      {sessionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">Log PT Session or Shift</h3>
              <button type="button" onClick={() => setSessionModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSession} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Trainer *</label>
                <select
                  required
                  value={sesTrainerId}
                  onChange={(e) => setSesTrainerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                >
                  <option value="">Select trainer...</option>
                  {trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Session Type</label>
                <select
                  value={sesType}
                  onChange={(e) => setSesType(e.target.value as 'personal_training' | 'shift_attendance')}
                  className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                >
                  <option value="personal_training">Personal Training Session</option>
                  <option value="shift_attendance">Trainer Shift Attendance</option>
                </select>
              </div>
              {sesType === 'personal_training' && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Member</label>
                  <select
                    value={sesMemberId}
                    onChange={(e) => setSesMemberId(e.target.value)}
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
              )}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Date</label>
                  <input
                    type="date"
                    required
                    value={sesDate}
                    onChange={(e) => setSesDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Start</label>
                  <input
                    type="text"
                    required
                    value={sesStart}
                    onChange={(e) => setSesStart(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">End</label>
                  <input
                    type="text"
                    value={sesEnd}
                    onChange={(e) => setSesEnd(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Notes</label>
                <input
                  type="text"
                  value={sesNotes}
                  onChange={(e) => setSesNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSessionModalOpen(false)}
                  className="px-4 py-2 text-xs bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg"
                >
                  Save Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
