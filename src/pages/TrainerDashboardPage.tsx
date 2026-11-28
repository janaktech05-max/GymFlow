import React, { useMemo, useState } from 'react';
import { CalendarCheck, CheckCircle2, Dumbbell, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { Avatar, EmptyState, KpiCard, StatusIndicator } from '../components/UiPrimitives';
import { nowTimeFormatted, todayIsoDate } from '../lib/utils';
import type { PageRoute } from '../types/gym';

export function TrainerDashboardPage({
  onNavigate,
  onSelectMember,
}: {
  onNavigate: (route: PageRoute) => void;
  onSelectMember: (memberId: string) => void;
}) {
  const { userAccount } = useAuth();
  const {
    members,
    trainers,
    trainerSessions,
    workouts,
    saveTrainerSession,
    updateTrainerSessionStatus,
  } = useGymData();

  const [loggingShift, setLoggingShift] = useState(false);
  const today = todayIsoDate();

  const myTrainer = useMemo(() => {
    if (!userAccount) return trainers[0];
    return (
      trainers.find((t) => t.email.toLowerCase() === userAccount.email.toLowerCase()) ||
      trainers[0]
    );
  }, [trainers, userAccount]);

  const mySessions = useMemo(
    () =>
      myTrainer
        ? trainerSessions.filter((s) => s.trainerId === myTrainer.id)
        : trainerSessions,
    [trainerSessions, myTrainer]
  );

  const todaySessions = mySessions.filter((s) => s.sessionDate === today);

  const handleClockShift = async () => {
    if (!myTrainer) return;
    setLoggingShift(true);
    try {
      await saveTrainerSession({
        trainerId: myTrainer.id,
        sessionDate: today,
        startTime: nowTimeFormatted(),
        sessionType: 'shift_attendance',
        status: 'completed',
        notes: 'Trainer floor shift logged',
      });
    } finally {
      setLoggingShift(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar
            src={myTrainer?.photoUrl || '/src/assets/images/avatar_head_trainer_1795850784953.jpg'}
            name={myTrainer?.fullName || userAccount?.displayName || 'Trainer'}
            size="lg"
          />
          <div>
            <h2 className="text-xl font-display font-bold text-white">
              Welcome, {myTrainer?.fullName || userAccount?.displayName}
            </h2>
            <p className="text-sm text-zinc-400">
              {myTrainer
                ? `${myTrainer.specialization} · Shift ${myTrainer.workingHours}`
                : 'Coach Operations & Assigned Athletes'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {myTrainer && (
            <button
              type="button"
              onClick={handleClockShift}
              disabled={loggingShift}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#121418] border border-[#242830] text-zinc-200 rounded-lg hover:border-[#22C55E]/50 whitespace-nowrap shrink-0"
            >
              <CalendarCheck className="w-4 h-4 text-[#4ADE80]" />
              {loggingShift ? 'Logging...' : 'Log Shift Attendance'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('workouts')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] whitespace-nowrap shrink-0"
          >
            <Dumbbell className="w-4 h-4" />
            Create Workout Plan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Assigned Members"
          value={members.length}
          subtext="Active coaching roster"
          accent
          onClick={() => onNavigate('members')}
        />
        <KpiCard
          label="Today's Sessions"
          value={todaySessions.length}
          subtext={`Scheduled for ${today}`}
          onClick={() => onNavigate('trainers')}
        />
        <KpiCard
          label="Active Workout Plans"
          value={workouts.filter((w) => w.status === 'active').length}
          subtext="Assigned routines"
          onClick={() => onNavigate('workouts')}
        />
        <KpiCard
          label="Completed PT Sessions"
          value={mySessions.filter((s) => s.status === 'completed').length}
          subtext="All-time logged"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assigned Members */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-white">Assigned Members</h3>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="text-xs text-[#4ADE80] hover:underline"
            >
              View Directory
            </button>
          </div>
          {members.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No assigned members"
              description="Members assigned to your coaching profile will appear here."
            />
          ) : (
            <div className="divide-y divide-[#1F232B]">
              {members.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMember(m.id)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#161920] -mx-2 px-2 rounded-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={m.photoUrl} name={m.fullName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{m.fullName}</p>
                      <p className="text-xs text-zinc-400 truncate">
                        {m.memberCode} · {m.planName}
                      </p>
                    </div>
                  </div>
                  <StatusIndicator status={m.status} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming & Today's Training Sessions */}
        <div className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-white">Training Schedule</h3>
            <button
              type="button"
              onClick={() => onNavigate('diet-plans')}
              className="text-xs text-[#4ADE80] hover:underline"
            >
              Manage Diet Plans
            </button>
          </div>
          {mySessions.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No sessions scheduled"
              description="Log shift attendance or schedule personal training sessions from Trainers."
            />
          ) : (
            <div className="divide-y divide-[#1F232B]">
              {mySessions.slice(0, 6).map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {s.memberName || 'Floor Shift Attendance'}
                    </p>
                    <p className="text-xs text-zinc-400 font-mono">
                      {s.sessionDate} · {s.startTime}
                      {s.endTime ? ` - ${s.endTime}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusIndicator status={s.status} />
                    {s.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => updateTrainerSessionStatus(s.id, 'completed')}
                        title="Mark completed"
                        className="p-1.5 rounded-lg bg-[#181B20] border border-[#242830] text-[#4ADE80] hover:border-[#22C55E]"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
