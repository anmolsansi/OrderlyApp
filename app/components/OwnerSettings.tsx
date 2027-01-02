'use client';

import { SignIn } from '@clerk/nextjs';
import { StaffSessionController, useStaffAccess, useStaffSession } from '../staff/_components/StaffSessionController';
import { createLiveApi } from '../../lib/live-api';
import type { LiveSettings, Result, SettingsUpdate, LiveTable, LiveMember, TableUpdate, MemberUpdate } from '../../lib/live-types';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ownerRecoveryKey, recoveryHash, readOwnerRecovery, beginOwnerRecovery, clearOwnerRecovery, type OwnerRecovery, type OwnerOperation } from '../../lib/staff-session';
import { tableUpdateWire, memberUpdateWire } from '../../lib/live-types';
import { FormErrors } from './FormErrors';
import { LiveFeedback, LiveSaveButton } from './LiveShell';

const api = createLiveApi();

// The provider deliberately returns not_found for absent/revoked membership.
// Root owner settings and collection requests have no separate entity target.
const rootScopeDenied = (code: string) => ['staff_auth_required', 'permission_denied', 'not_found'].includes(code);

async function confirmOwnerAfterTargetNotFound(rid: string, staff: NonNullable<ReturnType<typeof useStaffAccess>>, signal: AbortSignal) {
  // An individual target may really be absent (including an unverified subject).
  // A successful owner-only root read proves current authority without exposing
  // target existence; any failed verification clears the private workspace.
  try {
    const access = await api.getSettings(rid, staff.getFreshAccess, signal);
    if (!signal.aborted && access.ok) return true;
  } catch { /* Unable to verify: fail closed. */ }
  return false;
}

/** The URL identifies the requested restaurant, not the staff authority. */
export function OwnerSettingsScreen({ restaurantId }: { restaurantId: string }) {
  return <main><StaffSessionController requestedRestaurant={restaurantId} signIn={<SignIn routing="hash" withSignUp={false} />}>
    <OwnerSettings restaurantId={restaurantId} />
  </StaffSessionController></main>;
}

export function OwnerSettings({ restaurantId }: { restaurantId: string }) {
  const session = useStaffSession();
  const access = useStaffAccess();
  if (session.status !== 'ready' || !access || session.restaurantId !== restaurantId || session.role !== 'owner') {
    return <section aria-label="Owner settings"><h2>Owner settings</h2><p role="status">Access denied. Select this restaurant with an active owner membership.</p></section>;
  }
  return <OwnerWorkspace key={restaurantId} restaurantId={restaurantId} />;
}

