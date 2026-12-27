import { useState } from 'react';
import CheckboxField from '../components/form/CheckboxField.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import useFieldErrors from '../components/form/useFieldErrors.js';
import { useAuth } from '../context/AuthContext.jsx';
import { changedCycleDetails, cycleDetailErrors, dateOnly, days } from '../lib/cycle.js';
import { fieldErrors } from '../lib/formErrors.js';
import { CYCLE_LENGTH, LAST_PERIOD_MAX_DAYS_AGO, PERIOD_LENGTH, localDate } from '../lib/onboarding.js';

const REMINDER_DAYS = [1, 2, 3, 5, 7]; // REMINDER_DAYS_OPTIONS on the server

/**
 * A card with its own Save button. `prepare` turns the form into
 * { changes, errors }; only changes are sent, through `save`.
 */
function ProfileForm({ title, prepare, save, children }) {
  const { errors, setErrors, clearFieldError, formRef } = useFieldErrors();
  const [message, setMessage] = useState(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage(null);
    const { changes, errors: problems = {} } = prepare(new FormData(event.currentTarget));
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    if (Object.keys(changes).length === 0) {
      setMessage({ type: 'info', text: 'Nothing has changed.' });
      return;
    }
    setPending(true);
    try {
      await save(changes);
      setMessage({ type: 'success', text: 'Saved.' });
    } catch (error) {
      const details = fieldErrors(error);
      setErrors(details);
      if (Object.keys(details).length === 0) setMessage({ type: 'error', text: error.message });
    } finally {
      setPending(false);
    }
  }

  function handleChange(event) {
    clearFieldError(event);
    setMessage(null);
  }

  return (
    <div className="auth-card">
      <h2>{title}</h2>
      <form className="auth-form" ref={formRef} onSubmit={handleSubmit} onChange={handleChange} noValidate>
        {children(errors)}
        <FormMessage type={message?.type}>{message?.text}</FormMessage>
        <SubmitButton pending={pending} pendingLabel="Saving…">Save</SubmitButton>
      </form>
    </div>
  );
}

const memberSince = (createdAt) =>
  new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(createdAt));

export default function ProfilePage() {
  const { user, updateProfile, updatePreferences } = useAuth();
  const { profile, preferences } = user;

  function prepareName(form) {
    const name = String(form.get('name')).trim();
    if (name === user.name) return { changes: {} };
    if (name.length < 2 || name.length > 50) return { errors: { name: 'Enter a name between 2 and 50 characters.' } };
    return { changes: { name } };
  }

  function prepareCycle(form) {
    const changes = changedCycleDetails(Object.fromEntries(form), profile);
    return { changes, errors: cycleDetailErrors(changes) };
  }

  function prepareReminders(form) {
    const notifications = form.has('notifications');
    const reminderDays = Number(form.get('reminderDays'));
    const same = notifications === preferences.notifications && reminderDays === preferences.reminderDays;
    return { changes: same ? {} : { notifications, reminderDays } };
  }

  return (
    <section className="member-page">
      <h1>Your profile</h1>

      <ProfileForm title="Your details" prepare={prepareName} save={updateProfile}>
        {(errors) => (
          <>
            <Field id="profile-name" label="Name" name="name" type="text" autoComplete="name" maxLength={50}
              defaultValue={user.name} error={errors.name} />
            <dl className="setup-summary">
              <div><dt>Email</dt><dd>{user.email}</dd></div>
              <div><dt>Member since</dt><dd>{memberSince(user.createdAt)}</dd></div>
            </dl>
            <p className="auth-field-help">Your email is how you sign in, so it can’t be changed here.</p>
          </>
        )}
      </ProfileForm>

      <ProfileForm title="Cycle details" prepare={prepareCycle} save={updateProfile}>
        {(errors) => (
          <>
            <Field id="profile-last-period" label="First day of your last period" name="lastPeriodDate" type="date"
              min={localDate(-LAST_PERIOD_MAX_DAYS_AGO)} max={localDate()} defaultValue={dateOnly(profile.lastPeriodDate)}
              error={errors.lastPeriodDate} help="Your best guess is fine." />
            <Field id="profile-cycle-length" label="Cycle length (days)" name="cycleLength" type="number" inputMode="numeric"
              min={CYCLE_LENGTH.min} max={CYCLE_LENGTH.max} defaultValue={profile.cycleLength} error={errors.cycleLength}
              help="From the first day of one period to the day before the next." />
            <Field id="profile-period-length" label="Period length (days)" name="periodLength" type="number" inputMode="numeric"
              min={PERIOD_LENGTH.min} max={PERIOD_LENGTH.max} defaultValue={profile.periodLength} error={errors.periodLength}
              help="How many days you usually bleed." />
          </>
        )}
      </ProfileForm>

      <ProfileForm title="Reminders" prepare={prepareReminders} save={updatePreferences}>
        {() => (
          <>
            <CheckboxField id="profile-reminders" name="notifications" label="Remind me before my next period"
              defaultChecked={preferences.notifications} />
            <label htmlFor="profile-reminder-days">How long before</label>
            <select id="profile-reminder-days" name="reminderDays" defaultValue={preferences.reminderDays}
              aria-describedby="profile-reminder-help">
              {REMINDER_DAYS.map((count) => <option key={count} value={count}>{days(count)}</option>)}
            </select>
            <p className="auth-field-help" id="profile-reminder-help">
              Reminders appear on your dashboard. ADIRA doesn’t send emails or phone notifications yet.
            </p>
          </>
        )}
      </ProfileForm>
    </section>
  );
}
