/** CON-41: explicit same-origin live transport; no fallback, cache or automatic retry. */
import { decodeTable, decodeTables, decodeMember, decodeMembers, tableUpdateWire, memberUpdateWire, memberSubject, type TableUpdate, type MemberUpdate, decodeMenu, decodeMenuItem, decodeOrderDetail, decodeOwnMembershipList, decodeReceipt, decodeSettings, record, uuid, version, type Result, type LiveError, type LiveMenuItem, type SettingsUpdate, type MenuUpdate, type AvailabilityUpdate, type SubmitOrder, type PaymentReversal } from './live-types';

export type StaffAccess = { token: string; restaurantId: string; signal: AbortSignal };
export type FreshStaffAccess = () => Promise<StaffAccess | null>;
type Transport = typeof fetch;
type Options = { signal?: AbortSignal; access?: FreshStaffAccess; recovery?: boolean; key?: string; body?: string;successStatus?:number };
const BASE = '/api/orderly/live';
const TIMEOUT_MS = 10_000;
const failure = (code: string, message: string, kind: LiveError['kind'], fields: string[] = []): Result<never> => ({ok:false,error:{code,message,fields,kind}});
const uncertainty = (code: string, message: string) => failure(code,message,'uncertain');
function segment(value: string): string {
  if (typeof value !== 'string' || value.length > 100 || !/^[A-Za-z0-9._~-]+$/.test(value) || value === '.' || value === '..') throw new Error('Invalid path identifier');
  return value;
}
function subjectSegment(value:string) {
  memberSubject(value);
  if (!/^[A-Za-z0-9._~-]+$/.test(value) || value === '.' || value === '..') throw new Error('Invalid path identifier');
  return value;
}
const guest = (rid: string) => `/restaurants/${segment(rid)}`;
const staff = (rid: string) => `/staff${guest(rid)}`;
// Only documented no-commit codes can make a sent mutation definitive, and never settle an earlier uncertain attempt.
const businessErrors: Record<number, readonly string[]> = {
  400:['invalid_request_origin'],401:['staff_auth_required','guest_session_required'],403:['permission_denied','origin_forbidden'],404:['not_found'],409:['version_conflict','cart_conflict','quote_changed','approval_stale','idempotency_conflict','last_owner','label_conflict','already_paid','already_reversed'],413:['request_too_large'],422:['invalid_input','money_out_of_range'],429:['rate_limited'],
};
const availabilityErrors: Record<number, readonly string[]> = {502:['upstream_unavailable','upstream_redirect_rejected'],503:['storage_unavailable','identity_unavailable','pricing_unconfigured','invalid_config','live_disabled'],504:['upstream_timeout']};
const messages: Record<number,string> = {400:'Invalid request',401:'Sign in required',403:'No access',404:'Not found',409:'Changed since review',413:'Request body exceeds 64 KiB',422:'Check highlighted fields',429:'Try later'};
function httpError(status: number, payload: unknown, mutation: boolean, recovery: boolean): Result<never> {
  try {
    const error = record(record(payload).error);
    const {code,fields,message,request_id} = error;
    if (typeof code === 'string' && businessErrors[status]?.includes(code) && typeof message === 'string' && typeof request_id === 'string' && request_id.length > 0 && Array.isArray(fields) && fields.every(f => typeof f === 'string' && /^[A-Za-z0-9_.\[\]-]{1,200}$/.test(f))) {
      return failure(code,messages[status],mutation && recovery ? 'uncertain' : 'definitive',fields);
    }
    if (typeof code === 'string' && availabilityErrors[status]?.includes(code)) return failure(code,'Live service unavailable',mutation ? 'uncertain' : 'definitive');
  } catch { /* Never expose a malformed/raw response. */ }
  return failure('http_error','Live service unavailable',mutation ? 'uncertain' : 'definitive');
}
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve,reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener('abort',abort,{once:true});
    promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
  });
}
function menuWire(item: LiveMenuItem) {
  const wire = {id:uuid(item.id),name:item.name,description:item.description,price_cents:item.priceCents,image_emoji:item.imageEmoji,popular:item.popular,available:item.available,modifier_groups:item.modifierGroups.map(g=>({id:g.id,name:g.name,type:g.type,required:g.required,min_selected:g.minSelected,max_selected:g.maxSelected,default_option_id:g.defaultOptionId,options:g.options.map(o=>({id:o.id,name:o.name,price_delta_cents:o.priceDeltaCents,available:o.available}))}))};
  decodeMenuItem(wire);
  return wire;
}
/** Caller owns and persists the key and original inputs outside component render. Rehydrate with recovery=true. */
export type PreparedCommand<T> = Readonly<{ key: string; restaurantId: string; path: string; body: string; execute: (signal?: AbortSignal) => Promise<Result<T>> }>;
export function createLiveApi(transport: Transport = fetch) {
  async function request<T>(method: 'GET'|'PUT'|'POST', path: string, rid: string, decode: (value: unknown) => T, options: Options = {}): Promise<Result<T>> {
    const mutation = method !== 'GET';
    const protectedStaff = path.startsWith('/staff/');
    const beforehand = (code:string,message:string) => failure(code,message,mutation && options.recovery ? 'uncertain' : 'definitive');
    let sent = false;
    let signal: AbortSignal | undefined;
    try {
      const timeout = AbortSignal.timeout(TIMEOUT_MS);
      signal = options.signal ? AbortSignal.any([options.signal,timeout]) : timeout;
      if (signal.aborted) return beforehand('cancelled','Request cancelled');
      const headers: Record<string,string> = {Accept:'application/json'};
      if (protectedStaff) {
        if (!options.access) return beforehand('staff_auth_required','Staff access unavailable');
        const access = await abortable(options.access(),signal);
        if (signal.aborted) return beforehand('cancelled','Request cancelled');
        if (!access || access.restaurantId !== rid || access.signal.aborted || typeof access.token !== 'string' || !/^[!-~]{1,16384}$/.test(access.token)) return beforehand('staff_auth_required','Staff access unavailable');
        signal = AbortSignal.any([signal,access.signal]);
        if (signal.aborted) return beforehand('cancelled','Request cancelled');
        headers.Authorization = `Bearer ${access.token}`;
      }
      if (options.body !== undefined) headers['Content-Type'] = 'application/json';
      if (options.key !== undefined) headers['Idempotency-Key'] = options.key;
      sent = true;
      const response = await abortable(transport(BASE+path,{method,headers,body:options.body,signal,credentials:protectedStaff ? 'omit' : 'same-origin',cache:'no-store',mode:'same-origin',redirect:'error'}),signal);
      if (signal.aborted) return failure('cancelled','Request cancelled',mutation ? 'uncertain' : 'definitive');
      const payload: unknown = await abortable(response.json(),signal);
      if (signal.aborted) return failure('cancelled','Request cancelled',mutation ? 'uncertain' : 'definitive');
      if (!response.ok) return httpError(response.status,payload,mutation,options.recovery === true);
      try {
        if (options.successStatus!==undefined ? response.status!==options.successStatus : response.status !== 200 && !(mutation && response.status === 201)) throw new Error('Unexpected success status');
        return {ok:true,data:decode(payload)};
      }
      catch { return failure('invalid_response','Invalid live service response',mutation ? 'uncertain' : 'definitive'); }
    } catch {
      const code = signal?.aborted ? (signal.reason?.name === 'TimeoutError' ? 'timeout' : 'cancelled') : 'transport_error';
      return failure(code,code === 'cancelled' ? 'Request cancelled' : 'Live service unavailable',mutation && (sent || options.recovery) ? 'uncertain' : 'definitive');
    }
  }
  const staffRequest = <T>(method:'GET'|'PUT',rid:string,suffix:string,access:FreshStaffAccess,decode:(v:unknown)=>T,signal?:AbortSignal,body?:object,successStatus?:number) => request(method,staff(rid)+suffix,rid,decode,{access,signal,successStatus,body:body === undefined ? undefined : JSON.stringify(body)});
  function prepare<T>(rid:string,path:string,key:string,body:object,decode:(value:unknown)=>T,access:FreshStaffAccess|undefined,recovery:boolean): PreparedCommand<T> {
    uuid(key);
    const serialized = JSON.stringify(body);
    let unresolved = recovery;
    let pending = false;
    let originalScope: AbortSignal | undefined;
    // A prepared staff operation must never migrate to a new selected authority.
    const scopedAccess: FreshStaffAccess | undefined = access && (async () => {
      const current = await access();
      if (!current || current.restaurantId !== rid || current.signal.aborted || (originalScope && originalScope !== current.signal)) return null;
      originalScope = current.signal;
      return current;
    });
    return Object.freeze({key,restaurantId:rid,path:BASE+path,body:serialized,async execute(signal?:AbortSignal) {
      if (pending) return uncertainty('command_pending','Original command is still pending');
      pending = true;
      try {
        const result = await request('POST',path,rid,decode,{key,body:serialized,access:scopedAccess,signal,recovery:unresolved});
        unresolved = !result.ok && result.error.kind === 'uncertain';
        return result;
      } finally { pending = false; }
    }});
  }
  return {
    // Own membership bootstrap remains owned by CON-08; no parallel token acquisition.
    decodeOwnMembershipList,
    getSettings: (rid:string,access:FreshStaffAccess,signal?:AbortSignal) => staffRequest('GET',rid,'/settings',access,v=>decodeSettings(v,rid),signal),
    updateSettings(rid:string,access:FreshStaffAccess,input:SettingsUpdate,signal?:AbortSignal) {
      const body = {expected_version:version(input.expectedVersion),name:input.name,brand_label:input.brandLabel,is_open:input.isOpen,timezone:input.timezone,hours:input.hours.map(h=>({day:h.day,opens_minute:h.opensMinute,closes_minute:h.closesMinute}))};
      decodeSettings({id:rid,ordering_enabled:false,version:body.expected_version,name:body.name,brand_label:body.brand_label,is_open:body.is_open,timezone:body.timezone,hours:body.hours},rid);
      return staffRequest('PUT',rid,'/settings',access,v=>decodeSettings(v,rid),signal,body,200);
    },
    getTables: (rid:string,access:FreshStaffAccess,signal?:AbortSignal) => staffRequest('GET',rid,'/tables',access,v=>decodeTables(v,rid),signal),
    getTable: (rid:string,target:string,access:FreshStaffAccess,signal?:AbortSignal) => staffRequest('GET',rid,'/tables/'+uuid(target),access,v=>decodeTable(v,rid,target),signal),
    updateTable(rid:string,target:string,access:FreshStaffAccess,input:TableUpdate,signal?:AbortSignal) {
      const body = tableUpdateWire(input);
      return staffRequest('PUT',rid,'/tables/'+uuid(target),access,v=>{
        const row=decodeTable(v,rid,target);
        if(row.label!==body.label || row.active!==body.active || (row.version!==body.expected_version && row.version!==body.expected_version+1)) throw new Error('Invalid acknowledgement');
        return row;
      },signal,body,body.expected_version===0?201:200);
    },
    getMembers: (rid:string,access:FreshStaffAccess,signal?:AbortSignal) => staffRequest('GET',rid,'/members',access,v=>decodeMembers(v,rid),signal),
    getMember: (rid:string,target:string,access:FreshStaffAccess,signal?:AbortSignal) => staffRequest('GET',rid,'/members/'+subjectSegment(target),access,v=>decodeMember(v,rid,target),signal),
    updateMember(rid:string,target:string,access:FreshStaffAccess,input:MemberUpdate,signal?:AbortSignal) {
      const body=memberUpdateWire(input);
      return staffRequest('PUT',rid,'/members/'+subjectSegment(target),access,v=>{
        const row=decodeMember(v,rid,target);
        if(row.role!==body.role || row.active!==body.active || (row.version!==body.expected_version && row.version!==body.expected_version+1)) throw new Error('Invalid acknowledgement');
        return row;
      },signal,body,body.expected_version===0?201:200);
    },
    getMenu: (rid:string,access:FreshStaffAccess,signal?:AbortSignal) => staffRequest('GET',rid,'/menu',access,v=>decodeMenu(v,rid),signal),
    updateMenuItem(rid:string,access:FreshStaffAccess,itemId:string,input:MenuUpdate,signal?:AbortSignal) {
      if (uuid(itemId) !== input.item.id) throw new Error('Invalid item identifier');
      return staffRequest('PUT',rid,`/menu/${itemId}`,access,v=>decodeMenu(v,rid),signal,{expected_catalog_version:version(input.expectedCatalogVersion),item:menuWire(input.item)});
    },
    updateAvailability(rid:string,access:FreshStaffAccess,itemId:string,input:AvailabilityUpdate,signal?:AbortSignal) {
      if (typeof input.available !== 'boolean') throw new Error('Invalid availability');
      return staffRequest('PUT',rid,`/menu/${uuid(itemId)}/availability`,access,v=>decodeMenu(v,rid),signal,{expected_catalog_version:version(input.expectedCatalogVersion),available:input.available});
    },
    // CON-18 receipt transport only; actual order provider belongs to RS-18, not RS-41.
    prepareOrder(rid:string,key:string,input:SubmitOrder,recovery=false) {
      if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0 || !/^[a-f0-9]{64}$/.test(input.quoteDigest) || (input.fulfillment !== 'dine_in' && input.fulfillment !== 'takeaway') || (input.fulfillment === 'dine_in' ? input.tableId === null : input.tableId !== null) || (input.promotionCode !== null && typeof input.promotionCode !== 'string')) throw new Error('Invalid order command');
      return prepare(rid,guest(rid)+'/orders',key,{expected_revision:input.expectedRevision,quote_digest:input.quoteDigest,fulfillment:input.fulfillment,table_id:input.tableId === null ? null : uuid(input.tableId),promotion_code:input.promotionCode},v=>decodeReceipt(v,rid),undefined,recovery);
    },
    preparePaymentReversal(rid:string,oid:string,key:string,access:FreshStaffAccess,input:PaymentReversal,recovery=false) {
      if (typeof input.reason !== 'string' || !input.reason.trim() || [...input.reason].length > 500) throw new Error('Invalid reversal reason');
      return prepare(rid,staff(rid)+`/orders/${uuid(oid)}/payment-reversals`,key,{expected_version:version(input.expectedVersion),payment_event_id:uuid(input.paymentEventId),reason:input.reason},v=>decodeOrderDetail(v,rid,oid),access,recovery);
    },
  };
}