// One unresolved owner write per actor/restaurant is intentionally conservative.
// No body, token, role, raw Clerk subject or table label is stored.
function useOwnerRecovery(rid:string) {
  const staff=useStaffAccess()!;
  const [state,setState]=useState<{key:string;record:OwnerRecovery|null}|null>(null);
  const [failure,setFailure]=useState(false);
  const [message,setMessage]=useState('');
  const [reviewed,setReviewed]=useState<string|null>(null);
  const [refreshEpoch,setRefreshEpoch]=useState(0);
  const fence=useRef(false);
  const mounted=useRef(false);
  useLayoutEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    let current=true;
    void ownerRecoveryKey(staff.actorId,rid).then(key=>{
      const record=readOwnerRecovery(sessionStorage,key);
      if(current) setState({key,record});
    }).catch(()=>{if(current)setFailure(true);});
    return()=>{current=false;};
  },[staff.actorId,rid]);
  async function begin(operation:OwnerOperation,target:string,expectedVersion:number) {
    if(!state||state.record||failure||fence.current) return null;
    fence.current=true;
    try {
      const access=await staff.getFreshAccess();
      if(!mounted.current||!access||access.restaurantId!==rid||access.signal.aborted) return null;
      const record:OwnerRecovery={id:crypto.randomUUID(),operation,targetHash:await recoveryHash(target),expectedVersion};
      if(!mounted.current||access.signal.aborted) return null;
      if(!beginOwnerRecovery(sessionStorage,state.key,record)) {
        setState({...state,record:readOwnerRecovery(sessionStorage,state.key)});return null;
      }
      setState({...state,record});setReviewed(null);return record;
    } catch {if(mounted.current)setFailure(true);return null;}
    finally {fence.current=false;}
  }
  function finish(record:OwnerRecovery) {
    if(!state||!mounted.current) return false;
    try {
      if(!clearOwnerRecovery(sessionStorage,state.key,record.id)) {setFailure(true);return false;}
      setState({...state,record:null});setReviewed(null);setMessage('');return true;
    } catch {setFailure(true);return false;}
  }
  async function check(record:OwnerRecovery) {
    // Always perform a fresh owner-authorized provider read. A newer CAS version
    // proves the old version cannot commit in future, not who performed a write.
    if(record.operation==='settings') {
      const result=await api.getSettings(rid,staff.getFreshAccess);
      if(!result.ok && rootScopeDenied(result.error.code)){staff.invalidateAccess();return null;}
      if(!result.ok || await recoveryHash(rid)!==record.targetHash || result.data.version<=record.expectedVersion)return null;
      const v=result.data;
      return 'Settings version '+v.version+' · '+v.name+' · '+v.brandLabel+' · '+(v.isOpen?'Open':'Closed')+' · Hours: '+(v.hours.map(h=>days[h.day-1]+' '+clock(h.opensMinute)+'–'+clock(h.closesMinute)).join(', ')||'None');
    }
    const result=record.operation==='table'?await api.getTables(rid,staff.getFreshAccess):await api.getMembers(rid,staff.getFreshAccess);
    if(!result.ok){if(rootScopeDenied(result.error.code))staff.invalidateAccess();return null;}
    for(const row of result.data) {
      if(await recoveryHash('id' in row?row.id:row.subject)===record.targetHash && row.version>record.expectedVersion)
        return ('id' in row?'Table '+row.label:'Member '+row.subject)+' · Version '+row.version+' · '+(row.active?'Active':'Inactive')+('role' in row?' · '+row.role:'');
    }
    return null;
  }
  async function review(acknowledge=false) {
    if(!state?.record||fence.current||failure) return;
    fence.current=true;
    try {
      const safe=await check(state.record);
      if(!mounted.current) return;
      if(!safe) {setReviewed(null);setMessage('Original outcome unresolved. No conflicting save is permitted. Manual provider review is required.');return;}
      if(acknowledge && reviewed===safe) {
        if(finish(state.record)) {setRefreshEpoch(n=>n+1);setMessage('Original outcome unproven; newer server version prevents the old write. Review current values before saving.');}
      } else {setReviewed(safe);setMessage('Requires manual review: a newer version prevents the old write, but does not prove its outcome. Review provider values before releasing the fence.');}
    } catch {if(mounted.current)setMessage('Unable to verify the original operation. No conflicting save is permitted.');}
    finally {fence.current=false;}
  }
  return {refreshEpoch,blocked:!state||failure||!!state.record,record:state?.record??null,begin,finish,review,reviewed,message,failure};
}
type RecoveryFence=ReturnType<typeof useOwnerRecovery>;
function OwnerWorkspace({restaurantId}:{restaurantId:string}) {
  const access=useStaffAccess()!;
  const recovery=useOwnerRecovery(restaurantId);
  const dirty=useRef(new Set<string>());
  function markDirty(id:string,value:boolean) {
    if(value) dirty.current.add(id); else dirty.current.delete(id);
    access.setDraftDirty(dirty.current.size>0);
  }
  return <>
    {recovery.failure && <p role="alert">Recovery storage unavailable. Writes disabled.</p>}
    {recovery.record && <section aria-label="Unresolved owner action"><p role="status">An owner action is unresolved or in progress. Conflicting writes are blocked.</p>
      <button type="button" className="live-primary-action" onClick={()=>void recovery.review()}>Check unresolved operation</button>
      {recovery.reviewed && <><p>{recovery.reviewed}</p><button type="button" className="live-primary-action" onClick={()=>void recovery.review(true)}>Acknowledge manual review</button></>}
    </section>}
    {recovery.message && <p role="status">{recovery.message}</p>}
    <SettingsRead restaurantId={restaurantId} getFreshAccess={access.getFreshAccess} fence={recovery} markDirty={value=>markDirty('settings',value)}/>
    <OwnerEntitySection rid={restaurantId} operation="table" fence={recovery} markDirty={markDirty}/>
    <OwnerEntitySection rid={restaurantId} operation="member" fence={recovery} markDirty={markDirty}/>
    <p>Owner identity and invoice configuration require separate verified U1 approval; unavailable here.</p>
    <p>Messaging readiness unavailable — provider integration is pending. No messages can be sent here.</p>
  </>;
}

