import heroIllustration from '../assets/hero-illustration.jpg';
import { Link } from 'react-router';
import AiBadge from '../components/AiBadge.jsx';
import Icon from '../components/Icon.jsx';
import TryDemo from '../components/TryDemo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const features = [
  { id: 'period-tracking', title: 'Period tracking', description: 'Predicted period, ovulation and fertile window.', icon: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></> },
  { id: 'daily-logs', title: 'Daily logs', description: 'Symptoms, mood, sleep, water and exercise.', icon: <path d="M3 12h4l3-8 4 16 3-8h4"/> },
  { id: 'learn', title: 'Learn', description: 'Articles and Myths vs Reality, with sources.', icon: <><path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/></> },
  { id: 'ask-adira', title: 'Ask ADIRA', ai: true, description: 'Simple answers to questions about periods and wellness.' },
];

function FeatureCard({ feature }) {
  return (
    <article className="trust-card" id={feature.id}>
      <span className="tc-icon" aria-hidden="true">
        {feature.ai ? <Icon name="sparkle" size={18} />
          : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{feature.icon}</svg>}
      </span>
      <div><h2 className="tc-title">{feature.title}{feature.ai && <> <AiBadge /></>}</h2><p className="tc-sub">{feature.description}</p></div>
    </article>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  return (
    <section className="hero">
      <div className="hero-left">
        <h1>Understand your cycle and wellbeing</h1>
        <p className="hero-desc">Track your period, mood and symptoms, and see your own patterns. Read clear articles, and ask ADIRA AI your questions.</p>
        <div className="cta-row"><Link className="btn-primary" to={user ? '/dashboard' : '/register'}>{user ? 'Your ADIRA space' : 'Sign up'}</Link>{!user && <TryDemo />}</div>
        <div className="trust-grid" aria-label="ADIRA features">
          {features.map((feature) => <FeatureCard key={feature.id} feature={feature} />)}
        </div>
      </div>
      <div className="hero-right">
        <div className="ring" aria-hidden="true"/><div className="ring" aria-hidden="true"/><div className="ring" aria-hidden="true"/>
        <div className="illus-blob" aria-hidden="true"/>
        <img className="illus-img" src={heroIllustration} alt="Illustration of six women in profile" />
      </div>
    </section>
  );
}

