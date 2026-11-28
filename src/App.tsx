import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GymDataProvider } from './context/GymDataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage';
import { TrainerDashboardPage } from './pages/TrainerDashboardPage';
import { MemberDashboardPage } from './pages/MemberDashboardPage';
import { MembersPage } from './pages/MembersPage';
import { AddMemberPage } from './pages/AddMemberPage';
import { MemberProfilePage } from './pages/MemberProfilePage';
import { MembershipPlansPage } from './pages/MembershipPlansPage';
import { AttendancePage } from './pages/AttendancePage';
import { QrScannerPage } from './pages/QrScannerPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { TrainersPage } from './pages/TrainersPage';
import { WorkoutsPage } from './pages/WorkoutsPage';
import { DietPlansPage } from './pages/DietPlansPage';
import { FitnessProgressPage } from './pages/FitnessProgressPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import type { PageRoute } from './types/gym';

function AppRouter() {
  const { firebaseUser, userAccount, authLoading, needsEmailVerification, activeViewRole } = useAuth();
  const [route, setRoute] = useState<PageRoute>('dashboard');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  useEffect(() => {
    if (userAccount) {
      if (userAccount.role === 'owner') setRoute('dashboard');
      if (userAccount.role === 'trainer') setRoute('trainer-dashboard');
      if (userAccount.role === 'member') setRoute('member-dashboard');
    }
  }, [userAccount?.uid, userAccount?.role]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#090A0C] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/src/assets/images/gym_brand_emblem_1795850783302.jpg"
            alt="IronGrid"
            className="w-12 h-12 rounded-xl border border-[#242830] animate-pulse"
          />
          <p className="text-xs font-mono text-zinc-400">Initializing IronGrid Workspace...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || needsEmailVerification || !userAccount) {
    return <AuthPage />;
  }

  const navigateSafe = (next: PageRoute) => {
    // Enforce RBAC route access
    if (activeViewRole === 'member') {
      const allowed: PageRoute[] = [
        'member-dashboard',
        'attendance',
        'payments',
        'workouts',
        'diet-plans',
        'progress',
        'notifications',
      ];
      setRoute(allowed.includes(next) ? next : 'member-dashboard');
      return;
    }
    if (activeViewRole === 'trainer') {
      const allowed: PageRoute[] = [
        'trainer-dashboard',
        'members',
        'member-profile',
        'attendance',
        'qr-scanner',
        'workouts',
        'diet-plans',
        'progress',
        'notifications',
      ];
      setRoute(allowed.includes(next) ? next : 'trainer-dashboard');
      return;
    }
    setRoute(next);
  };

  const handleViewMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    navigateSafe('member-profile');
  };

  const handleEditMember = (memberId: string) => {
    setEditingMemberId(memberId);
    navigateSafe('add-member');
  };

  return (
    <Layout currentRoute={route} onNavigate={navigateSafe}>
      {route === 'dashboard' && (
        <OwnerDashboardPage
          onNavigate={navigateSafe}
          onSelectMember={handleViewMember}
        />
      )}
      {route === 'trainer-dashboard' && (
        <TrainerDashboardPage
          onNavigate={navigateSafe}
          onSelectMember={handleViewMember}
        />
      )}
      {route === 'member-dashboard' && (
        <MemberDashboardPage onNavigate={navigateSafe} />
      )}
      {route === 'members' && (
        <MembersPage
          onAddMember={() => {
            setEditingMemberId(null);
            navigateSafe('add-member');
          }}
          onEditMember={handleEditMember}
          onViewProfile={handleViewMember}
        />
      )}
      {route === 'add-member' && (
        <AddMemberPage
          editingMemberId={editingMemberId}
          onDone={(id) => {
            setEditingMemberId(null);
            setSelectedMemberId(id);
            navigateSafe('member-profile');
          }}
          onCancel={() => {
            setEditingMemberId(null);
            navigateSafe('members');
          }}
        />
      )}
      {route === 'member-profile' && (
        <MemberProfilePage
          memberId={selectedMemberId}
          onBack={() => navigateSafe('members')}
          onEdit={handleEditMember}
        />
      )}
      {route === 'plans' && (
        <MembershipPlansPage onSelectMember={handleViewMember} />
      )}
      {route === 'attendance' && (
        <AttendancePage onOpenQrScanner={() => navigateSafe('qr-scanner')} />
      )}
      {route === 'qr-scanner' && <QrScannerPage />}
      {route === 'payments' && <PaymentsPage />}
      {route === 'trainers' && <TrainersPage />}
      {route === 'workouts' && <WorkoutsPage />}
      {route === 'diet-plans' && <DietPlansPage />}
      {route === 'progress' && <FitnessProgressPage />}
      {route === 'notifications' && <NotificationsPage />}
      {route === 'reports' && <ReportsPage />}
      {route === 'settings' && <SettingsPage />}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <GymDataProvider>
            <AppRouter />
          </GymDataProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
