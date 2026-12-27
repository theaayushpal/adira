import { useState } from 'react';
import { Link } from 'react-router';
import Icon from '../components/Icon.jsx';
import SymptomForm, { useClock } from '../components/SymptomForm.jsx';
import SymptomLog from '../components/SymptomLog.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import { longDate } from '../lib/symptoms.js';
import usePages from '../lib/usePages.js';

const RECENT = 5;

export default function SymptomsPage() {
  const recent = usePages('/symptoms', RECENT);
  const { today } = useClock();
  const [notice, setNotice] = useState('');
  const [savedCount, setSavedCount] = useState(0); // a new count gives an empty form after each save

  async function afterSave(text) {
    await recent.reload();
    setSavedCount((count) => count + 1);
    setNotice(text);
  }

  return (
    <div className="member-page symptoms">
      <div className="symptoms-split">
        <header className="page-intro">
          <h1>Symptoms</h1>
          <p>{longDate(today)}. Log how you feel today, or on a day you missed.</p>
        </header>
        <section className="auth-card symptom-card" aria-label="Log symptoms" onChange={() => setNotice('')}>
          <SymptomForm key={savedCount} onSaved={afterSave} />
          <FormMessage type="success">{notice}</FormMessage>
        </section>
        <SymptomLog title="Your Symptom Log" text="A record of your recent symptoms." list={recent} today={today}
          hideMessage={Boolean(notice)} onChanged={() => { setNotice(''); return recent.reload(); }}>
          {recent.items?.length > 0 && <Link className="log-all" to="/symptoms/log">View Full Log<Icon name="chevronRight" /></Link>}
        </SymptomLog>
      </div>
    </div>
  );
}
