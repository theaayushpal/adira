import Icon from '../Icon.jsx';
import FieldError from './FieldError.jsx';
import { fromTwelveHour, toTwelveHour } from '../../lib/symptoms.js';

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));
const HALVES = [{ value: 'AM', icon: 'sun' }, { value: 'PM', icon: 'moon' }];

/** A time of day as hour, minute and AM or PM. `value` and `onChange` use "HH:MM" on the 24-hour clock. */
export default function TimeField({ id, value, onChange, error }) {
  const time = toTwelveHour(value);
  const change = (part) => onChange(fromTwelveHour({ ...time, ...part }));
  const shared = { name: 'time', 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : undefined };
  return (
    <fieldset className="field time-field">
      <legend>Time</legend>
      <div className="time-parts">
        <div className="field-box">
          <select id={id} aria-label="Hour" value={time.hour} onChange={(event) => change({ hour: Number(event.target.value) })} {...shared}>
            {HOURS.map((hour) => <option key={hour}>{hour}</option>)}
          </select>
        </div>
        <span aria-hidden="true">:</span>
        <div className="field-box">
          <select aria-label="Minute" value={time.minute} onChange={(event) => change({ minute: event.target.value })} {...shared}>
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
