import { useState } from 'react';
import { avatarImage, avatarOf } from '../lib/avatars.js';

/** The user's illustrated picture, or a plain circle if it can't load. */
export default function Avatar({ user, id = avatarOf(user), className = '' }) {
  const [failed, setFailed] = useState(null); // the picture that could not load
  const src = avatarImage(id);
  return (
    <span className={`avatar ${className}`.trim()} aria-hidden="true">
      {failed !== src && <img src={src} alt="" width="304" height="304" onError={() => setFailed(src)} />}
    </span>
  );
}
