import Icon from '../components/Icon.jsx';
import FormMessage from '../components/form/FormMessage.jsx';

/** Planned sections. Each becomes a link once it has reviewed content. */
const sections = [
  { icon: 'book', title: 'Articles', text: 'Short, clear reads on everyday questions.' },
  { icon: 'repeat', title: 'Your menstrual cycle', text: 'How a cycle works, phase by phase.' },
  { icon: 'drop', title: 'Period and hormonal health', text: 'Periods, hormones and looking after yourself.' },
  { icon: 'heart', title: 'PCOS and endometriosis', text: 'What these conditions are and where to find support.' },
  { icon: 'check', title: 'Doctor-reviewed resources', text: 'Guides checked by a health professional.' },
  { icon: 'bookmark', title: 'Books and trusted links', text: 'Recommended reading outside ADIRA.' },
];

export default function LearnPage() {
  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>ADIRA Learn</h1>
        <p>Articles, guides and resources for your menstrual health.</p>
      </header>
      <FormMessage type="info">Coming soon. We’ll add content here once it has been checked.</FormMessage>
      <section className="auth-card">
        <h2>What you’ll find here</h2>
        <ul className="topic-list">
          {sections.map(({ icon, title, text }) => (
            <li key={title}><Icon name={icon} size={24} /><div><h3>{title}</h3><p>{text}</p></div></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
