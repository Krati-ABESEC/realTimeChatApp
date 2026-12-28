import { useEffect, useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import api from '../services/api';
import UserAvatar from './UserAvatar';

const UserSearch = ({ onSelectUser }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/users/search?q=${encodeURIComponent(trimmed)}`);
        setResults(data.users || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search users by name or username..."
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm outline-none focus:border-indigo-500"
        />
      </div>

      {loading && (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        </div>
      )}

      {!loading && query.trim() && results.length === 0 && (
        <p className="text-center text-sm text-slate-500 py-4">No users found.</p>
      )}

      {!loading && results.length > 0 && (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {results.map((u) => (
            <li key={u._id}>
              <button
                onClick={() => onSelectUser?.(u)}
                className="w-full flex items-center gap-3 p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <UserAvatar user={u} size="md" showStatus />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{u.fullName}</p>
                  <p className="text-xs text-slate-500 truncate">@{u.username}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default UserSearch;