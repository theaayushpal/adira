import { Fragment, useEffect, useRef, useState } from 'react';
import Avatar from '../components/Avatar.jsx';
import AvatarPicker from '../components/AvatarPicker.jsx';
import DeleteAccount from '../components/DeleteAccount.jsx';
import Icon from '../components/Icon.jsx';
import { CalendarArt } from '../components/Illustrations.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import NumberField from '../components/form/NumberField.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import ToggleField from '../components/form/ToggleField.jsx';
import useFieldErrors from '../components/form/useFieldErrors.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCycle } from '../context/CycleContext.jsx';
import usePages from '../lib/usePages.js';
import { changedCycleDetails, cycleDetailErrors, dateOnly, days, usedLengths } from '../lib/cycle.js';
import { fieldErrors } from '../lib/formErrors.js';
import { BACKDATE_DAYS_MAX, CYCLE_LENGTH, PERIOD_LENGTH, localDate } from '../lib/onboarding.js';

const REMINDER_DAYS = [1, 2, 3, 5, 7]; // REMINDER_DAYS_OPTIONS on the server

/**
 * A form with its own Save button. `prepare` turns the form into
 * { changes, errors }; only changes are sent, through `save`.
 * With `onClose` the second button cancels; otherwise it resets the fields.
 */
function ProfileForm({ prepare, save, onClose, children }) {
  const { errors, setErrors, clearFieldError, formRef } = useFieldErrors();
  const [message, setMessage] = useState(null);
  const [pending, setPending] = useState(false);
  const [version, setVersion] = useState(0); // a new version redraws the fields with the saved values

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
      onClose?.(true);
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

  function reset() {
    setErrors({});
    setMessage(null);
    setVersion((current) => current + 1);
  }

  return (
    <form className="auth-form" ref={formRef} onSubmit={handleSubmit} onChange={handleChange} noValidate>
      <Fragment key={version}>{children(errors)}</Fragment>
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions">
        <SubmitButton pending={pending} pendingLabel="Saving…"><Icon name="check" size={18} />Save changes</SubmitButton>
        <button className="btn-secondary" type="button" onClick={onClose ? () => onClose(false) : reset} disabled={pending}>
          {onClose ? 'Cancel' : <><Icon name="repeat" size={18} />Reset</>}
        </button>
      </div>
    </form>
  );
}

const memberSince = (createdAt, month) =>
  new Intl.DateTimeFormat(undefined, { month, year: 'numeric' }).format(new Date(createdAt));

function Details({ user, updateProfile }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const editButton = useRef(null);
  const wasEditing = useRef(false);

  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  function prepare(form) {
    const name = String(form.get('name')).trim();
    if (name === user.name) return { changes: {} };
    if (name.length < 2 || name.length > 50) return { errors: { name: 'Enter a name between 2 and 50 characters.' } };
    return { changes: { name } };
  }

  return (
    <div className="auth-card">
      <h2>Your details</h2>
      {editing ? (
        <ProfileForm prepare={prepare} save={updateProfile} onClose={(done) => { setSaved(done); setEditing(false); }}>
          {(errors) => (
            <Field id="profile-name" icon="user" label="Name" name="name" type="text" autoComplete="name" maxLength={50}
              autoFocus defaultValue={user.name} error={errors.name} />
          )}
        </ProfileForm>
      ) : saved && <FormMessage type="success">Saved.</FormMessage>}
      <dl className="detail-list">
        {!editing && (
          <div>
            <dt><Icon name="user" />Name</dt>
            <dd>
              {user.name}
              <button className="icon-button" type="button" ref={editButton} aria-label="Edit name"
                onClick={() => { setSaved(false); setEditing(true); }}><Icon name="pencil" /></button>
            </dd>
          </div>
        )}
        <div><dt><Icon name="mail" />Email</dt><dd>{user.email}<span className="icon-still"><Icon name="lock" /></span></dd></div>
        <div><dt><Icon name="calendar" />Member since</dt><dd>{memberSince(user.createdAt, 'long')}</dd></div>
      </dl>
      <p className="field-help">Your email is how you sign in, so it can’t be changed here.</p>
    </div>
  );
}

