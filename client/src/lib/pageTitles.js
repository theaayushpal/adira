const titles = {
  login: 'Sign in',
  register: 'Create your account',
  'forgot-password': 'Forgot password',
  terms: 'Terms',
  privacy: 'Privacy Policy',
  onboarding: 'Set up your account',
  dashboard: 'Dashboard',
  period: 'Cycle Tracker',
  symptoms: 'Symptoms',
  insights: 'Insights',
  learn: 'Learn',
  ask: 'Ask ADIRA',
  profile: 'Settings',
};

/** The browser tab title for a page. An article replaces it with its own title once it loads. */
export function pageTitle(pathname) {
  const title = titles[pathname.split('/')[1]];
  return title ? `${title} · ADIRA` : 'ADIRA — Know Your Rhythm';
}
