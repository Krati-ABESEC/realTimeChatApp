import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LogOut, MessageSquare, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import UserAvatar from '../components/UserAvatar';
import ProfileModal from '../components/ProfileModal';
import UserSearch from '../components/UserSearch';
import ConversationItem from '../components/ConversationItem';
import ChatWindow from '../components/ChatWindow';
import { Users } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import GroupChatModal from '../components/GroupChatModal';
import { Settings } from 'lucide-react';
import SettingsModal from '../components/SettingsModal';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const {
    conversations,
    setConversations,
    activeConversation,
    setActiveConversation,
    loadingConversations,
    fetchConversations,
    startConversation,
  } = useChat();

  const [profileOpen, setProfileOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (!socket) return;

    const updatePresence = (userId, isOnline, lastSeen) => {
      const patch = (conv) => ({
        ...conv,
        participants: conv.participants.map((p) =>
          p._id === userId ? { ...p, isOnline, ...(lastSeen && { lastSeen }) } : p
        ),
      });

      setConversations((prev) => prev.map(patch));
      setActiveConversation((prev) => (prev ? patch(prev) : prev));
    };

    const handleOnline = ({ userId }) => updatePresence(userId, true);
    const handleOffline = ({ userId, lastSeen }) =>
      updatePresence(userId, false, lastSeen);

    socket.on('user_online', handleOnline);
    socket.on('user_offline', handleOffline);

    return () => {
      socket.off('user_online', handleOnline);
      socket.off('user_offline', handleOffline);
    };
  }, [socket, setConversations, setActiveConversation]);

  useEffect(() => {
    if (!socket) return;

    const handleNotify = (msg) => {
      const senderId = msg.senderId?._id || msg.senderId;
      if (senderId === user?._id) return;
      if (activeConversation?._id === msg.conversationId) return;

      const senderName = msg.senderId?.fullName || 'New message';
      const preview =
        msg.text || (msg.messageType === 'image' ? 'Sent an image' : 'Sent a file');

      toast(`${senderName}: ${preview}`, { icon: '💬' });

      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        document.hidden
      ) {
        new Notification(senderName, { body: preview });
      }
    };

    socket.on('receive_message', handleNotify);
    return () => socket.off('receive_message', handleNotify);
  }, [socket, user?._id, activeConversation?._id]);

  const handleSelectUser = async (selectedUser) => {
    try {
      await startConversation(selectedUser._id);
      setShowSearch(false);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not start conversation.');
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setActiveConversation(null);
      setConversations([]);
      toast.success('Logged out');
    } catch {
      toast.error('Failed to log out');
    }
  };

  const otherUser =
    activeConversation && !activeConversation.isGroup
      ? activeConversation.participants.find((p) => p._id !== user?._id)
      : null;

  return (
    <div className="h-screen flex bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* LEFT SIDEBAR */}
      <aside className="w-full md:w-80 lg:w-96 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shrink-0">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <MessageSquare className="h-4 w-4" />
            </div>
            <span className="font-semibold text-base tracking-tight">PulseChat</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowSearch((prev) => !prev)}
              title="New chat"
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {showSearch ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setGroupOpen(true)}
              title="New group"
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Users className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              title="Logout"
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>

            <button
              onClick={() => setSettingsOpen(true)}
              title="Settings"
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
            <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* New Chat Search Panel */}
        {showSearch && (
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <UserSearch onSelectUser={handleSelectUser} />
          </div>
        )}

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
          {loadingConversations ? (
            <p className="text-center text-sm text-slate-400 py-8">Loading chats...</p>
          ) : conversations.length === 0 ? (
            <div className="text-center px-6 py-10">
              <p className="text-sm text-slate-500">No conversations yet.</p>
              <button
                onClick={() => setShowSearch(true)}
                className="mt-2 text-sm font-medium text-indigo-600 hover:underline cursor-pointer"
              >
                Start a new chat
              </button>
            </div>
          ) : (
            conversations.map((conv) => (
              <ConversationItem
                key={conv._id}
                conversation={conv}
                currentUserId={user?._id}
                isActive={activeConversation?._id === conv._id}
                onClick={() => setActiveConversation(conv)}
              />
            ))
          )}
        </div>

        {/* Current User Footer */}
        <button
          onClick={() => setProfileOpen(true)}
          className="flex items-center gap-3 px-4 py-3 border-t border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left cursor-pointer"
        >
          <UserAvatar user={user} size="sm" showStatus />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{user?.fullName}</p>
            <p className="text-xs text-slate-500 truncate">@{user?.username}</p>
          </div>
        </button>
      </aside>

      {/* CENTER CHAT AREA */}
      <main className={`${activeConversation ? 'flex' : 'hidden md:flex'} flex-1 flex-col`}>
        {activeConversation ? (
          <ChatWindow
            conversation={activeConversation}
            onBack={() => setActiveConversation(null)}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600">
              <MessageSquare className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold">Welcome to PulseChat</h2>
            <p className="mt-1 text-sm text-slate-500 max-w-xs">
              Select a conversation from the sidebar or click the + button to start a new chat.
            </p>
          </div>
        )}
      </main>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
      <GroupChatModal
        isOpen={groupOpen}
        onClose={() => setGroupOpen(false)}
        onCreated={(group) => {
          setConversations((prev) => [group, ...prev]);
          setActiveConversation(group);
        }}
      />
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

export default Dashboard;