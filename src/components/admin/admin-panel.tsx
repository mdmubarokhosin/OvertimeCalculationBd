'use client';

import React from 'react';
import type { UserProfile, SystemConfig } from '@/lib/database-helpers';
import { subscribeAllUsers } from '@/lib/database-helpers';
import { ADMIN_TABS, type AdminTab } from './admin-tabs';
import { AdminSidebar } from './admin-sidebar';
import { AdminHeader } from './admin-header';
import { DashboardTab } from './dashboard-tab';
import { UsersTab } from './users-tab';
import { OvertimeTab } from './overtime-tab';
import { HolidaysTab } from './holidays-tab';
import { ReportsTab } from './reports-tab';
import { SalarySlipTab } from './salary-slip-tab';
import { ActivityTab } from './activity-tab';
import { SettingsTab } from './settings-tab';

interface AdminPanelProps {
  user: { uid: string };
  profile: UserProfile;
  siteConfig: SystemConfig;
  onLogout: () => void;
  onGoUser: () => void;
}

/**
 * Admin Panel — fully rebuilt with HeroUI v3.
 * Fixed sidebar on laptops/desktops, drawer on phones and
 * tablets. Eight tabs give the admin full control over the whole system.
 */
export function AdminPanel({ user, profile, siteConfig, onLogout, onGoUser }: AdminPanelProps) {
  const [activeTab, setActiveTab] = React.useState<AdminTab>('dashboard');
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [users, setUsers] = React.useState<UserProfile[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Real-time users subscription (auto-refreshes when any profile changes)
  React.useEffect(() => {
    const unsub = subscribeAllUsers((list) => {
      setUsers(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const tab = ADMIN_TABS.find((t) => t.id === activeTab) || ADMIN_TABS[0];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        profile={profile}
        siteConfig={siteConfig}
        collapsed={false}
        onLogout={onLogout}
        onGoUser={onGoUser}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <AdminHeader
          tab={tab}
          onMobileMenuOpen={() => setMobileOpen(true)}
          userCount={users.length}
        />

        <main className="flex-1 p-3 sm:p-4 lg:p-6">
          {activeTab === 'dashboard' && <DashboardTab users={users} loading={loading} onViewUser={() => setActiveTab('overtime')} />}
          {activeTab === 'users' && (
            <UsersTab
              users={users}
              loading={loading}
              currentAdminUid={user.uid}
              currentAdminName={profile.displayName}
            />
          )}
          {activeTab === 'overtime' && (
            <OvertimeTab
              users={users}
              currentAdminUid={user.uid}
              currentAdminName={profile.displayName}
            />
          )}
          {activeTab === 'holidays' && <HolidaysTab />}
          {activeTab === 'reports' && (
            <ReportsTab
              users={users}
              currentAdminUid={user.uid}
              currentAdminName={profile.displayName}
            />
          )}
          {activeTab === 'salary-slip' && <SalarySlipTab users={users} />}
          {activeTab === 'activity' && <ActivityTab />}
          {activeTab === 'settings' && <SettingsTab siteConfig={siteConfig} />}
        </main>
      </div>
    </div>
  );
}
