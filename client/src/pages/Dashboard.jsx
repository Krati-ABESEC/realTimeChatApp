import { useState } from 'react';
import toast from 'react-hot-toast';
import { LogOut, MessageSquare, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import UserAvatar from '../components/UserAvatar';
import ProfileModal from '../components/ProfileModal';
import UserSearch from '../components/UserSearch';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out');
    } catch {
      toast.error('Failed to log out');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 md:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top Bar */}
        <header className="flex items-center justify-between rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-3.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <MessageSquare className="h-5 w-5" />
            </div>
            <span className="font-semibold text-lg tracking-tight">PulseChat</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <UserAvatar user={user} size="sm" showStatus />
              <span className="hidden sm:inline">{user?.fullName}</span>
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-3 py-1.5 text-sm font-medium cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Search & Preview Card */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
            <h2 className="text-base font-semibold mb-3">Find People</h2>
            <UserSearch onSelectUser={setSelectedUser} />
          </section>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col items-center justify-center text-center min-h-[220px]">
            {selectedUser ? (
              <>
                <UserAvatar user={selectedUser} size="lg" showStatus />
                <h3 className="mt-3 text-lg font-semibold">{selectedUser.fullName}</h3>
                <p className="text-sm text-slate-500">@{selectedUser.username}</p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  {selectedUser.bio || 'No bio yet.'}
                </p>
              </>
            ) : (
              <div className="text-slate-400 flex flex-col items-center gap-2">
                <UserIcon className="h-8 w-8" />
                <p className="text-sm">Select a user from search to preview their profile</p>
              </div>
            )}
          </section>
        </div>
      </div>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
};

export default Dashboard;