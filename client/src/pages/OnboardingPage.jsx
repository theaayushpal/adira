import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import CheckboxField from '../components/form/CheckboxField.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import NumberField from '../components/form/NumberField.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import useFieldErrors from '../components/form/useFieldErrors.js';
import { useAuth } from '../context/AuthContext.jsx';
import { fieldErrors } from '../lib/formErrors.js';
import {
  CYCLE_LENGTH, LAST_PERIOD_MAX_DAYS_AGO, PERIOD_LENGTH, STEPS,
  formatDate, initialAnswers, localDate, toPayload, validateStep,
} from '../lib/onboarding.js';

const headings = {
  welcome: { icon: 'heart', title: 'Welcome to ADIRA', text: 'Let’s set things up around you. It takes about a minute.' },
  lastPeriod: { icon: 'drop', title: 'When did your last period start?', text: 'This gives us a starting point for your estimates.' },
  cycle: { icon: 'repeat', title: 'What’s your usual cycle like?', text: 'Every body is different, so a rough idea is enough.' },
  review: { icon: 'check', title: 'Does this look right?', text: 'You can change these any time in your profile.' },
};

const benefits = [
  { icon: 'calendar', text: 'See your cycle day and phase' },
  { icon: 'drop', text: 'Get an estimate of your next period' },
  { icon: 'bell', text: 'Choose a reminder on your dashboard' },
];

export default function OnboardingPage() {
  const { user, completeOnboarding } = useAuth();
  const [answers, setAnswers] = useState(initialAnswers);
  const [index, setIndex] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const { errors, setErrors, clearFieldError, formRef } = useFieldErrors();
  const [formError, setFormError] = useState('');
  const [pending, setPending] = useState(false);
  const headingRef = useRef(null);
  const step = STEPS[index];
  const heading = headings[step];

  // Announce each new step, but leave focus alone when the page first opens
  const previousIndex = useRef(index);
  useEffect(() => {
    if (previousIndex.current === index) return;
    previousIndex.current = index;
    headingRef.current?.focus();
  }, [index]);

  function goTo(nextIndex) {
    setErrors({});
    setFormError('');
    setIndex(nextIndex);
    setFurthest((current) => Math.max(current, nextIndex));
  }

  function update(event) {
    const { name, type, checked, value } = event.target;
    setAnswers((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  }

  async function save(finishedSteps) {
    setPending(true);
    setFormError('');
    try {
      await completeOnboarding(toPayload(answers, finishedSteps)); // the route then opens the dashboard
    } catch (error) {
      const details = Object.values(fieldErrors(error));
      setFormError(details.length > 0 ? details.join(' ') : error.message);
      setPending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validateStep(step, answers);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (step === 'review') save(STEPS);
    else goTo(index + 1);
  }

  const canSkip = index > 0 && index === furthest && step !== 'review';

  return (
    <section className="setup">
      <div className="auth-card">
        <p className="auth-eyebrow">STEP {index + 1} OF {STEPS.length}</p>
        <div className="setup-progress" aria-hidden="true">
          {STEPS.map((name, position) => <span key={name} className={position <= index ? 'on' : ''} />)}
        </div>
        <SectionHeading as="h1" icon={heading.icon} title={heading.title} headingRef={headingRef}>{heading.text}</SectionHeading>
        <FormMessage>{formError}</FormMessage>

        <form className="auth-form" ref={formRef} onSubmit={handleSubmit} onChange={clearFieldError} noValidate>
          {step === 'welcome' && (
            <>
              <p className="setup-text">
                Hi{user?.name ? ` ${user.name}` : ''}. ADIRA helps you follow your cycle and notice how you feel along the way.
                A few quick questions help us estimate your cycle.
              </p>
              <ul className="benefits">
                {benefits.map(({ icon, text }) => <li key={text}><Icon name={icon} />{text}</li>)}
              </ul>
              <CheckboxField id="age" className="check-panel" name="ageConfirmed" label="I am 13 or older" checked={answers.ageConfirmed}
                onChange={update} error={errors.ageConfirmed} />
            </>
          )}

          {step === 'lastPeriod' && (
            <>
              <Field id="last-period" label="First day of your last period" name="lastPeriodDate" type="date"
                min={localDate(-LAST_PERIOD_MAX_DAYS_AGO)} max={localDate()} value={answers.lastPeriodDate}
                onChange={update} disabled={answers.dateUnknown} error={errors.lastPeriodDate}
                help="Your best guess is fine." />
              <CheckboxField id="date-unknown" className="check-panel" name="dateUnknown" label="I don’t remember"
                checked={answers.dateUnknown} onChange={update} />
            </>
          )}

          {step === 'cycle' && (
            <>
              <NumberField id="cycle-length" label="Cycle length (days)" name="cycleLength"
                min={CYCLE_LENGTH.min} max={CYCLE_LENGTH.max} value={answers.cycleLength} onChange={update}
                disabled={answers.lengthsUnknown} error={errors.cycleLength}
                help="From the first day of one period to the day before the next." />
              <NumberField id="period-length" label="Period length (days)" name="periodLength"
                min={PERIOD_LENGTH.min} max={PERIOD_LENGTH.max} value={answers.periodLength} onChange={update}
                disabled={answers.lengthsUnknown} error={errors.periodLength} help="How many days you usually bleed." />
              <CheckboxField id="lengths-unknown" className="check-panel" name="lengthsUnknown"
                label={`Not sure. Use ${CYCLE_LENGTH.typical} and ${PERIOD_LENGTH.typical} days for now`}
                checked={answers.lengthsUnknown} onChange={update} />
            </>
          )}

          {step === 'review' && (
            <>
              <dl className="detail-list">
                <div><dt><Icon name="calendar" />Last period started</dt><dd>{answers.dateUnknown ? 'Not sure' : formatDate(answers.lastPeriodDate)}</dd></div>
                <div><dt><Icon name="repeat" />Cycle length</dt><dd>{answers.lengthsUnknown ? `${CYCLE_LENGTH.typical} days (typical)` : `${Number(answers.cycleLength)} days`}</dd></div>
                <div><dt><Icon name="drop" />Period length</dt><dd>{answers.lengthsUnknown ? `${PERIOD_LENGTH.typical} days (typical)` : `${Number(answers.periodLength)} days`}</dd></div>
              </dl>
              <p className="info-note">
                <Icon name="info" />Predictions are estimates. They are not medical advice, and should not be used as contraception.
              </p>
            </>
          )}

          <div className="setup-actions">
            {index > 0 && <button className="btn-secondary" type="button" onClick={() => goTo(index - 1)} disabled={pending}>Back</button>}
            <SubmitButton pending={pending} pendingLabel="Saving…">{step === 'review' ? 'Finish' : 'Continue'}</SubmitButton>
          </div>
          {canSkip && (
            <button className="setup-skip" type="button" onClick={() => save(STEPS.slice(0, index))} disabled={pending}>
              Skip the rest for now
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
