import UserAvatar from './UserAvatar';

const ConversationItem = ({ conversation, currentUserId, isActive, onClick }) => {
  const otherUser = conversation.isGroup
    ? null
    : conversation.participants.find((p) => p._id !== currentUserId);

  const title = conversation.isGroup
    ? conversation.groupName
    : otherUser?.fullName || 'Unknown User';

  const avatarUser = conversation.isGroup
    ? { fullName: conversation.groupName, profilePicture: conversation.groupImage }
    : otherUser;

  const lastMsg = conversation.lastMessage;
  const preview = lastMsg
    ? lastMsg.isDeleted
      ? 'This message was deleted'
      : lastMsg.text || (lastMsg.messageType === 'image' ? '📷 Photo' : '📎 File')
    : 'No messages yet';

  const time = lastMsg?.createdAt
    ? new Date(lastMsg.createdAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
        isActive
          ? 'bg-indigo-50 dark:bg-indigo-950/40 border-r-2 border-indigo-600'
          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
      }`}
    >
      <UserAvatar user={avatarUser} size="md" showStatus={!conversation.isGroup} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold truncate">{title}</p>
          {time && <span className="text-[11px] text-slate-400 shrink-0">{time}</span>}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
          {preview}
        </p>
      </div>
    </button>
  );
};

export default ConversationItem;