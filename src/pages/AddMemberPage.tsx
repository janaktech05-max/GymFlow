import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Upload } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { Avatar } from '../components/UiPrimitives';
import { addDaysToIso, compressImageFile, generateMemberCode, todayIsoDate } from '../lib/utils';

export function AddMemberPage({
  editingMemberId,
  onDone,
  onCancel,
}: {
  editingMemberId: string | null;
  onDone: (memberId: string) => void;
  onCancel: () => void;
}) {
  const { members, plans, trainers, saveMember, seedStarterPlans } = useGymData();
  const { showToast } = useToast();

  const existing = useMemo(
    () => (editingMemberId ? members.find((m) => m.id === editingMemberId) : undefined),
    [members, editingMemberId]
  );

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [age, setAge] = useState('25');
  const [address, setAddress] = useState('');
  const [joiningDate, setJoiningDate] = useState(todayIsoDate());
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState(todayIsoDate());
  const [emergencyContact, setEmergencyContact] = useState('');
  const [assignedTrainerId, setAssignedTrainerId] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'expired'>('active');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setFullName(existing.fullName);
      setPhone(existing.phone);
      setEmail(existing.email);
      setGender(existing.gender);
      setAge(String(existing.age));
      setAddress(existing.address || '');
      setJoiningDate(existing.joiningDate);
      setPlanId(existing.planId);
      setStartDate(existing.startDate);
      setEmergencyContact(existing.emergencyContact || '');
      setAssignedTrainerId(existing.assignedTrainerId || '');
      setStatus(existing.status);
      setPhotoUrl(existing.photoUrl || '');
    } else if (!planId && plans.length > 0) {
      setPlanId(plans[0].id);
    }
  }, [existing, plans, planId]);

  const selectedPlan = plans.find((p) => p.id === planId);
  const calculatedExpiry = selectedPlan
    ? addDaysToIso(startDate, selectedPlan.durationDays)
    : existing?.expiryDate || addDaysToIso(startDate, 30);

  const previewMemberCode = existing?.memberCode || generateMemberCode(members.length);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch {
      showToast('Failed to process uploaded photo.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !email.trim()) {
      showToast('Full name, phone number, and email are required.', 'error');
      return;
    }
    if (!planId) {
      showToast('Please select or create a membership plan first.', 'error');
      return;
    }
    const numericAge = Number(age);
    if (Number.isNaN(numericAge) || numericAge < 10 || numericAge > 120) {
      showToast('Age must be between 10 and 120.', 'error');
      return;
    }

    setSaving(true);
    try {
      const savedId = await saveMember(
        {
          fullName,
          phone,
          email,
          gender,
          age: numericAge,
          address,
          joiningDate,
          planId,
          startDate,
          emergencyContact,
          assignedTrainerId,
          status,
          photoUrl,
        },
        editingMemberId || undefined
      );
      onDone(savedId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save member.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg bg-[#121418] border border-[#242830] text-zinc-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-xl font-display font-bold text-white">
              {existing ? `Edit Member · ${existing.memberCode}` : 'Register New Member'}
            </h2>
            <p className="text-sm text-zinc-400">
              Member ID <span className="font-mono text-[#4ADE80]">{previewMemberCode}</span> · Expiry auto-calculated
            </p>
          </div>
        </div>
      </div>

      {plans.length === 0 && (
        <div className="bg-[#121418] border border-amber-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-amber-200">
            No membership plans configured yet. Initialize starter plans or create a custom plan first.
          </p>
          <button
            type="button"
            onClick={seedStarterPlans}
            className="px-3.5 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
          >
            Create Starter Plans
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[#121418] border border-[#242830] rounded-xl p-6 space-y-6">
        {/* Profile Photo Row */}
        <div className="flex items-center gap-5 pb-5 border-b border-[#1F232B]">
          <Avatar src={photoUrl} name={fullName || 'New Member'} size="xl" />
          <div className="space-y-2">
            <p className="text-sm font-medium text-white">Profile Picture</p>
            <label className="inline-flex items-center gap-2 cursor-pointer px-3.5 py-2 text-xs font-medium bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-[#22C55E]/60">
              <Upload className="w-3.5 h-3.5" />
              Upload Member Photo
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Personal Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Rohan Verma"
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Phone Number *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rohan@example.com"
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Age *</label>
              <input
                type="number"
                min={10}
                max={120}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono focus:outline-none focus:border-[#22C55E]"
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, Locality, City"
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Emergency Contact</label>
            <input
              type="text"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="Name & Phone"
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Joining Date</label>
            <input
              type="date"
              required
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono focus:outline-none focus:border-[#22C55E]"
            />
          </div>
        </div>

        {/* Membership & Coaching */}
        <div className="pt-4 border-t border-[#1F232B] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Membership Plan *</label>
            <select
              required
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            >
              <option value="">Select plan...</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.durationDays} days)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Assigned Trainer</label>
            <select
              value={assignedTrainerId}
              onChange={(e) => setAssignedTrainerId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            >
              <option value="">Unassigned</option>
              {trainers
                .filter((t) => t.status === 'active')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.specialization})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Membership Start Date</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Calculated Expiry Date
            </label>
            <input
              type="text"
              disabled
              value={calculatedExpiry}
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12]/60 border border-[#242830] rounded-lg text-[#4ADE80] font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Membership Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'active' | 'inactive' | 'expired')}
              className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1F232B]">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium bg-[#181B20] border border-[#242830] text-zinc-300 rounded-lg hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] disabled:opacity-50"
          >
            {saving ? 'Saving...' : existing ? 'Update Member' : 'Register Member'}
          </button>
        </div>
      </form>
    </div>
  );
}
