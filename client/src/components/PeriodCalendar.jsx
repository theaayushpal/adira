import { useState } from 'react';
import { longDate } from '../lib/symptoms.js';
import { monthDays, monthOf, moveMonth, weekStart } from '../lib/calendar.js';
import Icon from './Icon.jsx';

const KINDS = { period: 'period', expected: 'estimated period', fertile: 'estimated fertile window', ovulation: 'estimated ovulation' };
const format = (options, isoDate) => new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(new Date(isoDate));

/** One month of logged and estimated days. Days before `firstDay` or after today can't be tapped, unless logged. */
export default function PeriodCalendar({ marks, today, firstDay, range, selected, onPick }) {
  const [month, setMonth] = useState(monthOf(today));
  const marked = Object.keys(marks).sort();
  const oldest = monthOf([firstDay, ...marked].sort()[0]);
  const newest = monthOf([today, ...marked].sort().at(-1));
  const firstWeekday = weekStart(navigator.language);
  const isPicked = (date) => date === selected || (range && date >= range.start && date <= (range.end ?? range.start));

  return (
    <div className="calendar">
      <div className="calendar-top">
        <button type="button" aria-label="Previous month" disabled={month <= oldest} onClick={() => setMonth(moveMonth(month, -1))}><Icon name="chevronLeft" /></button>
        <h2 aria-live="polite">{format({ month: 'long', year: 'numeric' }, `${month}-01`)}</h2>
        <button type="button" aria-label="Next month" disabled={month >= newest} onClick={() => setMonth(moveMonth(month, 1))}><Icon name="chevronRight" /></button>
      </div>
      <div className="calendar-grid">
        {/* 1 to 7 January 2023 run from Sunday to Saturday */}
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} aria-hidden="true">{format({ weekday: 'short' }, `2023-01-0${((index + firstWeekday) % 7) + 1}`)}</span>
        ))}
        {monthDays(month, firstWeekday).map((date, index) => {
          if (!date) return <i key={`blank-${index}`} />;
          const kind = marks[date]?.kind;
          const label = [longDate(date), date === today && 'today', KINDS[kind]].filter(Boolean).join(', ');
          return (
            <button key={date} type="button" className={kind && `day-${kind}`} aria-label={label}
              aria-current={date === today ? 'date' : undefined} aria-pressed={Boolean(isPicked(date))}
              disabled={date > today || (date < firstDay && kind !== 'period')} onClick={() => onPick(date)}>
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
      <ul className="legend">
        <li className="tl-period">Period</li>
        <li className="key-expected">Estimated period</li>
        <li className="tl-fertile">Fertile window</li>
        <li className="tl-ovulation">Ovulation</li>
      </ul>
    </div>
  );
}
