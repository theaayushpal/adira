/** Signed-in navigation. Items without `to` have no page yet and are shown as "Soon"; `ai` adds the AI badge. */
export const mainLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: 'home' },
  { to: '/period', label: 'Cycle Tracker', icon: 'calendar' },
  { to: '/symptoms', label: 'Symptoms', icon: 'pulse' },
  { label: 'Insights', icon: 'chart' },
  { to: '/learn', label: 'ADIRA Learn', icon: 'book' },
  { to: '/ask', label: 'Ask ADIRA', icon: 'sparkle', ai: true },
];

export const supportLinks = [
  { to: '/profile', label: 'Settings', icon: 'gear' },
];
