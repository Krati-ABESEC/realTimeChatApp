import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Moon, Sun, Bell, BellOff, Volume2, VolumeX } from 'lucide-react';

const SettingsModal = ({ isOpen, onClose }) => {
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });
  const [soundEnabled, setSoundEnabled] = useState(() => {
    return localStorage.getItem('soundEnabled') !== 'false';
  });
  const [browserNotif, setBrowserNotif] = useState(() => {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('soundEnabled', soundEnabled ? 'true' : 'false');
  }, [soundEnabled]);

  if (!isOpen) return null;

  const requestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      toast.error('Browser notifications are not supported on this device.');
      return;
    }
    const result = await Notification.requestPermission();
    setBrowserNotif(result);
    if (result === 'granted') {
      toast.success('Browser notifications enabled!');
    } else {
      toast.error('Notification permission denied.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Dark Mode Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="flex items-center gap-3">
              {darkMode ? (
                <Moon className="h-5 w-5 text-indigo-400" />
              ) : (
                <Sun className="h-5 w-5 text-amber-500" />
              )}
              <div>
                <p className="text-sm font-medium">Dark Mode</p>
                <p className="text-xs text-slate-500">Switch between light and dark theme</p>
              </div>
            </div>
            <button
              onClick={() => setDarkMode((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                darkMode ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  darkMode ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Sound Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="flex items-center gap-3">
              {soundEnabled ? (
                <Volume2 className="h-5 w-5 text-emerald-500" />
              ) : (
                <VolumeX className="h-5 w-5 text-slate-400" />
              )}
              <div>
                <p className="text-sm font-medium">Notification Sound</p>
                <p className="text-xs text-slate-500">Play a chime for incoming messages</p>
              </div>
            </div>
            <button
              onClick={() => setSoundEnabled((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                soundEnabled ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Browser Notifications */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="flex items-center gap-3">
              {browserNotif === 'granted' ? (
                <Bell className="h-5 w-5 text-indigo-500" />
              ) : (
                <BellOff className="h-5 w-5 text-slate-400" />
              )}
              <div>
                <p className="text-sm font-medium">Browser Notifications</p>
                <p className="text-xs text-slate-500">
                  Status: {browserNotif}
                </p>
              </div>
            </div>
            {browserNotif !== 'granted' && browserNotif !== 'unsupported' && (
              <button
                onClick={requestBrowserNotifications}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                Enable
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;