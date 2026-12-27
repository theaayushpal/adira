import Icon from '../Icon.jsx';
import FieldError from './FieldError.jsx';
import { fromTwelveHour, toTwelveHour } from '../../lib/symptoms.js';

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));
const HALVES = [{ value: 'AM', icon: 'sun' }, { value: 'PM', icon: 'moon' }];

const MIDNIGHT = { hour: 12, minute: '00', half: 'AM' };

/**
 * A time of day as hour, minute and AM or PM. `value` and `onChange` use "HH:MM" on the 24-hour clock.
 * Without a `value` it stays empty until the user chooses a part.
 */
export default function TimeField({ id, value, onChange, error }) {
  const time = value ? toTwelveHour(value) : {};
  const change = (part) => onChange(fromTwelveHour({ ...MIDNIGHT, ...time, ...part }));
  const shared = { name: 'time', 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : undefined };
  return (
    <fieldset className="field time-field">
      <legend>Time</legend>
      <div className="time-parts">
        <div className="field-box">
          <select id={id} aria-label="Hour" value={time.hour ?? ''} onChange={(event) => change({ hour: Number(event.target.value) })} {...shared}>
            {!value && <option value="">–</option>}
            {HOURS.map((hour) => <option key={hour}>{hour}</option>)}
          </select>
        </div>
        <span aria-hidden="true">:</span>
        <div className="field-box">
          <select aria-label="Minute" value={time.minute ?? ''} onChange={(event) => change({ minute: event.target.value })} {...shared}>
            {!value && <option value="">–</option>}
            {MINUTES.map((minute) => <option key={minute}>{minute}</option>)}
          </select>
        </div>
        <div className="half-day" role="group" aria-label="AM or PM">
          {HALVES.map(({ value: half, icon }) => (
            <button key={half} type="button" aria-pressed={time.half === half} onClick={() => change({ half })}>
              <Icon name={icon} size={17} />{half}
            </button>
          ))}
        </div>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}
