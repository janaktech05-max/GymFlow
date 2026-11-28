import React, { useState } from 'react';
import { Pencil, Plus, Trash2, Utensils, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/UiPrimitives';
import { addDaysToIso, todayIsoDate } from '../lib/utils';
import type { DietPlan } from '../types/gym';

export function DietPlansPage() {
  const { activeViewRole } = useAuth();
  const { members, trainers, dietPlans, saveDietPlan, deleteDietPlan } = useGymData();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DietPlan | null>(null);

  const [title, setTitle] = useState('');
  const [memberId, setMemberId] = useState('');
  const [dailyCalories, setDailyCalories] = useState('2200');
  const [proteinGrams, setProteinGrams] = useState('160');
  const [carbsGrams, setCarbsGrams] = useState('220');
  const [fatsGrams, setFatsGrams] = useState('65');
  const [mealsDescription, setMealsDescription] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [startDate, setStartDate] = useState(todayIsoDate());
  const [endDate, setEndDate] = useState(addDaysToIso(todayIsoDate(), 30));
  const [saving, setSaving] = useState(false);

  const canManage = activeViewRole === 'owner' || activeViewRole === 'trainer';

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setMemberId(members[0]?.id || '');
    setDailyCalories('2200');
    setProteinGrams('160');
    setCarbsGrams('220');
    setFatsGrams('65');
    setMealsDescription(
      'Breakfast: Oats + 4 egg whites + berries\nLunch: Grilled chicken/paneer + brown rice + greens\nSnack: Whey protein + almonds\nDinner: Salmon/tofu + roasted vegetables'
    );
    setRecommendations('Hydrate 3.5L daily. Creatine 5g post-workout.');
    setStartDate(todayIsoDate());
    setEndDate(addDaysToIso(todayIsoDate(), 30));
    setModalOpen(true);
  };

  const openEdit = (d: DietPlan) => {
    setEditing(d);
    setTitle(d.title);
    setMemberId(d.memberId);
    setDailyCalories(String(d.dailyCalories));
    setProteinGrams(String(d.proteinGrams));
    setCarbsGrams(String(d.carbsGrams));
    setFatsGrams(String(d.fatsGrams));
    setMealsDescription(d.mealsDescription);
    setRecommendations(d.recommendations || '');
    setStartDate(d.startDate || todayIsoDate());
    setEndDate(d.endDate || addDaysToIso(todayIsoDate(), 30));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId) {
      showToast('Please select a member.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveDietPlan(
        {
          title,
          memberId,
          trainerId: trainers[0]?.id,
          dailyCalories: Number(dailyCalories),
          proteinGrams: Number(proteinGrams),
          carbsGrams: Number(carbsGrams),
          fatsGrams: Number(fatsGrams),
          mealsDescription,
          recommendations,
          startDate,
          endDate,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save diet plan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-white">Diet & Nutrition Plans</h2>
          <p className="text-sm text-zinc-400">
            Calorie & macronutrient targets, daily meal schedules, and coach recommendations.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
          >
            <Plus className="w-4 h-4" />
            Create Diet Plan
          </button>
        )}
      </div>

      {dietPlans.length === 0 ? (
        <EmptyState
          icon={Utensils}
          title="No diet plans yet"
          description="Assign structured calorie, macro, and meal plans to support member training goals."
          actionLabel={canManage ? 'Create Diet Plan' : undefined}
          onAction={canManage ? openCreate : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {dietPlans.map((d) => (
            <div key={d.id} className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-display font-bold text-white">{d.title}</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Member: <span className="text-zinc-200">{d.memberName}</span> · Coach:{' '}
                    {d.trainerName || 'Staff'}
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(d)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#181B20]"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDietPlan(d.id)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-[#181B20]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 p-3 rounded-lg bg-[#0D0F12] border border-[#1F232B] text-center">
                <div>
                  <p className="text-[11px] text-zinc-500">Calories</p>
                  <p className="text-sm font-mono font-bold text-[#4ADE80] tabular-nums">
                    {d.dailyCalories}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Protein</p>
                  <p className="text-sm font-mono font-semibold text-white tabular-nums">
                    {d.proteinGrams}g
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Carbs</p>
                  <p className="text-sm font-mono font-semibold text-white tabular-nums">
                    {d.carbsGrams}g
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Fats</p>
                  <p className="text-sm font-mono font-semibold text-white tabular-nums">
                    {d.fatsGrams}g
                  </p>
                </div>
              </div>

              <div className="text-xs text-zinc-300 whitespace-pre-line leading-relaxed">
                {d.mealsDescription}
              </div>

              {d.recommendations && (
                <div className="pt-3 border-t border-[#1F232B] text-xs text-zinc-400">
                  <span className="font-medium text-zinc-200">Recommendations: </span>
                  {d.recommendations}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-white">
                {editing ? 'Update Diet Plan' : 'Assign Diet Plan'}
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
                    placeholder="Lean Recomposition Protocol"
                    className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Member *</label>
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
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Calories</label>
                  <input
                    type="number"
                    required
                    value={dailyCalories}
                    onChange={(e) => setDailyCalories(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Protein (g)</label>
                  <input
                    type="number"
                    required
                    value={proteinGrams}
                    onChange={(e) => setProteinGrams(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Carbs (g)</label>
                  <input
                    type="number"
                    required
                    value={carbsGrams}
                    onChange={(e) => setCarbsGrams(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Fats (g)</label>
                  <input
                    type="number"
                    required
                    value={fatsGrams}
                    onChange={(e) => setFatsGrams(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Daily Meal Schedule *</label>
                <textarea
                  rows={4}
                  required
                  value={mealsDescription}
                  onChange={(e) => setMealsDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Fitness Recommendations</label>
                <input
                  type="text"
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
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
                  {saving ? 'Saving...' : 'Save Diet Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
