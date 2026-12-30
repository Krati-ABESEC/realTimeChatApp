import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Send,
  ArrowLeft,
  Reply,
  Pencil,
  Trash2,
  X,
  Check,
  CheckCheck,
  Paperclip,
  FileText,
  Download,
  Search,
} from 'lucide-react';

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
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [typingUser, setTypingUser] = useState(null);

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const fileInputRef = useRef(null);

  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const otherUser = conversation.isGroup
    ? null
    : conversation.participants.find((p) => p._id !== user?._id);

  // Initial fetch of latest messages
  useEffect(() => {
    let active = true;
    const fetchMessages = async () => {
      setLoading(true);
      setMessages([]);
      setReplyingTo(null);
      setEditingMessage(null);
      setText('');
      try {
        const { data } = await api.get(`/messages/${conversation._id}?limit=30`);
        if (active) {
          setMessages(data.messages || []);
          setHasMore(Boolean(data.hasMore));
        }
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

  // Mark unread incoming messages as read when viewing conversation
  useEffect(() => {
    if (!messages.length || !user?._id) return;
    const unread = messages.filter(
      (m) =>
        (m.senderId?._id || m.senderId) !== user._id &&
        !m.readBy?.some((id) => (id._id || id) === user._id)
    );
    unread.forEach((m) => {
      api.put(`/messages/${m._id}/read`).catch(() => {});
    });
  }, [messages, user?._id]);

  // Load older messages (pagination)
  const handleLoadOlder = async () => {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const oldest = messages[0].createdAt;
      const { data } = await api.get(
        `/messages/${conversation._id}?limit=30&before=${encodeURIComponent(oldest)}`
      );
      setMessages((prev) => [...(data.messages || []), ...prev]);
      setHasMore(Boolean(data.hasMore));
    } catch {
      toast.error('Could not load older messages.');
    } finally {
      setLoadingOlder(false);
    }
  };

  // Socket.IO room & real-time listeners
  useEffect(() => {
    if (!socket) return;

    socket.emit('join_conversation', conversation._id);

    const handleReceiveMessage = (newMsg) => {
      if (newMsg.conversationId !== conversation._id) return;

      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(newMsg._id))) return prev;
        return [...prev, newMsg];
      });

      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversation._id ? { ...c, lastMessage: newMsg } : c
        )
      );
    };

    const handleMessageUpdated = (updatedMsg) => {
      if (updatedMsg.conversationId !== conversation._id) return;

      setMessages((prev) =>
        prev.map((m) => (m._id === updatedMsg._id ? updatedMsg : m))
      );

      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversation._id && c.lastMessage?._id === updatedMsg._id
            ? { ...c, lastMessage: updatedMsg }
            : c
        )
      );
    };

    const handleMessageRead = ({ conversationId, messageId, userId }) => {
      if (conversationId !== conversation._id) return;
      setMessages((prev) =>
        prev.map((m) => {
          if (m._id !== messageId) return m;
          const already = m.readBy?.some((id) => (id._id || id) === userId);
          if (already) return m;
          return { ...m, readBy: [...(m.readBy || []), userId] };
        })
      );
    };

    const handleTyping = ({ conversationId, fullName }) => {
      if (conversationId === conversation._id) setTypingUser(fullName);
    };

    const handleStopTyping = ({ conversationId }) => {
      if (conversationId === conversation._id) setTypingUser(null);
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('message_updated', handleMessageUpdated);
    socket.on('message_read', handleMessageRead);
    socket.on('user_typing', handleTyping);
    socket.on('user_stopped_typing', handleStopTyping);

    return () => {
      socket.emit('leave_conversation', conversation._id);
      socket.off('receive_message', handleReceiveMessage);
      socket.off('message_updated', handleMessageUpdated);
      socket.off('message_read', handleMessageRead);
      socket.off('user_typing', handleTyping);
      socket.off('user_stopped_typing', handleStopTyping);
    };
  }, [socket, conversation._id, setConversations]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (!loadingOlder) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, typingUser, loadingOlder]);

  useEffect(() => {
    if (!searchOpen || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get(
          `/search/messages?q=${encodeURIComponent(searchQuery.trim())}&conversationId=${conversation._id}`
        );
        setSearchResults(data.messages || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchOpen, searchQuery, conversation._id]);

  const handleInputChange = (e) => {
    setText(e.target.value);
    if (!socket) return;

    socket.emit('typing_start', conversation._id);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing_stop', conversation._id);
    }, 1200);
  };

  const handleStartEdit = (msg) => {
    setReplyingTo(null);
    setEditingMessage(msg);
    setText(msg.text);
  };

  const handleDelete = async (msg) => {
    try {
      const { data } = await api.delete(`/messages/${msg._id}`);
      setMessages((prev) => prev.map((m) => (m._id === msg._id ? data.message : m)));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete message.');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be under 10 MB.');
      return;
    }
    setSelectedFile(file);
    if (file.type.startsWith('image/')) {
      setFilePreview(URL.createObjectURL(file));
    } else {
      setFilePreview(null);
    }
  };

  const clearSelectedFile = () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setSelectedFile(null);
    setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && !selectedFile) return;

    socket?.emit('typing_stop', conversation._id);

    // Edit flow (text only)
    if (editingMessage) {
      try {
        const { data } = await api.put(`/messages/${editingMessage._id}`, {
          text: trimmed,
        });
        setMessages((prev) =>
          prev.map((m) => (m._id === editingMessage._id ? data.message : m))
        );
        setEditingMessage(null);
        setText('');
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to edit message.');
      }
      return;
    }

    // New message flow (supports optional file/image)
    const replyId = replyingTo?._id || null;
    const fileToSend = selectedFile;

    setText('');
    setReplyingTo(null);
    clearSelectedFile();
    if (fileToSend) setUploading(true);

    try {
      let data;
      if (fileToSend) {
        const formData = new FormData();
        formData.append('file', fileToSend);
        if (trimmed) formData.append('text', trimmed);
        if (replyId) formData.append('replyTo', replyId);

        const res = await api.post(`/messages/${conversation._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        data = res.data;
      } else {
        const res = await api.post(`/messages/${conversation._id}`, {
          text: trimmed,
          replyTo: replyId,
        });
        data = res.data;
      }

      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(data.message._id))) return prev;
        return [...prev, data.message];
      });

      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversation._id ? { ...c, lastMessage: data.message } : c
        )
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send message.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col h-full bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-4 md:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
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
            <p className="text-xs text-slate-500 truncate">
              {typingUser
                ? `${typingUser} is typing...`
                : conversation.isGroup
                ? `${conversation.participants.length} members`
                : otherUser?.isOnline
                ? 'Online'
                : otherUser?.lastSeen
                ? `Last seen ${new Date(otherUser.lastSeen).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : `@${otherUser?.username}`}
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setSearchOpen((prev) => !prev);
            setSearchQuery('');
            setSearchResults([]);
          }}
          title="Search messages"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
        </button>
      </header>

      {/* Collapsible Search Bar */}
      {searchOpen && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 space-y-2">
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search in this conversation..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
          />
          {searching && <p className="text-xs text-slate-400">Searching...</p>}
          {!searching && searchQuery.trim() && searchResults.length === 0 && (
            <p className="text-xs text-slate-400">No matching messages found.</p>
          )}
          {!searching && searchResults.length > 0 && (
            <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              {searchResults.map((res) => (
                <div key={res._id} className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/40">
                  <div className="flex justify-between gap-2 text-slate-500 mb-0.5">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {res.senderId?.fullName || 'User'}
                    </span>
                    <span>
                      {new Date(res.createdAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <p className="truncate">{res.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-3">
        {hasMore && (
          <div className="flex justify-center">
            <button
              onClick={handleLoadOlder}
              disabled={loadingOlder}
              className="rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {loadingOlder ? 'Loading...' : 'Load older messages'}
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-center text-sm text-slate-400 py-8">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-8">
            No messages yet. Say hello!
          </p>
        ) : (
          messages.map((msg) => {
            const isMine = (msg.senderId?._id || msg.senderId) === user?._id;
            const isReadByOther = msg.readBy?.some(
              (id) => (id._id || id) !== user?._id
            );
            const time = new Date(msg.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={msg._id}
                className={`group flex items-end gap-1.5 ${
                  isMine ? 'justify-end' : 'justify-start'
                }`}
              >
                {/* Hover actions for own messages */}
                {!msg.isDeleted && isMine && (
                  <div className="hidden group-hover:flex items-center gap-0.5 text-slate-400">
                    <button
                      onClick={() => setReplyingTo(msg)}
                      title="Reply"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Reply className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleStartEdit(msg)}
                      title="Edit"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(msg)}
                      title="Delete"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                    isMine
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {/* Quoted Reply */}
                  {msg.replyTo && !msg.isDeleted && (
                    <div
                      className={`mb-1.5 rounded-lg border-l-2 px-2.5 py-1 text-xs ${
                        isMine
                          ? 'bg-indigo-700/60 border-indigo-300 text-indigo-100'
                          : 'bg-slate-100 dark:bg-slate-900/60 border-indigo-500 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="font-semibold block">
                        {msg.replyTo.senderId?.fullName || 'User'}
                      </span>
                      <span className="truncate block">
                        {msg.replyTo.isDeleted
                          ? 'Deleted message'
                          : msg.replyTo.text}
                      </span>
                    </div>
                  )}

                  {conversation.isGroup && !isMine && !msg.isDeleted && (
                    <span className="block text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mb-0.5">
                      {msg.senderId?.fullName || 'User'}
                    </span>
                  )}

                  {/* Message Content */}
                  {msg.isDeleted ? (
                    <p className="italic opacity-70">This message was deleted</p>
                  ) : (
                    <>
                      {msg.messageType === 'image' && msg.attachment?.url && (
                        <a
                          href={msg.attachment.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block mb-1.5"
                        >
                          <img
                            src={msg.attachment.url}
                            alt={msg.attachment.filename || 'Image'}
                            className="max-h-60 w-auto rounded-xl object-cover"
                          />
                        </a>
                        
                      )}

                      {msg.messageType === 'file' && msg.attachment?.url && (
                        <a
                          href={msg.attachment.url}
                          target="_blank"
                          rel="noreferrer"
                          download={msg.attachment.filename}
                          className={`mb-1.5 flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${
                            isMine
                              ? 'bg-indigo-700/60 text-white hover:bg-indigo-700'
                              : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          <FileText className="h-4 w-4 shrink-0" />
                          <span className="truncate max-w-[160px]">
                            {msg.attachment.filename || 'Download file'}
                          </span>
                          <Download className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      )}

                      {msg.text && (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      )}
                    </>
                  )}

                  {/* Meta: time, edited, read receipts */}
                  <div
                    className={`flex items-center justify-end gap-1 text-[10px] mt-1 ${
                      isMine ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {msg.isEdited && !msg.isDeleted && <span>(edited)</span>}
                    <span>{time}</span>
                    {isMine &&
                      !msg.isDeleted &&
                      (isReadByOther ? (
                        <CheckCheck className="h-3.5 w-3.5 text-sky-300" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      ))}
                  </div>
                </div>

                {/* Reply action for received messages */}
                {!msg.isDeleted && !isMine && (
                  <button
                    onClick={() => setReplyingTo(msg)}
                    title="Reply"
                    className="hidden group-hover:flex p-1 rounded text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Reply className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Reply / Edit Banner */}
      {(replyingTo || editingMessage) && (
        <div className="flex items-center justify-between gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-950/40 border-t border-indigo-200 dark:border-indigo-900 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {editingMessage
                ? 'Editing message'
                : `Replying to ${replyingTo.senderId?.fullName || 'User'}`}
            </span>
            <p className="truncate text-slate-600 dark:text-slate-300">
              {editingMessage ? editingMessage.text : replyingTo.text}
            </p>
          </div>
          <button
            onClick={() => {
              setReplyingTo(null);
              setEditingMessage(null);
              setText('');
            }}
            className="p-1 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* File Preview Bar */}
      {selectedFile && (
        <div className="flex items-center justify-between gap-3 px-4 py-2 bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2.5 min-w-0">
            {filePreview ? (
              <img
                src={filePreview}
                alt="Preview"
                className="h-10 w-10 rounded-lg object-cover border border-slate-300 dark:border-slate-600"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-600">
                <FileText className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium truncate">{selectedFile.name}</p>
              <p className="text-[11px] text-slate-500">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearSelectedFile}
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf,.txt,.doc,.docx,.zip"
          onChange={handleFileChange}
          className="hidden"
        />
        {!editingMessage && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach file or image"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Paperclip className="h-5 w-5" />
          </button>
        )}
        <input
          type="text"
          value={text}
          onChange={handleInputChange}
          placeholder={editingMessage ? 'Edit your message...' : 'Type a message...'}
          className="flex-1 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={uploading || (!text.trim() && !selectedFile)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800"
      >
        <input
          type="text"
          value={text}
          onChange={handleInputChange}
          placeholder={editingMessage ? 'Edit your message...' : 'Type a message...'}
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