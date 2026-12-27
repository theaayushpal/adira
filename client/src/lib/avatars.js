/** Mirrors AVATAR_IDS in server/src/config/constants.js. The first is the default. */
export const AVATARS = [
  { id: 'high-bun', label: 'High bun' },
  { id: 'auburn-waves', label: 'Auburn waves' },
  { id: 'short-crop', label: 'Short crop and gold earrings' },
  { id: 'cream-hijab', label: 'Cream hijab' },
  { id: 'warm-drink', label: 'Short hair and a warm drink' },
  { id: 'braided-bun', label: 'Braided bun' },
  { id: 'silver-bob', label: 'Silver bob' },
  { id: 'silver-earrings', label: 'Long hair and silver earrings' },
  { id: 'claw-clip', label: 'Blonde hair with a claw clip' },
  { id: 'curls-flower', label: 'Curls with a white flower' },
  { id: 'headphones', label: 'Headphones' },
  { id: 'auburn-book', label: 'Auburn hair, glasses and a book' },
  { id: 'headscarf', label: 'Curls with a headscarf' },
  { id: 'sleek-hair', label: 'Long sleek hair' },
  { id: 'cozy-sweater', label: 'Wavy hair and a cozy sweater' },
  { id: 'silver-waves', label: 'Long silver waves' },
  { id: 'reader', label: 'Reading a book' },
  { id: 'lilac-hijab', label: 'Lilac hijab' },
  { id: 'hair-bow', label: 'Cream hair bow' },
  { id: 'sunglasses-bob', label: 'Bob with sunglasses' },
  { id: 'cap', label: 'Cream cap' },
  { id: 'scrunchie', label: 'Bun with a scrunchie' },
  { id: 'side-braid', label: 'Side braid and glasses' },
  { id: 'lilac-flower', label: 'Long hair with a lilac flower' },
  { id: 'half-up', label: 'Half-up hair' },
];

export const avatarImage = (id) => `/assets/avatars/${id}.webp`;

/** The user's saved avatar, or the default one. */
export const avatarOf = (user) => user.avatarId ?? AVATARS[0].id;
