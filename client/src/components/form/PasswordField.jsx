import { useState } from 'react';
import Icon from '../Icon.jsx';
import Field from './Field.jsx';

export default function PasswordField({ label, ...props }) {
  const [visible, setVisible] = useState(false);
  const toggle = (
    <button className="password-toggle" type="button" onClick={() => setVisible((shown) => !shown)}
      aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-controls={props.id}>
      <Icon name={visible ? 'eyeOff' : 'eye'} />
    </button>
  );
  return (
    <Field icon="lock" label={label} type={visible ? 'text' : 'password'} action={toggle}
      autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} />
  );
}