function SettingsRead({ restaurantId, getFreshAccess, fence, markDirty }: { markDirty:(dirty:boolean)=>void; fence:RecoveryFence; restaurantId: string; getFreshAccess: NonNullable<ReturnType<typeof useStaffAccess>>['getFreshAccess'] }) {
  const staff=useStaffAccess()!;
  const invalidateRef=useRef(staff.invalidateAccess);
  useLayoutEffect(()=>{invalidateRef.current=staff.invalidateAccess;},[staff.invalidateAccess]);
  const accessRef = useRef(getFreshAccess);
  useLayoutEffect(() => { accessRef.current = getFreshAccess; }, [getFreshAccess]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; epoch:number; value: Result<LiveSettings> } | null>(null);
  const [lastGood,setLastGood]=useState<LiveSettings|null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const value = await api.getSettings(restaurantId, () => accessRef.current(), controller.signal);
        if (!controller.signal.aborted) {setResult({ attempt, epoch:fence.refreshEpoch, value });if(value.ok)setLastGood(value.data);else if(rootScopeDenied(value.error.code)){setLastGood(null);invalidateRef.current();}}
      } catch {
        if (!controller.signal.aborted) setResult({ attempt, epoch:fence.refreshEpoch, value: { ok: false, error: { code: 'invalid_request', message: 'Unable to load restaurant settings.', fields: [], kind: 'definitive' } } });
      }
    })();
    return () => controller.abort();
  }, [restaurantId, attempt, fence.refreshEpoch]);

  const value = result?.attempt === attempt && result.epoch===fence.refreshEpoch ? result.value : null;
  return <section aria-labelledby="owner-settings-heading">
    <h2 id="owner-settings-heading">Owner settings</h2>
    {value === null && <LiveFeedback status="loading" message="Loading restaurant settings…" />}
    {value && !value.ok && <LiveFeedback status="unavailable" message={value.error.message} onRetry={() => setAttempt(a => a + 1)} />}
    {lastGood && <SettingsForm initial={lastGood} fence={fence} markDirty={markDirty} readUnavailable={!value?.ok} />}
    {value?.ok && <button type="button" className="live-primary-action" disabled={fence.blocked} onClick={()=>setAttempt(a=>a+1)}>Refresh settings</button>}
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
function SettingsForm({ initial, fence, markDirty, readUnavailable }: { readUnavailable:boolean;initial: LiveSettings; fence:RecoveryFence; markDirty:(dirty:boolean)=>void }) {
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
  const stale=initial.version>server.version;
  const busy = useRef(false);
  const lifecycle = useRef<AbortController | null>(null);
  useLayoutEffect(() => { const controller = new AbortController(); lifecycle.current = controller; return () => controller.abort(); }, []);
  function change(next: Draft) { setDraft(next); markDirty(true); setSubmitted(false); setErrors([]); setStatus(''); }
  function updateHour(index: number, value: HoursDraft) { change({ ...draft, hours: draft.hours.map((h, i) => i === index ? value : h) }); }
  async function save() {
    if (!staff || busy.current || recovery !== 'none' || denied || fence.blocked || stale || readUnavailable) return;
    setSubmitted(false); setStatus('');
    const visibleErrors = validate(draft);
    if (visibleErrors.length) { setErrors(visibleErrors); setErrorEpoch(n => n + 1); setSubmitted(true); return; }
    setErrors([]);
    const input: SettingsUpdate = { name: draft.name, brandLabel: draft.brandLabel, isOpen: draft.isOpen, timezone: server.timezone, expectedVersion: server.version, hours: draft.hours.map(h => ({ day: h.day, opensMinute: minute(h.opens), closesMinute: minute(h.closes) })) };
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    busy.current = true; setPending(true); markDirty(true);
    try {
      const marker=await fence.begin('settings',server.id,server.version);
      if(!marker || signal.aborted) {setStatus('Unable to secure the operation recovery record. No save sent.');return;}
      const result = await api.updateSettings(server.id, staff.getFreshAccess, input, signal);
      if (signal.aborted) return;
      if (result.ok) {
        const expected = server.version + (sameSettings(server, input) ? 0 : 1);
        if (!sameSettings(result.data, input) || result.data.version !== expected) { setRecovery('uncertain'); setStatus('Save response did not match the submitted settings. Check the latest server state.'); }
        else { if(!fence.finish(marker)) {setRecovery('uncertain');setStatus('Save acknowledged, recovery record requires review.');return;} setServer(result.data); setDraft(toDraft(result.data)); setStatus('Settings saved.'); markDirty(false); }
      }
      else if (result.error.kind === 'uncertain') { setRecovery('uncertain'); setStatus('Save outcome uncertain. Check the latest server state before making another change.'); }
      else if (rootScopeDenied(result.error.code)) { fence.finish(marker);setDenied(true);staff.invalidateAccess(); }
      else if (!fence.finish(marker)) {setRecovery('uncertain');setStatus('Recovery record requires review.');}
      else if (result.error.code === 'version_conflict') { setRecovery('conflict'); setStatus('Settings changed since review. Your draft is preserved. Review the latest server state.'); }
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
      if (!result.ok) { if (rootScopeDenied(result.error.code)) {setDenied(true);staff.invalidateAccess();} else setStatus(result.error.message); return; }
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
      {(recovery === 'conflict' || recovery === 'uncertain' || stale) && <button type="button" className="live-primary-action" disabled={pending} onClick={() => void review()}>Check latest settings</button>}
      <LiveSaveButton pending={pending} uncertain={recovery === 'uncertain'} disabled={recovery !== 'none' || fence.blocked || stale || readUnavailable}>Save settings</LiveSaveButton>
    </form>
  </>;
}


type EntityOperation='table'|'member';
type Entity=LiveTable|LiveMember;
type DirtyMarker=(id:string,dirty:boolean)=>void;
const entityTarget=(row:Entity)=>'id' in row?row.id:row.subject;
function OwnerEntitySection({rid,operation,fence,markDirty}:{rid:string;operation:EntityOperation;fence:RecoveryFence;markDirty:DirtyMarker}) {
  const staff=useStaffAccess()!;
  const invalidateRef=useRef(staff.invalidateAccess);
  useLayoutEffect(()=>{invalidateRef.current=staff.invalidateAccess;},[staff.invalidateAccess]);
  const accessRef=useRef(staff.getFreshAccess);
  useLayoutEffect(()=>{accessRef.current=staff.getFreshAccess;},[staff.getFreshAccess]);
  const [attempt,setAttempt]=useState(0);
  const [rows,setRows]=useState<Entity[]|null>(null);
  const [error,setError]=useState('');
  const [createKey,setCreateKey]=useState(0);
  const [reservedTarget,setReservedTarget]=useState<string|null>(null);
  const [denied,setDenied]=useState(false);
  const [loading,setLoading]=useState(true);
  const [loadedEpoch,setLoadedEpoch]=useState(-1);
  useEffect(()=>{
    const controller=new AbortController();
    const get=operation==='table'?api.getTables:api.getMembers;
    void get(rid,()=>accessRef.current(),controller.signal).then(result=>{
      if(controller.signal.aborted)return;
      setLoading(false);setLoadedEpoch(fence.refreshEpoch);
      if(result.ok){setRows(result.data);setError('');}
      else {setError(result.error.message);if(rootScopeDenied(result.error.code)){setDenied(true);setRows(null);invalidateRef.current();}}
    }).catch(()=>{if(!controller.signal.aborted){setLoading(false);setError('Unable to load records.');}});
    return()=>controller.abort();
  },[rid,operation,attempt,fence.refreshEpoch]);
  function update(row:Entity,created:boolean) {
    setRows(current=>[...(current??[]).filter(old=>entityTarget(old)!==entityTarget(row)),row]);
    if(created){setReservedTarget(null);setCreateKey(n=>n+1);}
  }
  const title=operation==='table'?'Tables':'Staff memberships';
  return <section aria-label={title} style={{display:'grid',gap:'1rem',minWidth:0}}>
    <h2>{title}</h2>
    {loading && <LiveFeedback status="loading" message={'Loading '+title.toLowerCase()+'…'}/>}
    {error && <LiveFeedback status="unavailable" message={error} onRetry={()=>{setLoading(true);setAttempt(a=>a+1);}}/>}
    {denied && <p role="status">Owner access denied.</p>}
    {rows && !denied && <>
      <button type="button" className="live-primary-action" disabled={fence.blocked||loading} onClick={()=>{setLoading(true);setAttempt(a=>a+1);}}>Refresh {title.toLowerCase()}</button>
      {rows.length===0 && <p>No {title.toLowerCase()} yet.</p>}
      {rows.filter(row=>entityTarget(row)!==reservedTarget).map(row=><EntityEditor key={entityTarget(row)} rid={rid} operation={operation} initial={row} fence={fence} markDirty={markDirty} onSaved={update} listUnavailable={loading||!!error||loadedEpoch!==fence.refreshEpoch}/>)}
      <EntityEditor key={'new-'+createKey} reserveTarget={setReservedTarget} existingTargets={rows.filter(row=>entityTarget(row)!==reservedTarget).map(entityTarget)} rid={rid} operation={operation} fence={fence} markDirty={markDirty} onSaved={update} listUnavailable={loading||!!error||loadedEpoch!==fence.refreshEpoch}/>
    </>}
  </section>;
}
function EntityEditor({rid,operation,initial,fence,markDirty,onSaved,listUnavailable,reserveTarget,existingTargets=[]}:{reserveTarget?:(target:string|null)=>void;existingTargets?:string[];listUnavailable:boolean;rid:string;operation:EntityOperation;initial?:Entity;fence:RecoveryFence;markDirty:DirtyMarker;onSaved:(row:Entity,created:boolean)=>void}) {
  const staff=useStaffAccess()!;
  const [base,setBase]=useState(initial);
  const [target,setTarget]=useState(()=>initial?entityTarget(initial):operation==='table'?crypto.randomUUID():'');
  const [label,setLabel]=useState(initial&&'label' in initial?initial.label:'');
  const [role,setRole]=useState<LiveMember['role']>(initial&&'role' in initial?initial.role:'order_staff');
  const [active,setActive]=useState(initial?.active??true);
  const [confirmed,setConfirmed]=useState(false);
  const [pending,setPending]=useState(false);
  const [review,setReview]=useState(false);
  const [reviewRow,setReviewRow]=useState<Entity|null>(null);
  const [status,setStatus]=useState('');
  const [denied,setDenied]=useState(false);
  const [errors,setErrors]=useState<FieldError[]>([]);
  const [epoch,setEpoch]=useState(0);
  const lifecycle=useRef<AbortController|null>(null);
  const busy=useRef(false);
  const prefix='rs50-'+operation+'-'+useId();
  useLayoutEffect(()=>{const ctl=new AbortController();lifecycle.current=ctl;return()=>ctl.abort();},[]);
  function changed(){markDirty(prefix,true);setConfirmed(false);setStatus('');setErrors([]);}
  function reject(field:string,message:string){setErrors([{field_id:field,message}]);setEpoch(n=>n+1);}
  const stale=!!initial&&!!base&&initial.version>base.version;
  async function save() {
    if(busy.current||fence.blocked||review||denied||stale||listUnavailable)return;
    const expectedVersion=base?.version??0;
    let input:TableUpdate|MemberUpdate;
    try {
      if(operation==='table') {input={expectedVersion,label,active};tableUpdateWire(input);}
      else {
        if(!/^[A-Za-z0-9._~-]{1,256}$/.test(target)||target==='.'||target==='..'){reject(prefix+'-subject','Enter an exact verified Clerk subject.');return;}
        if(!initial&&!base&&existingTargets.includes(target)){reject(prefix+'-subject','Use the existing membership editor for this subject.');return;}
        if(!confirmed){reject(prefix+'-confirm','Confirm the requested membership change.');return;}
        input={expectedVersion,role,active};memberUpdateWire(input);
      }
    } catch {reject(prefix+'-label','Enter a valid table label (1–30 characters).');return;}
    const signal=lifecycle.current?.signal;
    if(!signal||signal.aborted)return;
    busy.current=true;setPending(true);setErrors([]);setStatus('');
    try {
      const marker=await fence.begin(operation,target,expectedVersion);
      if(!marker||signal.aborted){setStatus('No save sent: recovery fence unavailable.');return;}
      if(!initial)reserveTarget?.(target);
      const result=operation==='table'?await api.updateTable(rid,target,staff.getFreshAccess,input as TableUpdate,signal):await api.updateMember(rid,target,staff.getFreshAccess,input as MemberUpdate,signal);
      if(signal.aborted)return;
      if(result.ok) {
        const row=result.data;
        const identical=!!base&&base.active===active&&(operation==='table'?'label' in base&&base.label===('label' in row?row.label:''):'role' in base&&base.role===role);
        const selfRevoked='subject' in row&&row.subject===staff.actorId&&(!row.active||row.role!=='owner');
        if(row.version!==expectedVersion+(identical?0:1)||!fence.finish(marker)){if(selfRevoked)staff.invalidateAccess();setReview(true);setStatus('Save outcome uncertain. Check the unresolved operation.');return;}
        setBase(row);setConfirmed(false);markDirty(prefix,false);setStatus('Saved.');
        if('label' in row)setLabel(row.label);
        onSaved(row,!initial);
        if(selfRevoked)staff.invalidateAccess();
      } else if(result.error.kind==='uncertain') {setReview(true);setStatus('Save outcome uncertain. Check the unresolved operation.');}
      else if(['staff_auth_required','permission_denied'].includes(result.error.code)){fence.finish(marker);setDenied(true);staff.invalidateAccess();}
      else if(result.error.code==='not_found'){
        // This rejection is definitive but may indicate revoked actor scope.
        // Keep the fence while checking authority and preserve the draft only
        // for an owner confirmed by a fresh root read.
        if(!await confirmOwnerAfterTargetNotFound(rid,staff,signal)){if(!signal.aborted){fence.finish(marker);setDenied(true);staff.invalidateAccess();}return;}
        if(signal.aborted)return;
        if(!fence.finish(marker)){setReview(true);setStatus('Recovery record requires review.');return;}
        if(!initial)reserveTarget?.(null);
        reject(operation==='table'?prefix+'-label':prefix+'-subject','Verified subject or target not found.');
      }
      else if(!fence.finish(marker)){setReview(true);setStatus('Recovery record requires review.');}
      else if(result.error.code==='version_conflict'){setReview(true);setStatus('Changed since review. Check current server values; your draft is preserved.');}
      else {if(!initial)reserveTarget?.(null);reject(operation==='table'?prefix+'-label':prefix+'-subject',result.error.code==='last_owner'?'At least one active owner is required.':result.error.code==='label_conflict'?'Table label already exists.':result.error.message);}
    }catch{if(!signal.aborted){setReview(true);setStatus('Unable to confirm save. Check the unresolved operation.');}}
    finally{busy.current=false;if(!signal.aborted)setPending(false);}
  }
  async function refresh() {
    if(busy.current||fence.blocked)return;
    const signal=lifecycle.current?.signal;if(!signal||signal.aborted)return;
    busy.current=true;setPending(true);
    try {
      const result=operation==='table'?await api.getTable(rid,target,staff.getFreshAccess,signal):await api.getMember(rid,target,staff.getFreshAccess,signal);
      if(signal.aborted)return;
      if(result.ok&&(base?.version??0)<=result.data.version){setReviewRow(result.data);setReview(true);setConfirmed(false);setStatus('Current server version loaded; compare with your draft before saving.');}
      else {
        if(!result.ok){
          if(['staff_auth_required','permission_denied'].includes(result.error.code))staff.invalidateAccess();
          else if(result.error.code==='not_found'&&!await confirmOwnerAfterTargetNotFound(rid,staff,signal)){if(!signal.aborted)staff.invalidateAccess();return;}
        }
        if(!signal.aborted)setStatus('Unable to confirm current server version. No save permitted.');
      }
    }catch{if(!signal.aborted)setStatus('Unable to review current server values.');}
    finally{busy.current=false;if(!signal.aborted)setPending(false);}
  }
  if(denied)return <p role="status">Owner access denied.</p>;
  const isTable=operation==='table';
  return <form aria-label={base?(isTable?'Edit table '+('label' in base?base.label:''):'Edit member '+target):(isTable?'Create table':'Add verified member')} noValidate onSubmit={event=>{event.preventDefault();void save();}} style={{display:'grid',gap:'0.5rem',padding:'0.75rem',minWidth:0,border:'1px solid var(--live-border)',borderRadius:'0.5rem'}}>
    <h3>{base?(isTable?'Table '+('label' in base?base.label:''):target):(isTable?'New table':'New verified member')}</h3>
    {base&&<p>Server version {base.version} · {base.active?'Active':'Inactive'} · {'label' in base?base.label:base.role}</p>}
    <FormErrors key={epoch} errors={errors} submitted={errors.length>0}/>
    <fieldset disabled={pending||review||stale} style={{display:'grid',gap:'0.5rem',minWidth:0}}>
      <legend>{isTable?'Table details':'Membership details'}</legend>
      {isTable?<><label htmlFor={prefix+'-label'}>Table label</label><input id={prefix+'-label'} value={label} onChange={e=>{setLabel(e.target.value);changed();}}/></>:<>
        <label htmlFor={prefix+'-subject'}>Verified Clerk subject</label><input id={prefix+'-subject'} readOnly={!!base} value={target} onChange={e=>{setTarget(e.target.value);changed();}}/>
        <label htmlFor={prefix+'-role'}>Role</label><select id={prefix+'-role'} value={role} onChange={e=>{setRole(e.target.value as LiveMember['role']);changed();}}><option value="order_staff">Order staff</option><option value="cashier">Cashier</option><option value="owner">Owner</option></select>
      </>}
      <label><input type="checkbox" checked={active} onChange={e=>{setActive(e.target.checked);changed();}}/> Active</label>
      {!isTable&&<label><input id={prefix+'-confirm'} type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);markDirty(prefix,true);}}/> Confirm this membership change; provider approval and last-owner protections apply.</label>}
    </fieldset>
    {base&&'url' in base&&<><p style={{overflowWrap:'anywhere'}}>Table link: {base.url}</p><button type="button" className="live-primary-action" onClick={()=>void navigator.clipboard.writeText(new URL(base.url,location.origin).href).then(()=>setStatus('Table link copied.'),()=>setStatus('Unable to copy automatically. Select the displayed URL.'))}>Copy table link</button></>}
    <p role="status">{status}</p>
    {reviewRow&&<section aria-label='Current server record'><p>Version {reviewRow.version} · {'label' in reviewRow?reviewRow.label:reviewRow.role} · {reviewRow.active?'Active':'Inactive'}</p><button type='button' className='live-primary-action' disabled={fence.blocked||pending} onClick={()=>{setBase(reviewRow);setReviewRow(null);setReview(false);setStatus('Draft retained. Save explicitly to apply changes.');}}>Keep draft after review</button></section>}
    {(review||stale)&&<button type="button" className="live-primary-action" disabled={fence.blocked||pending} onClick={()=>void refresh()}>Review latest {operation}</button>}
    <LiveSaveButton pending={pending} disabled={fence.blocked||review||stale||listUnavailable}>{base?'Save '+operation:isTable?'Create table':'Add member'}</LiveSaveButton>
  </form>;
}
