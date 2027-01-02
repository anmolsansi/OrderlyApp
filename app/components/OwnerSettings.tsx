'use client';

import { SignIn } from '@clerk/nextjs';
import { StaffSessionController, useStaffAccess, useStaffSession } from '../staff/_components/StaffSessionController';
import { createLiveApi } from '../../lib/live-api';
import type { LiveSettings, Result, SettingsUpdate } from '../../lib/live-types';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FormErrors } from './FormErrors';
import { LiveFeedback, LiveSaveButton } from './LiveShell';

const api = createLiveApi();

/** The URL identifies the requested restaurant, not the staff authority. */
export function OwnerSettingsScreen({ restaurantId }: { restaurantId: string }) {
  return <main><StaffSessionController signIn={<SignIn routing="hash" withSignUp={false} />}>
    <OwnerSettings restaurantId={restaurantId} />
  </StaffSessionController></main>;
}

export function OwnerSettings({ restaurantId }: { restaurantId: string }) {
  const session = useStaffSession();
  const access = useStaffAccess();
  if (session.status !== 'ready' || !access || session.restaurantId !== restaurantId || session.role !== 'owner') {
    return <section aria-label="Owner settings"><h2>Owner settings</h2><p role="status">Access denied. Select this restaurant with an active owner membership.</p></section>;
  }
  return <SettingsRead key={restaurantId} restaurantId={restaurantId} getFreshAccess={access.getFreshAccess} />;
}

function SettingsRead({ restaurantId, getFreshAccess }: { restaurantId: string; getFreshAccess: NonNullable<ReturnType<typeof useStaffAccess>>['getFreshAccess'] }) {
  const accessRef = useRef(getFreshAccess);
  useLayoutEffect(() => { accessRef.current = getFreshAccess; }, [getFreshAccess]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; value: Result<LiveSettings> } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const value = await api.getSettings(restaurantId, () => accessRef.current(), controller.signal);
        if (!controller.signal.aborted) setResult({ attempt, value });
      } catch {
        if (!controller.signal.aborted) setResult({ attempt, value: { ok: false, error: { code: 'invalid_request', message: 'Unable to load restaurant settings.', fields: [], kind: 'definitive' } } });
      }
    })();
    return () => controller.abort();
  }, [restaurantId, attempt]);

  const value = result?.attempt === attempt ? result.value : null;
  return <section aria-labelledby="owner-settings-heading">
    <h2 id="owner-settings-heading">Owner settings</h2>
    {value === null ? <LiveFeedback status="loading" message="Loading restaurant settings…" /> : !value.ok ?
      <LiveFeedback status="unavailable" message={value.error.message} onRetry={() => setAttempt(a => a + 1)} /> :
      <SettingsForm initial={value.data} />}
  </section>;
}


