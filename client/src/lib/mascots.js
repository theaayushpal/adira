/** Mirrors MASCOTS and MASCOT_BACKGROUNDS in server/src/config/constants.js. The first of each is the default. */
export const MASCOTS = [
  { name: 'cat-headphones', label: 'Cat with headphones' },
  { name: 'bunny-heart', label: 'Bunny hugging a heart' },
  { name: 'penguin-scarf', label: 'Penguin in a scarf' },
  { name: 'cat-goggles', label: 'Cat with goggles' },
  { name: 'penguin-star', label: 'Sleepy penguin with a star' },
  { name: 'cat-reader', label: 'Cat reading a book' },
  { name: 'bunny-music', label: 'Bunny enjoying music' },
  { name: 'cat-sleepy', label: 'Sleepy cat in a blanket' },
  { name: 'cat-flower', label: 'Cat with a flower' },
  { name: 'penguin-adventure', label: 'Penguin on an adventure' },
  { name: 'bunny-coffee', label: 'Bunny with a warm drink' },
  { name: 'cat-hoodie', label: 'Cat in a cozy hoodie' },
];
export const BACKGROUNDS = [
  { value: 'sky', label: 'Sky' },
  { value: 'lilac', label: 'Lilac' },
  { value: 'night', label: 'Night' },
  { value: 'blush', label: 'Blush' },
];

export const mascotImage = (name) => `/assets/mascots/${name}.webp`;

/** The user's saved mascot, or the default one. */
export const mascotOf = (user) => ({
  name: user.mascot?.name ?? MASCOTS[0].name,
  background: user.mascot?.background ?? BACKGROUNDS[0].value,
});
