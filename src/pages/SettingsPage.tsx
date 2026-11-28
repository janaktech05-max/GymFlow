import React, { useEffect, useState } from 'react';
import { Save, Shield, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { Avatar } from '../components/UiPrimitives';
import { compressImageFile } from '../lib/utils';
import type { UserRole } from '../types/gym';

const CURRENCY_MAP = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
} as const;

export function SettingsPage() {
  const { userAccount } = useAuth();
  const { settings, usersList, saveSettings, updateUserRole } = useGymData();
  const { showToast } = useToast();

  const [gymName, setGymName] = useState(settings.gymName);
  const [gymLogoUrl, setGymLogoUrl] = useState(settings.gymLogoUrl || '');
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [email, setEmail] = useState(settings.email);
  const [currency, setCurrency] = useState<'INR' | 'USD' | 'EUR' | 'GBP'>(settings.currency);
  const [reminderDaysStr, setReminderDaysStr] = useState((settings.reminderDays || [7, 3, 1]).join(', '));
  const [autoMarkExpired, setAutoMarkExpired] = useState(settings.autoMarkExpired);
  const [whatsappEnabled, setWhatsappEnabled] = useState(settings.whatsappEnabled);
  const [smsEnabled, setSmsEnabled] = useState(settings.smsEnabled);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber || '');
  const [accentColor, setAccentColor] = useState(settings.accentColor || '#22C55E');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setGymName(settings.gymName);
    setGymLogoUrl(settings.gymLogoUrl || '');
    setAddress(settings.address);
    setPhone(settings.phone);
    setEmail(settings.email);
    setCurrency(settings.currency);
    setReminderDaysStr((settings.reminderDays || [7, 3, 1]).join(', '));
    setAutoMarkExpired(settings.autoMarkExpired);
    setWhatsappEnabled(settings.whatsappEnabled);
    setSmsEnabled(settings.smsEnabled);
    setWhatsappNumber(settings.whatsappNumber || '');
    setAccentColor(settings.accentColor || '#22C55E');
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setGymLogoUrl(await compressImageFile(file, 300));
    } catch {
      showToast('Could not process logo image.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDays = reminderDaysStr
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 60);

    setSaving(true);
    try {
      await saveSettings({
        gymName,
        gymLogoUrl,
        address,
        phone,
        email,
        currency,
        currencySymbol: CURRENCY_MAP[currency],
        reminderDays: parsedDays.length > 0 ? parsedDays : [7, 3, 1],
        autoMarkExpired,
        whatsappEnabled,
        smsEnabled,
        whatsappNumber,
        accentColor,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h2 className="text-xl font-display font-bold text-white">Application Settings</h2>
        <p className="text-sm text-zinc-400">
          Configure club branding, INR/currency formatting, automated reminders, and role permissions.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Club Identity */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-6 space-y-5">
          <h3 className="text-sm font-display font-semibold text-white">Gym Identity & Contact</h3>
          <div className="flex items-center gap-4">
            <img
              src={gymLogoUrl || '/src/assets/images/gym_brand_emblem_1795850783302.jpg'}
              alt="Gym Logo"
              className="w-16 h-16 rounded-lg object-cover border border-[#242830]"
            />
            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-[#22C55E]/50">
              <Upload className="w-3.5 h-3.5" />
              Upload Gym Logo
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Gym Name *</label>
              <input
                type="text"
                required
                value={gymName}
                onChange={(e) => setGymName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Contact Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Contact Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'INR' | 'USD' | 'EUR' | 'GBP')}
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1.5">Gym Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white"
              />
            </div>
          </div>
        </div>

        {/* Membership, Notification & Theme Settings */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-6 space-y-5">
          <h3 className="text-sm font-display font-semibold text-white">
            Membership, Notification & Theme Preferences
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                Renewal Reminder Thresholds (Days before expiry)
              </label>
              <input
                type="text"
                value={reminderDaysStr}
                onChange={(e) => setReminderDaysStr(e.target.value)}
                placeholder="7, 3, 1"
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">WhatsApp Business Number</label>
              <input
                type="text"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+91 98450 11220"
                className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-zinc-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoMarkExpired}
                onChange={(e) => setAutoMarkExpired(e.target.checked)}
                className="accent-[#22C55E]"
              />
              Auto-expire overdue memberships during reminder scans
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappEnabled}
                onChange={(e) => setWhatsappEnabled(e.target.checked)}
                className="accent-[#22C55E]"
              />
              Enable WhatsApp template copy
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={smsEnabled}
                onChange={(e) => setSmsEnabled(e.target.checked)}
                className="accent-[#22C55E]"
              />
              Enable SMS template copy
            </label>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#1F232B]">
            <div className="flex items-center gap-3 text-xs text-zinc-400">
              <span>Accent Highlight</span>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-7 h-7 rounded bg-transparent border border-[#242830] cursor-pointer"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>

      {/* User Permissions Management */}
      <div className="bg-[#121418] border border-[#242830] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#4ADE80]" />
          <h3 className="text-sm font-display font-semibold text-white">User Role Permissions</h3>
        </div>
        {usersList.length === 0 ? (
          <p className="text-xs text-zinc-500">Registered user accounts will appear here.</p>
        ) : (
          <div className="divide-y divide-[#1F232B]">
            {usersList.map((u) => (
              <div key={u.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={u.photoUrl} name={u.displayName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{u.displayName}</p>
                    <p className="text-xs text-zinc-400 truncate">{u.email}</p>
                  </div>
                </div>
                <select
                  disabled={u.uid === userAccount?.uid}
                  value={u.role}
                  onChange={(e) => updateUserRole(u, e.target.value as UserRole)}
                  className="px-3 py-1.5 text-xs bg-[#0D0F12] border border-[#242830] rounded-lg text-white disabled:opacity-50"
                >
                  <option value="owner">Owner / Admin</option>
                  <option value="trainer">Trainer</option>
                  <option value="member">Member</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
