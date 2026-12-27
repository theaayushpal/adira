import { NavLink } from 'react-router';
import { mainLinks, supportLinks } from '../lib/memberLinks.js';
import AiBadge from './AiBadge.jsx';
import Icon from './Icon.jsx';

export function MemberLink({ to, label, icon, ai }) {
  return <NavLink className="side-link" to={to}><Icon name={icon} />{label}{ai && <AiBadge />}</NavLink>;
}

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <nav aria-label="Your ADIRA pages">
        {[mainLinks, supportLinks].map((links) => (
          <ul key={links[0].label}>{links.map((link) => <li key={link.label}><MemberLink {...link} /></li>)}</ul>
        ))}
      </nav>
    </aside>
  );
}