/** Says where the lengths in the form come from, and switches back to the logged average. */
function LengthSource({ isOwn, logged, updateProfile }) {
  const [state, setState] = useState({ pending: false, error: '' });
  async function useAverage() {
    setState({ pending: true, error: '' });
    try {
      await updateProfile({ useOwnLengths: false });
      setState({ pending: false, error: '' });
    } catch (error) {
      setState({ pending: false, error: error.message });
    }
  }
  if (!isOwn) {
    return <p className="info-note"><Icon name="info" />These lengths are the average of the periods you logged. Change them to use your own numbers instead.</p>;
  }
  return (
    <div className="info-note">
      <Icon name="info" />
      <div>
        <p>Your estimates use your own numbers. The periods you logged average a {logged.cycleLength}-day cycle and a {logged.periodLength}-day period.</p>
        <button className="link-button" type="button" onClick={useAverage} disabled={state.pending}>{state.pending ? 'Saving…' : 'Use my logged average'}</button>
        <FormMessage>{state.error}</FormMessage>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, updateProfile, updatePreferences } = useAuth();
  const { profile, preferences } = user;
  const [choosingAvatar, setChoosingAvatar] = useState(false);
  const { predictions } = useCycle();
  const [newest] = usePages('/cycles', 1).items ?? [];
  const fromLog = Boolean(newest) && dateOnly(newest.startDate) >= dateOnly(profile.lastPeriodDate);
  const { hasAverage, logged, used } = usedLengths(profile, predictions);

  function prepareCycle(form) {
    const values = Object.fromEntries(form);
    const changes = changedCycleDetails(values, { ...profile, ...used });
    // With a logged average, changing one length means using both numbers in the form
    if (hasAverage && (changes.cycleLength !== undefined || changes.periodLength !== undefined)) {
      Object.assign(changes, { cycleLength: values.cycleLength, periodLength: values.periodLength });
    }
    const errors = cycleDetailErrors(changes);
    return { changes: hasAverage && changes.cycleLength !== undefined ? { ...changes, useOwnLengths: true } : changes, errors };
  }

  function prepareReminders(form) {
    const notifications = form.has('notifications');
    const reminderDays = Number(form.get('reminderDays'));
    const same = notifications === preferences.notifications && reminderDays === preferences.reminderDays;
    return { changes: same ? {} : { notifications, reminderDays } };
  }

  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>Settings</h1>
        <p>Your details, cycle information and reminders.</p>
      </header>

      <section aria-label="Your details">
        <div className="profile-head">
          <Avatar user={user} className="avatar-large" />
          <div>
            <p className="profile-name">{user.name}</p>
            <p>Member since {memberSince(user.createdAt, 'short')}</p>
            <button className="link-button" type="button" onClick={() => setChoosingAvatar(true)}>Edit avatar</button>
          </div>
        </div>
        {choosingAvatar && <AvatarPicker user={user} save={updateProfile} onClose={() => setChoosingAvatar(false)} />}
        <Details user={user} updateProfile={updateProfile} />
      </section>

      <section aria-label="Cycle details">
        <SectionHeading icon="calendar" title="Cycle details">Your cycle details help us give better estimates.</SectionHeading>
        <div className="auth-card split-card">
          <ProfileForm prepare={prepareCycle} save={updateProfile}>
            {(errors) => (
              <>
                <Field id="profile-last-period" label="First day of your last period" name="lastPeriodDate" type="date"
                  min={localDate(-BACKDATE_DAYS_MAX)} max={localDate()} defaultValue={dateOnly(profile.lastPeriodDate)}
                  error={errors.lastPeriodDate} readOnly={fromLog}
                  help={fromLog ? 'This comes from the periods you log in Cycle Tracker.' : 'Your best guess is fine.'} />
                <NumberField key={`cycle-${used.cycleLength}`} id="profile-cycle-length" label="Cycle length (days)" name="cycleLength"
                  min={CYCLE_LENGTH.min} max={CYCLE_LENGTH.max} defaultValue={used.cycleLength} error={errors.cycleLength}
                  help="From the first day of one period to the day before the next." />
                <NumberField key={`period-${used.periodLength}`} id="profile-period-length" label="Period length (days)" name="periodLength"
                  min={PERIOD_LENGTH.min} max={PERIOD_LENGTH.max} defaultValue={used.periodLength} error={errors.periodLength}
                  help="How many days you usually bleed." />
                {hasAverage && <LengthSource isOwn={profile.useOwnLengths} logged={logged} updateProfile={updateProfile} />}
              </>
            )}
          </ProfileForm>
          <aside>
            <CalendarArt />
            <div className="soft-note">
              <h3>About cycle length</h3>
              <p>Cycles of about 21 to 35 days are common, and they often vary more in the teenage years. 28 days is only a typical starting point.</p>
            </div>
          </aside>
        </div>
      </section>

      <section aria-label="Reminders">
        <SectionHeading icon="bell" title="Reminders">Get a gentle reminder before your next period.</SectionHeading>
        <div className="auth-card">
          <ProfileForm prepare={prepareReminders} save={updatePreferences}>
            {() => (
              <>
                <ToggleField id="profile-reminders" name="notifications" label="Remind me before my next period"
                  help="We’ll show a reminder on your dashboard." defaultChecked={preferences.notifications} />
                <Field as="select" id="profile-reminder-days" icon="bell" label="How long before?" name="reminderDays"
                  defaultValue={preferences.reminderDays}>
                  {REMINDER_DAYS.map((count) => <option key={count} value={count}>{days(count)}</option>)}
                </Field>
                <p className="info-note"><Icon name="info" />Reminders only appear on your dashboard. ADIRA doesn’t send emails or phone notifications yet.</p>
              </>
            )}
          </ProfileForm>
        </div>
      </section>

      <section aria-label="Delete account">
        <SectionHeading icon="trash" title="Delete account">Remove your account and everything in it.</SectionHeading>
        <DeleteAccount />
      </section>
    </div>
  );
}
