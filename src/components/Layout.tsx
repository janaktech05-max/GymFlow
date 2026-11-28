import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarCheck,
  CreditCard,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useToast } from './Toast';
import { Avatar } from './UiPrimitives';
import { compressImageFile } from '../lib/utils';
import type { PageRoute, UserRole } from '../types/gym';

interface NavGroup {
  label: string;
  items: {
    route: PageRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }[];
}

const ROUTE_TITLES: Record<PageRoute, string> = {
  dashboard: 'Owner Dashboard',
  'trainer-dashboard': 'Trainer Dashboard',
  'member-dashboard': 'Member Dashboard',
  members: 'Member Directory',
  'add-member': 'Register Member',
  'member-profile': 'Member Profile',
  plans: 'Membership Plans',
  attendance: 'Attendance Log',
  'qr-scanner': 'QR Attendance Scanner',
  payments: 'Payments & Billing',
  trainers: 'Trainers & Schedules',
  workouts: 'Workout Management',
  'diet-plans': 'Diet Plans',
  progress: 'Fitness Progress',
  notifications: 'Notifications',
  reports: 'Reports & Analytics',
  settings: 'Application Settings',
};

export function Layout({
  currentRoute,
  onNavigate,
  children,
}: {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  children: React.ReactNode;
}) {
  const { userAccount, activeViewRole, setActiveViewRole, updateOwnProfile, logout } = useAuth();
  const { settings, notifications } = useGymData();
  const { showToast } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editName, setEditName] = useState(userAccount?.displayName || '');
  const [editPhone, setEditPhone] = useState(userAccount?.phone || '');
  const [editPhoto, setEditPhoto] = useState(userAccount?.photoUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const navGroups: NavGroup[] = useMemo(() => {
    if (activeViewRole === 'owner') {
      return [
        {
          label: 'Overview',
          items: [
            { route: 'dashboard', label: 'Owner Dashboard', icon: LayoutDashboard },
            { route: 'trainer-dashboard', label: 'Trainer View', icon: ShieldCheck },
            { route: 'member-dashboard', label: 'Member View', icon: Activity },
          ],
        },
        {
          label: 'Operations',
          items: [
            { route: 'members', label: 'Members', icon: Users },
            { route: 'add-member', label: 'Add Member', icon: UserPlus },
            { route: 'plans', label: 'Membership Plans', icon: CalendarCheck },
            { route: 'attendance', label: 'Attendance', icon: CalendarCheck },
            { route: 'qr-scanner', label: 'QR Scanner', icon: QrCode },
            { route: 'payments', label: 'Payments & Billing', icon: CreditCard },
          ],
        },
        {
          label: 'Coaching',
          items: [
            { route: 'trainers', label: 'Trainers', icon: Users },
            { route: 'workouts', label: 'Workout Plans', icon: Dumbbell },
            { route: 'diet-plans', label: 'Diet Plans', icon: Utensils },
            { route: 'progress', label: 'Fitness Progress', icon: TrendingUp },
          ],
        },
        {
          label: 'Administration',
          items: [
            { route: 'notifications', label: 'Notifications', icon: Bell, badgeCount: unreadCount },
            { route: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
            { route: 'settings', label: 'Settings', icon: Settings },
          ],
        },
      ];
    }

    if (activeViewRole === 'trainer') {
      return [
        {
          label: 'Coach Workspace',
          items: [
            { route: 'trainer-dashboard', label: 'Trainer Dashboard', icon: LayoutDashboard },
            { route: 'members', label: 'Assigned Members', icon: Users },
            { route: 'attendance', label: 'Attendance', icon: CalendarCheck },
            { route: 'qr-scanner', label: 'QR Scanner', icon: QrCode },
          ],
        },
        {
          label: 'Training & Nutrition',
          items: [
            { route: 'workouts', label: 'Workout Plans', icon: Dumbbell },
            { route: 'diet-plans', label: 'Diet Plans', icon: Utensils },
            { route: 'progress', label: 'Fitness Progress', icon: TrendingUp },
            { route: 'notifications', label: 'Notifications', icon: Bell, badgeCount: unreadCount },
          ],
        },
      ];
    }

    return [
      {
        label: 'Member Portal',
        items: [
          { route: 'member-dashboard', label: 'Member Dashboard', icon: LayoutDashboard },
          { route: 'attendance', label: 'My Attendance', icon: CalendarCheck },
          { route: 'payments', label: 'My Payments', icon: CreditCard },
          { route: 'workouts', label: 'My Workouts', icon: Dumbbell },
          { route: 'diet-plans', label: 'My Diet Plan', icon: Utensils },
          { route: 'progress', label: 'Fitness Progress', icon: TrendingUp },
          { route: 'notifications', label: 'Notifications', icon: Bell, badgeCount: unreadCount },
        ],
      },
    ];
  }, [activeViewRole, unreadCount]);

  const handleOpenProfile = () => {
    setEditName(userAccount?.displayName || '');
    setEditPhone(userAccount?.phone || '');
    setEditPhoto(userAccount?.photoUrl || '');
    setProfileOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setEditPhoto(compressed);
    } catch {
      showToast('Could not process selected image.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      showToast('Name cannot be empty.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnProfile({ displayName: editName, phone: editPhone, photoUrl: editPhoto });
      showToast('Profile updated.');
      setProfileOpen(false);
    } catch {
      showToast('Failed to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRoleSwitch = (nextRole: UserRole) => {
    setActiveViewRole(nextRole);
    if (nextRole === 'owner') onNavigate('dashboard');
    if (nextRole === 'trainer') onNavigate('trainer-dashboard');
    if (nextRole === 'member') onNavigate('member-dashboard');
  };

  const primaryCta = useMemo(() => {
    if (activeViewRole === 'owner') {
      return { label: 'Add Member', route: 'add-member' as PageRoute };
    }
    if (activeViewRole === 'trainer') {
      return { label: 'New Workout', route: 'workouts' as PageRoute };
    }
    return { label: 'Check In QR', route: 'member-dashboard' as PageRoute };
  }, [activeViewRole]);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0D0F12] border-r border-[#1F232B] w-[260px]">
      <div className="h-16 px-5 flex items-center gap-3 border-b border-[#1F232B] shrink-0">
        <img
          src={settings.gymLogoUrl || '/src/assets/images/gym_brand_emblem_1795850783302.jpg'}
          alt={settings.gymName}
          referrerPolicy="no-referrer"
          className="w-8 h-8 rounded-lg object-cover border border-[#242830] shrink-0"
        />
        <span className="font-display font-bold text-base text-white tracking-tight truncate">
          {settings.gymName}
        </span>
      </div>

      {userAccount?.role === 'owner' && (
        <div className="px-4 pt-4 pb-1">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#14171C] border border-[#242830] rounded-lg">
            {(['owner', 'trainer', 'member'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleSwitch(r)}
                className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  activeViewRole === r
                    ? 'bg-[#22C55E] text-[#050708]'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-xs font-medium text-zinc-500">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => {
                      onNavigate(item.route);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#181D1A] text-[#4ADE80] border border-[#22C55E]/30'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#15181E] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-[#4ADE80]">
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#1F232B] shrink-0">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <button
            type="button"
            onClick={handleOpenProfile}
            className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 transition-opacity"
          >
            <Avatar
              src={userAccount?.photoUrl}
              name={userAccount?.displayName || 'User'}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-100 truncate">
                {userAccount?.displayName}
              </p>
              <p className="text-xs text-zinc-500 capitalize truncate">{userAccount?.role}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 text-zinc-400 hover:text-red-400 rounded-lg hover:bg-[#181B20] transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F3F4F6] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="relative z-10 m-3 h-9 w-9 rounded-lg bg-[#121418] border border-[#242830] text-zinc-200 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-[#1F232B] bg-[#0B0D10] sticky top-0 z-30 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#181B20]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-zinc-500 hidden sm:inline whitespace-nowrap">
                {settings.gymName}
              </span>
              <span className="text-zinc-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-white truncate">
                {ROUTE_TITLES[currentRoute]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label="Notifications"
              className="relative p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#181B20] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 text-[10px] font-mono font-semibold text-[#050708] bg-[#22C55E] rounded px-1 leading-tight">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate(primaryCta.route)}
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] transition-colors whitespace-nowrap shrink-0"
            >
              {primaryCta.label}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Profile Modal */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#121418] border border-[#242830] rounded-xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-semibold text-white">Account Profile</h2>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar src={editPhoto} name={editName || 'User'} size="lg" />
                <label className="cursor-pointer px-3 py-1.5 text-xs font-medium bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-[#22C55E]/50">
                  Upload Photo
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Email</label>
                <input
                  type="email"
                  disabled
                  value={userAccount?.email || ''}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12]/60 border border-[#242830] rounded-lg text-zinc-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Phone</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white focus:outline-none focus:border-[#22C55E]"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-zinc-300 bg-[#181B20] border border-[#242830] rounded-lg hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 text-sm font-medium bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
