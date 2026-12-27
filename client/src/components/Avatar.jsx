import { useState } from 'react';
import { mascotImage, mascotOf } from '../lib/mascots.js';

/** The user's mascot, or the first letter of their name if the picture can't load. */
export default function Avatar({ user, mascot = mascotOf(user), className = '' }) {
  const [failed, setFailed] = useState(null); // the picture that could not load
  const src = mascotImage(mascot.name);
  const shown = failed !== src;
  return (
    <span className={`avatar ${shown ? `mascot-${mascot.background}` : ''} ${className}`.trim()} aria-hidden="true">
      {shown
        ? <img src={src} alt="" width="320" height="320" onError={() => setFailed(src)} />
        : [...user.name.trim()][0]?.toUpperCase()}
    </span>
  );
}
