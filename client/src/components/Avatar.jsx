import { useState } from 'react';

/** The Google picture when there is one, otherwise the first letter of the name. */
export default function Avatar({ user, className = '' }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`avatar ${className}`.trim()} aria-hidden="true">
      {user.avatar && !failed
        ? <img src={user.avatar} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        : [...user.name.trim()][0]?.toUpperCase()}
    </span>
  );
}
