import { avatarUrl } from '@/services/api';

// The person's photo, or the first letter of what they are called.
export default function Avatar({ user, size = 'thumb', className = 'size-9' }) {
  return user.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={avatarUrl(user.avatar, size)} alt="" className={`${className} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`${className} grid shrink-0 place-items-center rounded-full bg-sun font-display uppercase text-on-sun`} aria-hidden="true">
      {(user.displayName ?? user.username ?? user.email)[0]}
    </span>
  );
}
