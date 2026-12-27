const shapes = {
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></>,
  chart: <path d="M6 20v-5M12 20V9M18 20V4" />,
  book: <path d="M12 6.5C10.5 5 8 4.5 3 4.5v13.5c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2V4.5c-5 0-7.5.5-9 2zM12 6.5V20" />,
  people: <><circle cx="12" cy="8" r="3" /><path d="M6.5 19c0-3 2.4-5 5.5-5s5.5 2 5.5 5" /><path d="M5.5 11.5a2.2 2.2 0 1 1 .6-4.3M2 16.5c0-1.6 1-2.7 2.6-3M18.5 11.5a2.2 2.2 0 1 0-.6-4.3M22 16.5c0-1.6-1-2.7-2.6-3" /></>,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2" /></>,
  eye: <><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  eyeOff: <path d="M4 4l16 16M9.8 5.7A10 10 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a17 17 0 0 1-3.2 3.9M6.4 7.5A16.5 16.5 0 0 0 2 12s3.5 6.5 10 6.5c1.7 0 3.2-.4 4.5-1.1M10 10a2.8 2.8 0 0 0 4 4" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};

/** Decorative line icon; pair it with visible text or an aria-label on its parent. */
export default function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>
  );
}
