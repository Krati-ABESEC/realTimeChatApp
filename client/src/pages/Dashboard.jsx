import toast from 'react-hot-toast';
import { LogOut, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Dashboard = () => {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out');
    } catch {
      toast.error('Failed to log out');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <MessageSquare className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold">Welcome, {user?.fullName}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          @{user?.username} · {user?.email}
        </p>

        <button
          onClick={handleLogout}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 text-sm font-medium transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </button>
      </div>
    </div>
  );
};

export default Dashboard;