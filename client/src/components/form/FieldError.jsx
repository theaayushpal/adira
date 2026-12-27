import Icon from '../Icon.jsx';

export default function FieldError({ id, children }) {
  if (!children) return null;
  return <p className="field-error" id={id}><Icon name="alert" size={16} /><span>{children}</span></p>;
}
