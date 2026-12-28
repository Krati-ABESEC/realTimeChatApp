const UserAvatar = ({ user, size = 'md', showStatus = false }) => {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-16 w-16 text-xl',
  };

  const dotSizes = {
    sm: 'h-2.5 w-2.5',
    md: 'h-3 w-3',
    lg: 'h-4 w-4',
  };

  const initials = (user?.fullName || user?.username || '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="relative inline-flex shrink-0">
      {user?.profilePicture ? (
        <img
          src={user.profilePicture}
          alt={user.fullName || user.username}
          className={`${sizes[size]} rounded-full object-cover border border-slate-200 dark:border-slate-700`}
        />
      ) : (
        <div
          className={`${sizes[size]} rounded-full bg-indigo-600 text-white font-semibold flex items-center justify-center`}
        >
          {initials}
        </div>
      )}

      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 block ${dotSizes[size]} rounded-full ring-2 ring-white dark:ring-slate-900 ${
            user?.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
          }`}
        />
      )}
    </div>
  );
};

export default UserAvatar;