import { getInitials } from '../utils/formatters';

export default function Avatar({ name, src, size = 'md' }) {
  const sizes = {
    sm: 'h-7 w-7 text-xs',
    md: 'h-9 w-9 text-xs',
    lg: 'h-14 w-14 text-base',
  };

  if (src) {
    return (
      <img
        src={src}
        alt={name || 'User'}
        className={`${sizes[size] || sizes.md} rounded-full object-cover ring-2 ring-white`}
      />
    );
  }

  return (
    <div
      className={`${
        sizes[size] || sizes.md
      } inline-flex items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 ring-2 ring-white shrink-0`}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
}
