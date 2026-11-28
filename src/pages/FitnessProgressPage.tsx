import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2, TrendingUp, Upload, X } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { EmptyState, KpiCard } from '../components/UiPrimitives';
import { bmiCategory, calculateBmi, compressImageFile, todayIsoDate } from '../lib/utils';

export function FitnessProgressPage() {
  const { members, fitnessProgress, addFitnessProgress, deleteFitnessProgress } = useGymData();
  const { showToast } = useToast();

  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [memberId, setMemberId] = useState('');
  const [recordedDate, setRecordedDate] = useState(todayIsoDate());
  const [weightKg, setWeightKg] = useState('72');
  const [heightCm, setHeightCm] = useState('175');
  const [chestCm, setChestCm] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [armsCm, setArmsCm] = useState('');
  const [thighsCm, setThighsCm] = useState('');
  const [bodyFatPercent, setBodyFatPercent] = useState('');
  const [goal, setGoal] = useState('Lean Muscle Gain');
  const [notes, setNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const activeFilterMember =
    selectedMemberId === 'all' ? members[0]?.id : selectedMemberId;

  const visibleEntries = useMemo(() => {
    if (selectedMemberId === 'all') return fitnessProgress;
    return fitnessProgress.filter((p) => p.memberId === selectedMemberId);
  }, [fitnessProgress, selectedMemberId]);

  const chartEntries = useMemo(() => {
    const targetId = selectedMemberId === 'all' ? activeFilterMember : selectedMemberId;
    return fitnessProgress.filter((p) => (targetId ? p.memberId === targetId : true));
  }, [fitnessProgress, selectedMemberId, activeFilterMember]);

  const latest = visibleEntries[visibleEntries.length - 1];
  const previewBmi = calculateBmi(Number(weightKg), Number(heightCm));

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setPhotoUrl(await compressImageFile(file));
    } catch {
      showToast('Failed to process progress photo.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMemberId = memberId || members[0]?.id;
    if (!targetMemberId) {
      showToast('Please select a member.', 'error');
      return;
    }
    setSaving(true);
    try {
      await addFitnessProgress({
        memberId: targetMemberId,
        recordedDate,
        weightKg: Number(weightKg),
        heightCm: Number(heightCm),
        chestCm: chestCm ? Number(chestCm) : undefined,
        waistCm: waistCm ? Number(waistCm) : undefined,
        armsCm: armsCm ? Number(armsCm) : undefined,
        thighsCm: thighsCm ? Number(thighsCm) : undefined,
        bodyFatPercent: bodyFatPercent ? Number(bodyFatPercent) : undefined,
        goal,
        notes,
        photoUrl,
      });
      setModalOpen(false);
      setPhotoUrl('');
      setNotes('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log fitness progress.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Fitness Progress & Body Metrics</h2>
          <p className="text-sm text-zinc-400">
            Track weight, BMI, body measurements, goals, and private progress photos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {members.length > 1 && (
            <select
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="px-3 py-2 text-xs bg-[#121418] border border-[#242830] rounded-lg text-zinc-200"
            >
              <option value="all">All Members</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              setMemberId(selectedMemberId !== 'all' ? selectedMemberId : members[0]?.id || '');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
          >
            <Plus className="w-4 h-4" />
            Log Measurements
          </button>
        </div>
      </div>

      {/* Latest Snapshot KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Latest Weight"
          value={latest ? `${latest.weightKg} kg` : '—'}
          subtext={latest ? `Logged ${latest.recordedDate}` : 'No entries yet'}
          accent
        />
        <KpiCard
          label="Body Mass Index (BMI)"
          value={latest ? latest.bmi : '—'}
          subtext={latest ? bmiCategory(latest.bmi) : 'Auto-calculated'}
        />
        <KpiCard
          label="Body Fat %"
          value={latest?.bodyFatPercent ? `${latest.bodyFatPercent}%` : '—'}
          subtext={latest?.waistCm ? `Waist ${latest.waistCm} cm` : 'Optional composition'}
        />
        <KpiCard
          label="Active Goal"
          value={latest?.goal || 'Strength'}
          subtext={`${visibleEntries.length} total check-ins`}
        />
      </div>

      {visibleEntries.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No progress logs yet"
          description="Record weight, height, body measurements, and private progress photos to visualize trends."
          actionLabel="Log First Check-In"
          onAction={() => {
            setMemberId(members[0]?.id || '');
            setModalOpen(true);
          }}
        />
      ) : (
        <>
          {/* Progress Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-display font-semibold text-white">Weight Progression (kg)</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartEntries}>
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
            </div>

            <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-display font-semibold text-white">BMI Trend</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartEntries}>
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
                    <Line type="monotone" dataKey="bmi" stroke="#4ADE80" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Measurement History & Private Photos */}
          <div className="bg-[#121418] border border-[#242830] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#242830] bg-[#0D0F12] text-xs font-medium text-zinc-400">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Weight / Height</th>
                    <th className="py-3 px-4">BMI</th>
                    <th className="py-3 px-4">Measurements (cm)</th>
                    <th className="py-3 px-4">Goal & Notes</th>
                    <th className="py-3 px-4">Photo</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F232B] text-xs">
                  {visibleEntries
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <tr key={entry.id} className="hover:bg-[#161920]">
                        <td className="py-3 px-4 font-mono text-white">{entry.recordedDate}</td>
                        <td className="py-3 px-4 font-medium text-white">{entry.memberName}</td>
                        <td className="py-3 px-4 font-mono text-zinc-300">
                          {entry.weightKg} kg · {entry.heightCm} cm
                        </td>
                        <td className="py-3 px-4 font-mono text-[#4ADE80]">
                          {entry.bmi} ({bmiCategory(entry.bmi)})
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-400">
                          {[
                            entry.chestCm ? `Ch:${entry.chestCm}` : '',
                            entry.waistCm ? `Wa:${entry.waistCm}` : '',
                            entry.armsCm ? `Ar:${entry.armsCm}` : '',
                            entry.thighsCm ? `Th:${entry.thighsCm}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </td>
                        <td className="py-3 px-4 text-zinc-300 max-w-xs truncate">
                          {entry.goal} {entry.notes ? `— ${entry.notes}` : ''}
                        </td>
                        <td className="py-3 px-4">
                          {entry.photoUrl ? (
                            <img
                              src={entry.photoUrl}
                              alt="Private progress"
                              className="w-10 h-10 rounded object-cover border border-[#242830]"
                            />
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => deleteFitnessProgress(entry.id)}
                            className="p-1.5 text-zinc-500 hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Log Progress Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">Log Fitness Progress</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Member *</label>
                  <select
                    required
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Date *</label>
                  <input
                    type="date"
                    required
                    value={recordedDate}
                    onChange={(e) => setRecordedDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Weight (kg) *</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Height (cm) *</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Calculated BMI</label>
                  <input
                    type="text"
                    disabled
                    value={`${previewBmi} (${bmiCategory(previewBmi)})`}
                    className="w-full px-3 py-2 text-xs bg-[#0D0F12]/60 border border-[#242830] rounded-lg text-[#4ADE80] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Chest</label>
                  <input
                    type="number"
                    value={chestCm}
                    onChange={(e) => setChestCm(e.target.value)}
                    placeholder="cm"
                    className="w-full px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Waist</label>
                  <input
                    type="number"
                    value={waistCm}
                    onChange={(e) => setWaistCm(e.target.value)}
                    placeholder="cm"
                    className="w-full px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Arms</label>
                  <input
                    type="number"
                    value={armsCm}
                    onChange={(e) => setArmsCm(e.target.value)}
                    placeholder="cm"
                    className="w-full px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Thighs</label>
                  <input
                    type="number"
                    value={thighsCm}
                    onChange={(e) => setThighsCm(e.target.value)}
                    placeholder="cm"
                    className="w-full px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Body Fat %</label>
                  <input
                    type="number"
                    step="0.1"
                    value={bodyFatPercent}
                    onChange={(e) => setBodyFatPercent(e.target.value)}
                    placeholder="%"
                    className="w-full px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Fitness Goal</label>
                  <input
                    type="text"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Private Progress Photo</label>
                  <label className="cursor-pointer w-full flex items-center justify-center gap-2 px-3 py-2 text-xs bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-[#22C55E]/50">
                    <Upload className="w-3.5 h-3.5" />
                    {photoUrl ? 'Photo Attached' : 'Upload Photo'}
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg"
                >
                  {saving ? 'Saving...' : 'Save Progress'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
