/** Signed-in navigation. Items without `to` have no page yet and are shown as "Soon". */
export const mainLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: 'home' },
  { to: '/period', label: 'Cycle Tracker', icon: 'calendar' },
  { to: '/symptoms', label: 'Symptoms', icon: 'pulse' },
  { label: 'Insights', icon: 'chart' },
  { label: 'Learn', icon: 'book' },
  { label: 'Bookmarks', icon: 'bookmark' },
];

export const supportLinks = [
  { to: '/profile', label: 'Settings', icon: 'gear' },
  { label: 'Help & Support', icon: 'help' },
];
