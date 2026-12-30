import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Users, Loader2, Check } from 'lucide-react';
import api from '../services/api';
import UserAvatar from './UserAvatar';

const GroupChatModal = ({ isOpen, onClose, onCreated }) => {
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [users, setUsers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    api
      .get('/users')
      .then(({ data }) => setUsers(data.users || []))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleUser = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) return toast.error('Group name is required.');
    if (selectedIds.length === 0) return toast.error('Select at least one member.');

    setCreating(true);
    try {
      const { data } = await api.post('/groups', {
        groupName,
        groupDescription,
        memberIds: selectedIds,
      });
      toast.success('Group created!');
      setGroupName('');
      setGroupDescription('');
      setSelectedIds([]);
      onCreated?.(data.conversation);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create group.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-semibold">New Group Chat</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 flex-1 flex flex-col min-h-0">
          <input
            type="text"
            placeholder="Group name"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={groupDescription}
            onChange={(e) => setGroupDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />

          <div className="flex-1 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-60">
            {loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              </div>
            ) : users.length === 0 ? (
              <p className="text-center text-sm text-slate-500 py-6">No users available.</p>
            ) : (
              users.map((u) => {
                const selected = selectedIds.includes(u._id);
                return (
                  <button
                    key={u._id}
                    type="button"
                    onClick={() => toggleUser(u._id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-indigo-50 dark:bg-indigo-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <UserAvatar user={u} size="sm" showStatus />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{u.fullName}</p>
                      <p className="text-xs text-slate-500 truncate">@{u.username}</p>
                    </div>
                    {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2.5 text-sm font-medium cursor-pointer"
          >
            {creating && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Group ({selectedIds.length})
          </button>
        </form>
      </div>
    </div>
  );
};

export default GroupChatModal;