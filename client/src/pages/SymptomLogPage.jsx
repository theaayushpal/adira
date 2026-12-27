import { Link } from 'react-router';
import Icon from '../components/Icon.jsx';
import { ShowMore } from '../components/HistoryCard.jsx';
import { useClock } from '../components/SymptomForm.jsx';
import SymptomLog from '../components/SymptomLog.jsx';
import usePages from '../lib/usePages.js';

/** Every saved symptom entry, newest first. */
export default function SymptomLogPage() {
  const history = usePages('/symptoms', 20);
  const { today } = useClock();
  return (
    <div className="member-page">
      <Link className="log-back" to="/symptoms"><Icon name="chevronLeft" size={18} />Back to Symptoms</Link>
      <header className="page-intro"><h1>Your Symptom Log</h1></header>
      <SymptomLog title="All entries" text="Newest first. Open an entry to edit or delete it." list={history} today={today} onChanged={history.reload}>
        <ShowMore list={history} />
      </SymptomLog>
    </div>
  );
}