const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
type HoursDraft = { day: number; opens: string; closes: string };
function clock(minute: number) { return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`; }
function minute(value: string): number {
  if (!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$|^24:00$/.test(value)) return -1;
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}
function toDraft(value: LiveSettings) { return { name: value.name, brandLabel: value.brandLabel, isOpen: value.isOpen, hours: value.hours.map(h => ({ day: h.day, opens: clock(h.opensMinute), closes: clock(h.closesMinute) })) }; }
type Draft = ReturnType<typeof toDraft>;
type FieldError = { field_id: string; message: string };
function validate(draft: Draft): FieldError[] {
  const errors: FieldError[] = [];
  for (const [key, limit, label] of [['name', 120, 'Restaurant name'], ['brandLabel', 60, 'Brand label']] as const) {
    const value = draft[key];
    if (!value.trim() || [...value].length > limit || /[\p{C}\p{Zl}\p{Zp}]/u.test(value)) errors.push({ field_id: `rs50-${key}`, message: `${label} must contain 1–${limit} valid characters.` });
  }
  draft.hours.forEach((h, i) => {
    const open = minute(h.opens), close = minute(h.closes);
    if (open < 0 || open >= 1440) errors.push({ field_id: `rs50-open-${i}`, message: 'Enter an opening time in HH:MM format before midnight.' });
    if (close <= open || close < 1) errors.push({ field_id: `rs50-close-${i}`, message: 'Closing time must be after opening time (24:00 is allowed). ' });
    if (draft.hours.some((other, j) => j < i && other.day === h.day && open < minute(other.closes) && minute(other.opens) < close)) errors.push({ field_id: `rs50-open-${i}`, message: 'Opening intervals must not overlap.' });
  });
  return errors;
}
function sameSettings(left: Pick<LiveSettings, 'name' | 'brandLabel' | 'isOpen' | 'timezone' | 'hours'>, right: Pick<LiveSettings, 'name' | 'brandLabel' | 'isOpen' | 'timezone' | 'hours'>) {
  const canonical = (value: typeof left) => JSON.stringify({ name: value.name, brandLabel: value.brandLabel, isOpen: value.isOpen, timezone: value.timezone,
    hours: [...value.hours].sort((a, b) => a.day - b.day || a.opensMinute - b.opensMinute || a.closesMinute - b.closesMinute).map(h => [h.day, h.opensMinute, h.closesMinute]) });
  return canonical(left) === canonical(right);
}
function fieldId(field: string, hourCount: number) {
  if (field === 'name') return 'rs50-name';
  if (field === 'brand_label') return 'rs50-brandLabel';
  if (field === 'is_open') return 'rs50-isOpen';
  const hour = /^hours(?:\.|\[)(\d+)\]?\.(day|opens_minute|closes_minute)$/.exec(field);
  if (hour && Number(hour[1]) < hourCount) return `rs50-${({ day: 'day', opens_minute: 'open', closes_minute: 'close' })[hour[2] as 'day' | 'opens_minute' | 'closes_minute']}-${hour[1]}`;
  return field === 'hours' || field.startsWith('hours.') ? (hourCount > 0 ? 'rs50-open-0' : 'rs50-add-hour') : '';
}
function SettingsForm({ initial }: { initial: LiveSettings }) {
  const staff = useStaffAccess();
  const [server, setServer] = useState(initial);
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [pending, setPending] = useState(false);
  const [recovery, setRecovery] = useState<'none' | 'conflict' | 'uncertain' | 'review'>('none');
  const [denied, setDenied] = useState(false);
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [errorEpoch, setErrorEpoch] = useState(0);
  const busy = useRef(false);
  const lifecycle = useRef<AbortController | null>(null);
  useLayoutEffect(() => { const controller = new AbortController(); lifecycle.current = controller; return () => controller.abort(); }, []);
  function change(next: Draft) { setDraft(next); staff?.setDraftDirty(true); setSubmitted(false); setErrors([]); setStatus(''); }
  function updateHour(index: number, value: HoursDraft) { change({ ...draft, hours: draft.hours.map((h, i) => i === index ? value : h) }); }
  async function save() {
    if (!staff || busy.current || recovery !== 'none' || denied) return;
    setSubmitted(false); setStatus('');
    const visibleErrors = validate(draft);
    if (visibleErrors.length) { setErrors(visibleErrors); setErrorEpoch(n => n + 1); setSubmitted(true); return; }
    setErrors([]);
    const input: SettingsUpdate = { name: draft.name, brandLabel: draft.brandLabel, isOpen: draft.isOpen, timezone: server.timezone, expectedVersion: server.version, hours: draft.hours.map(h => ({ day: h.day, opensMinute: minute(h.opens), closesMinute: minute(h.closes) })) };
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    busy.current = true; setPending(true); staff.setDraftDirty(true);
    try {
      const result = await api.updateSettings(server.id, staff.getFreshAccess, input, signal);
      if (signal.aborted) return;
      if (result.ok) {
        const expected = server.version + (sameSettings(server, input) ? 0 : 1);
        if (!sameSettings(result.data, input) || result.data.version !== expected) { setRecovery('uncertain'); setStatus('Save response did not match the submitted settings. Check the latest server state.'); }
        else { setServer(result.data); setDraft(toDraft(result.data)); setStatus('Settings saved.'); staff.setDraftDirty(false); }
      }
      else if (result.error.kind === 'uncertain') { setRecovery('uncertain'); setStatus('Save outcome uncertain. Check the latest server state before making another change.'); }
      else if (result.error.code === 'version_conflict') { setRecovery('conflict'); setStatus('Settings changed since review. Your draft is preserved. Review the latest server state.'); }
      else if (['staff_auth_required', 'permission_denied'].includes(result.error.code)) { setDenied(true); }
      else { setErrors(result.error.fields.length ? result.error.fields.map(field => ({ field_id: fieldId(field, draft.hours.length), message: result.error.message })) : [{ field_id: '', message: result.error.message }]); setErrorEpoch(n => n + 1); setSubmitted(true); }
    } catch { if (!signal.aborted) { setRecovery('uncertain'); setStatus('Unable to confirm save. Check the latest server state.'); } }
    finally { busy.current = false; if (!signal.aborted) setPending(false); }
  }
  async function review() {
    if (!staff || busy.current || denied) return;
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    busy.current = true; setPending(true); setSubmitted(false);
    try {
      const result = await api.getSettings(server.id, staff.getFreshAccess, signal);
      if (signal.aborted) return;
      if (!result.ok) { if (['staff_auth_required', 'permission_denied'].includes(result.error.code)) setDenied(true); else setStatus(result.error.message); return; }
      if (result.data.version < server.version || (recovery === 'uncertain' && result.data.version === server.version)) { setStatus('The original outcome is still uncertain. No new save is permitted.'); return; }
      setServer(result.data); setRecovery('review'); setStatus('Latest settings loaded. Compare them with your preserved draft before saving.');
    } catch { if (!signal.aborted) setStatus('Unable to check latest settings. Try again.'); }
    finally { busy.current = false; if (!signal.aborted) setPending(false); }
  }
  if (denied) return <p role="status">Access denied. Owner access is no longer available.</p>;
  return <><h3>{server.name}</h3><p>Ordering availability: {server.orderingEnabled ? 'Enabled' : 'Disabled'} (read-only)</p><p>Timezone: {server.timezone}</p>
    <form noValidate onSubmit={event => { event.preventDefault(); void save(); }} style={{ display: 'grid', gap: '1rem' }}>
      <FormErrors key={errorEpoch} errors={errors} submitted={submitted} />
      <fieldset disabled={pending || recovery !== 'none'} style={{ display: 'grid', gap: '0.75rem', minWidth: 0 }}>
        <legend>Branding and hours</legend>
        <label htmlFor="rs50-name">Restaurant name</label><input id="rs50-name" value={draft.name} onChange={e => change({ ...draft, name: e.target.value })} />
        <label htmlFor="rs50-brandLabel">Brand label</label><input id="rs50-brandLabel" value={draft.brandLabel} onChange={e => change({ ...draft, brandLabel: e.target.value })} />
        <label><input id="rs50-isOpen" type="checkbox" checked={draft.isOpen} onChange={e => change({ ...draft, isOpen: e.target.checked })} /> Restaurant open</label>
        <h3>Operating hours</h3><p>Use 24-hour times; 24:00 is valid for closing.</p>
        {draft.hours.length === 0 && <p>No operating hours configured.</p>}
        {draft.hours.map((h, i) => <fieldset key={i} style={{ display: 'grid', gap: '0.5rem', minWidth: 0 }}>
          <legend>Interval {i + 1}</legend>
          <label>Day<select id={`rs50-day-${i}`} value={h.day} onChange={e => updateHour(i, { ...h, day: Number(e.target.value) })}>{days.map((day, j) => <option key={day} value={j + 1}>{day}</option>)}</select></label>
          <label htmlFor={`rs50-open-${i}`}>Opens</label><input id={`rs50-open-${i}`} value={h.opens} onChange={e => updateHour(i, { ...h, opens: e.target.value })} />
          <label htmlFor={`rs50-close-${i}`}>Closes</label><input id={`rs50-close-${i}`} value={h.closes} onChange={e => updateHour(i, { ...h, closes: e.target.value })} />
          <button type="button" className="live-primary-action" onClick={() => change({ ...draft, hours: draft.hours.filter((_, j) => j !== i) })}>Remove interval {i + 1}</button>
        </fieldset>)}
        <button type="button" className="live-primary-action" id="rs50-add-hour" disabled={draft.hours.length >= 14} onClick={() => change({ ...draft, hours: [...draft.hours, { day: 1, opens: '09:00', closes: '17:00' }] })}>Add interval</button>
      </fieldset>
      <p role="status">{status}</p>
      {recovery === 'review' && <section aria-label="Latest server settings"><h3>Latest server version {server.version}</h3><p>{server.name} · {server.brandLabel} · {server.isOpen ? 'Open' : 'Closed'}</p><ul>{server.hours.map((h, i) => <li key={i}>{days[h.day - 1]} {clock(h.opensMinute)}–{clock(h.closesMinute)}</li>)}</ul><button className="live-primary-action" type="button" onClick={() => { setRecovery('none'); setStatus('Draft ready for review. Save explicitly to apply it.'); }}>Keep draft and review</button></section>}
      {(recovery === 'conflict' || recovery === 'uncertain') && <button type="button" className="live-primary-action" disabled={pending} onClick={() => void review()}>Check latest settings</button>}
      <LiveSaveButton pending={pending} uncertain={recovery === 'uncertain'} disabled={recovery !== 'none'}>Save settings</LiveSaveButton>
    </form>
  </>;
}
