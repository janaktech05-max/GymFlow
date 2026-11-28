import React, { useState } from 'react';
import { CheckSquare, Dumbbell, Pencil, Plus, Square, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { EmptyState, StatusIndicator } from '../components/UiPrimitives';
import type { WorkoutExercise, WorkoutPlan } from '../types/gym';

export function WorkoutsPage() {
  const { activeViewRole } = useAuth();
  const {
    members,
    trainers,
    workouts,
    saveWorkoutPlan,
    toggleWorkoutExercise,
    deleteWorkoutPlan,
  } = useGymData();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkoutPlan | null>(null);
  const [filterMemberId, setFilterMemberId] = useState('all');

  const [title, setTitle] = useState('');
  const [memberId, setMemberId] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [scheduleDay, setScheduleDay] = useState('Mon / Wed / Fri');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [goal, setGoal] = useState('Hypertrophy & Strength');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([
    { name: 'Barbell Back Squat', sets: 4, reps: '8-10', restSeconds: 90, completed: false },
  ]);
  const [saving, setSaving] = useState(false);

  const canManage = activeViewRole === 'owner' || activeViewRole === 'trainer';

  const visibleWorkouts = workouts.filter((w) =>
    filterMemberId === 'all' ? true : w.memberId === filterMemberId
  );

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setMemberId(members[0]?.id || '');
    setTrainerId(trainers[0]?.id || '');
    setScheduleDay('Mon / Wed / Fri');
    setDurationMinutes('60');
    setGoal('Hypertrophy & Strength');
    setExercises([
      { name: 'Barbell Back Squat', sets: 4, reps: '8-10', restSeconds: 90, completed: false },
    ]);
    setModalOpen(true);
  };

  const openEdit = (w: WorkoutPlan) => {
    setEditing(w);
    setTitle(w.title);
    setMemberId(w.memberId);
    setTrainerId(w.trainerId || '');
    setScheduleDay(w.scheduleDay);
    setDurationMinutes(String(w.durationMinutes));
    setGoal(w.goal || '');
    setExercises(w.exercises.length > 0 ? w.exercises : [{ name: '', sets: 3, reps: '10', restSeconds: 60, completed: false }]);
    setModalOpen(true);
  };

  const addExerciseRow = () => {
    setExercises((prev) => [
      ...prev,
      { name: '', sets: 3, reps: '10-12', restSeconds: 60, completed: false },
    ]);
  };

  const updateExerciseRow = (index: number, patch: Partial<WorkoutExercise>) => {
    setExercises((prev) => prev.map((ex, i) => (i === index ? { ...ex, ...patch } : ex)));
  };

  const removeExerciseRow = (index: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId) {
      showToast('Please select a member.', 'error');
      return;
    }
    const cleanExercises = exercises.filter((ex) => ex.name.trim().length > 0);
    if (cleanExercises.length === 0) {
      showToast('Add at least one exercise.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveWorkoutPlan(
        {
          title,
          memberId,
          trainerId,
          scheduleDay,
          durationMinutes: Number(durationMinutes),
          goal,
          exercises: cleanExercises,
          status: editing?.status || 'active',
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save workout plan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Workout Management</h2>
          <p className="text-sm text-zinc-400">
            Build exercise routines with sets, reps, rest intervals, and track completion.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canManage && members.length > 0 && (
            <select
              value={filterMemberId}
              onChange={(e) => setFilterMemberId(e.target.value)}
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
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
            >
              <Plus className="w-4 h-4" />
              Create Workout Plan
            </button>
          )}
        </div>
      </div>

      {visibleWorkouts.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No workout plans assigned"
          description="Create a structured training plan with sets, repetitions, and rest intervals."
          actionLabel={canManage ? 'Create First Workout' : undefined}
          onAction={canManage ? openCreate : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visibleWorkouts.map((w) => {
            const doneCount = w.exercises.filter((ex) => ex.completed).length;
            return (
              <div
                key={w.id}
                className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-base font-display font-bold text-white">{w.title}</h3>
                      <StatusIndicator status={w.status} />
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Athlete: <span className="text-zinc-200">{w.memberName}</span> · {w.scheduleDay} ·{' '}
                      <span className="font-mono">{w.durationMinutes} min</span>
                    </p>
                    {w.goal && <p className="text-xs text-zinc-500 mt-0.5">Goal: {w.goal}</p>}
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(w)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#181B20]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWorkoutPlan(w.id)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-[#181B20]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  {w.exercises.map((ex, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleWorkoutExercise(w.id, idx)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#0D0F12] border border-[#1F232B] hover:border-[#22C55E]/40 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {ex.completed ? (
                          <CheckSquare className="w-4 h-4 text-[#22C55E] shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-500 shrink-0" />
                        )}
                        <span
                          className={`text-xs font-medium truncate ${
                            ex.completed ? 'line-through text-zinc-500' : 'text-zinc-200'
                          }`}
                        >
                          {ex.name}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-zinc-400 shrink-0">
                        {ex.sets} × {ex.reps} · {ex.restSeconds}s rest
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-500 pt-1">
                  <span>Coach: {w.trainerName || 'Staff'}</span>
                  <span className="font-mono tabular-nums text-[#4ADE80]">
                    {doneCount}/{w.exercises.length} completed
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Workout Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">
                {editing ? 'Update Workout Plan' : 'Create Workout Plan'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Plan Title *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Push / Pull Upper Split"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Assign to Member *</label>
                  <select
                    required
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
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
                  <label className="block text-xs text-zinc-400 mb-1.5">Schedule Days *</label>
                  <input
                    type="text"
                    required
                    value={scheduleDay}
                    onChange={(e) => setScheduleDay(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">Duration (min)</label>
                    <input
                      type="number"
                      min={5}
                      max={600}
                      required
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">Goal</label>
                    <input
                      type="text"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Exercises */}
              <div className="space-y-2 pt-2 border-t border-[#1F232B]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">Exercises</span>
                  <button
                    type="button"
                    onClick={addExerciseRow}
                    className="text-xs text-[#4ADE80] hover:underline"
                  >
                    + Add Exercise
                  </button>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {exercises.map((ex, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Exercise name"
                        value={ex.name}
                        onChange={(e) => updateExerciseRow(idx, { name: e.target.value })}
                        className="col-span-5 px-2.5 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Sets"
                        value={ex.sets}
                        onChange={(e) => updateExerciseRow(idx, { sets: Number(e.target.value) })}
                        className="col-span-2 px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                      />
                      <input
                        type="text"
                        placeholder="Reps"
                        value={ex.reps}
                        onChange={(e) => updateExerciseRow(idx, { reps: e.target.value })}
                        className="col-span-2 px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Rest(s)"
                        value={ex.restSeconds}
                        onChange={(e) => updateExerciseRow(idx, { restSeconds: Number(e.target.value) })}
                        className="col-span-2 px-2 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => removeExerciseRow(idx)}
                        className="col-span-1 text-zinc-500 hover:text-red-400 flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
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
                  {saving ? 'Saving...' : 'Save Workout Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
