import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { useCycle } from '../context/CycleContext.jsx';
import { reminderText } from '../lib/cycle.js';
import { mainLinks, supportLinks } from '../lib/memberLinks.js';
import useDismiss from '../lib/useDismiss.js';
import { isAuthPath } from '../lib/authPaths.js';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';
import Popover from './Popover.jsx';
import { MemberLink } from './Sidebar.jsx';

const visitorLinks = [
  { href: '/#period-tracking', label: 'Tracker' },
  { href: '/#daily-logs', label: 'Symptoms' },
  { href: '/#learn', label: 'Learn' },
  { href: '/#community', label: 'Community' },
];
const memberLinks = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/profile', label: 'Settings' },
];
/** On small screens the header menu replaces the sidebar, with the same pages in the same order. */
const smallScreenLinks = [...mainLinks, ...supportLinks];

function Bell({ preferences }) {
  const { predictions } = useCycle();
  const reminder = reminderText(predictions, preferences);
  return (
    <Popover label={reminder ? 'Notifications, 1 new' : 'Notifications'}
      trigger={<><Icon name="bell" size={22} />{reminder && <span className="bell-dot" />}</>}>
      <p>{reminder ?? 'No reminders right now.'}</p>
    </Popover>
  );
}

function linksFor(user) {
  if (!user) return visitorLinks;
  return user.profile?.onboardingDone ? memberLinks : []; // nowhere else to go during setup
}

export default function SiteHeader() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef(null);
  const toggleRef = useRef(null);
  const links = linksFor(user);
  const isMember = links === memberLinks;
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => { setMenuOpen(false); }, [location]);

  useDismiss(menuOpen, setMenuOpen, navRef, toggleRef);

  async function handleSignOut() {
    setPending(true);
    setNotice('');
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      setNotice('Could not confirm sign out. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <header className="site-header">
      <nav aria-label="Main navigation" ref={navRef}>
        <Link to="/" className="logo" aria-label="ADIRA home">
          <Logo />
        </Link>
        {links.length > 0 && (
          <>
            <button className="nav-toggle" type="button" ref={toggleRef} aria-expanded={menuOpen}
              aria-controls="main-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((open) => !open)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
              </svg>
            </button>
            <ul className={menuOpen ? 'nav-links nav-links-open' : 'nav-links'} id="main-menu">
              {links.map(({ href, to, label }) => (
                <li key={label} className={isMember ? 'wide-only' : undefined}>
                  {to ? <NavLink to={to}>{label}</NavLink>
                    : <a href={href} onClick={() => setMenuOpen(false)}>{label}</a>}
                </li>
              ))}
              {isMember && smallScreenLinks.map((link) => <li key={`menu-${link.label}`} className="menu-only"><MemberLink {...link} /></li>)}
            </ul>
          </>
        )}
        {user ? (
          <div className="nav-user">
            {isMember && <Bell preferences={user.preferences} />}
            <Popover className="account-menu" label="Your account" trigger={<Avatar user={user} />}>
              <p><strong>{user.name}</strong><span>{user.email}</span></p>
              {isMember && <Link to="/profile">Settings</Link>}
              <button type="button" onClick={handleSignOut} disabled={pending}>{pending ? 'Signing out…' : 'Sign out'}</button>
            </Popover>
          </div>
        ) : isAuthPath(location.pathname) ? (
          <div className="nav-auth">
            <Link className="nav-cta" to="/login" state={location.state}>Log in</Link>
            <Link className="nav-cta nav-cta-solid" to="/register" state={location.state}>Sign up</Link>
          </div>
        ) : <Link className="nav-cta" to="/login">Sign in</Link>}
      </nav>
      {notice && <p className="nav-notice" role="alert">{notice}</p>}
    </header>
  );
}
