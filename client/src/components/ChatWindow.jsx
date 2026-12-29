import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Send, ArrowLeft } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useChat } from '../context/ChatContext';
import UserAvatar from './UserAvatar';

const ChatWindow = ({ conversation, onBack }) => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { setConversations } = useChat();

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [typingUser, setTypingUser] = useState(null);

  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const otherUser = conversation.isGroup
    ? null
    : conversation.participants.find((p) => p._id !== user?._id);

  // Fetch message history
  useEffect(() => {
    let active = true;
    const fetchMessages = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/messages/${conversation._id}`);
        if (active) setMessages(data.messages || []);
      } catch {
        toast.error('Failed to load messages.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchMessages();
    return () => {
      active = false;
    };
  }, [conversation._id]);

  // Join Socket.IO room & listen for real-time events
  useEffect(() => {
    if (!socket) return;

    socket.emit('join_conversation', conversation._id);

    const handleReceiveMessage = (newMsg) => {
      if (newMsg.conversationId !== conversation._id) return;

      setMessages((prev) => {
        if (prev.some((m) => m._id === newMsg._id)) return prev;
        return [...prev, newMsg];
      });

      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversation._id ? { ...c, lastMessage: newMsg } : c
        )
      );
    };

    const handleTyping = ({ conversationId, fullName }) => {
      if (conversationId === conversation._id) setTypingUser(fullName);
    };

    const handleStopTyping = ({ conversationId }) => {
      if (conversationId === conversation._id) setTypingUser(null);
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('user_typing', handleTyping);
    socket.on('user_stopped_typing', handleStopTyping);

    return () => {
      socket.emit('leave_conversation', conversation._id);
      socket.off('receive_message', handleReceiveMessage);
      socket.off('user_typing', handleTyping);
      socket.off('user_stopped_typing', handleStopTyping);
    };
  }, [socket, conversation._id, setConversations]);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUser]);

  const handleInputChange = (e) => {
    setText(e.target.value);
    if (!socket) return;

    socket.emit('typing_start', conversation._id);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing_stop', conversation._id);
    }, 1200);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setText('');
    socket?.emit('typing_stop', conversation._id);

    try {
      const { data } = await api.post(`/messages/${conversation._id}`, {
        text: trimmed,
      });

      setMessages((prev) => {
        if (prev.some((m) => m._id === data.message._id)) return prev;
        return [...prev, data.message];
      });

      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversation._id ? { ...c, lastMessage: data.message } : c
        )
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send message.');
    }
  };

  return (
    <div className="flex flex-1 flex-col h-full bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="flex items-center gap-3 px-4 md:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={onBack}
          className="md:hidden rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <UserAvatar
          user={conversation.isGroup ? { fullName: conversation.groupName } : otherUser}
          size="md"
          showStatus={!conversation.isGroup}
        />
        <div className="min-w-0">
          <h2 className="text-sm font-semibold truncate">
            {conversation.isGroup ? conversation.groupName : otherUser?.fullName}
          </h2>
          <p className="text-xs text-slate-500">
            {typingUser
              ? `${typingUser} is typing...`
              : conversation.isGroup
              ? `${conversation.participants.length} members`
              : otherUser?.isOnline
              ? 'Online'
              : `@${otherUser?.username}`}
          </p>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-3">
        {loading ? (
          <p className="text-center text-sm text-slate-400 py-8">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-8">
            No messages yet. Say hello!
          </p>
        ) : (
          messages.map((msg) => {
            const isMine =
              (msg.senderId?._id || msg.senderId) === user?._id;
            const time = new Date(msg.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={msg._id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                    isMine
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  <span
                    className={`block text-[10px] mt-1 text-right ${
                      isMine ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {time}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800"
      >
        <input
          type="text"
          value={text}
          onChange={handleInputChange}
          placeholder="Type a message..."
          className="flex-1 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};

export default ChatWindow;