import { decodeOwnMemberships } from './staff-session';

/** CON-41 live-v1 wire decoders. Never use the mock USD receipt decoder here. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: LiveError };
export type LiveError = { code: string; message: string; fields: string[]; kind: 'definitive' | 'uncertain' };
export type Decoder<T> = (value: unknown) => T;
const invalid = (): never => { throw new Error('Invalid live-v1 payload'); };
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
const string = (min = 0, max = Infinity): Decoder<string> => value =>
  typeof value === 'string' && [...value].length >= min && [...value].length <= max ? value : invalid();
const label = (max: number): Decoder<string> => value => {
  const text = string(1, max)(value);
  return text.trim() && !/[\p{C}\p{Zl}\p{Zp}]/u.test(text) ? text : invalid();
};
const bool: Decoder<boolean> = value => typeof value === 'boolean' ? value : invalid();
const integer = (min: number, max = Number.MAX_SAFE_INTEGER): Decoder<number> => value =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max ? value : invalid();
const oneOf = <T extends string | number>(...values: readonly T[]): Decoder<T> => value => {
  const found = values.find(candidate => candidate === value);
  return found === undefined ? invalid() : found;
};
const nullable = <T>(decode: Decoder<T>): Decoder<T | null> => value => value === null ? null : decode(value);
const list = <T>(decode: Decoder<T>, max = Infinity, min = 0): Decoder<T[]> => value =>
  Array.isArray(value) && value.length >= min && value.length <= max ? value.map(decode) : invalid();
const field = <T>(name: string, decode: Decoder<T>) => ({ name, decode });
type Fields = Record<string, { name: string; decode: Decoder<unknown> }>;
/** Explicit per-field mapping, no generic case conversion of untrusted data. */
function shape<F extends Fields>(fields: F): Decoder<{ [K in keyof F]: ReturnType<F[K]['decode']> }> {
  return value => {
    const input = record(value);
    if (Object.keys(input).length !== Object.keys(fields).length) return invalid();
    const output = Object.fromEntries(Object.entries(fields).map(([key, {name, decode}]) => {
      if (!Object.hasOwn(input, name)) return invalid();
      return [key, decode(input[name])];
    }));
    // Object.fromEntries loses the mapped type; every value above is decoded by its exact field decoder.
    return output as { [K in keyof F]: ReturnType<F[K]['decode']> };
  };
}
const id = label(100);
export const uuid: Decoder<string> = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value) ? value : invalid();
export const version = integer(1);
const money = integer(0, 2147483647);
const utc: Decoder<string> = value => {
  const text = string(1, 64)(value);
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(text) && Number.isFinite(Date.parse(text)) ? text : invalid();
};
const unique = <T>(values: T[], key: (value: T) => string): T[] => new Set(values.map(key)).size === values.length ? values : invalid();
const option = shape({id:field('id',id), name:field('name',label(120)), priceDeltaCents:field('price_delta_cents',money), available:field('available',bool)});
const groupShape = shape({id:field('id',id),name:field('name',label(120)),type:field('type',oneOf('single','multiple')),required:field('required',bool),minSelected:field('min_selected',integer(0)),maxSelected:field('max_selected',integer(1,30)),defaultOptionId:field('default_option_id',nullable(id)),options:field('options',list(option,30,1))});
function group(value: unknown) {
  const g = groupShape(value);
  unique(g.options, o => o.id);
  if (g.minSelected > g.maxSelected || g.maxSelected > g.options.length || g.minSelected > g.options.filter(o => o.available).length || (g.required && g.minSelected < 1)) return invalid();
  if (g.type === 'single' ? g.maxSelected !== 1 || (g.defaultOptionId !== null && !g.options.some(o => o.id === g.defaultOptionId && o.available)) : g.defaultOptionId !== null) return invalid();
  return g;
}
const itemShape = shape({id:field('id',string(1,100)),name:field('name',label(120)),description:field('description',string(0,1000)),priceCents:field('price_cents',money),imageEmoji:field('image_emoji',string(0,16)),popular:field('popular',bool),available:field('available',bool),modifierGroups:field('modifier_groups',list(group,20))});
export function decodeMenuItem(value: unknown) {
  const item = itemShape(value);
  unique(item.modifierGroups, g => g.id);
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(item.description) || /[\x00-\x1f\x7f-\x9f]/.test(item.imageEmoji)) return invalid();
  return item;
}
export type LiveMenuItem = ReturnType<typeof decodeMenuItem>;
const menuShape = shape({restaurantId:field('restaurant_id',id),catalogVersion:field('catalog_version',version),items:field('items',list(decodeMenuItem))});
export function decodeMenu(value: unknown, rid: string) {
  const menu = menuShape(value);
  if (menu.restaurantId !== rid) return invalid();
  unique(menu.items, item => item.id);
  return menu;
}
export type LiveMenu = ReturnType<typeof decodeMenu>;
const interval = shape({day:field('day',integer(1,7)),opensMinute:field('opens_minute',integer(0,1439)),closesMinute:field('closes_minute',integer(1,1440))});
const settingsShape = shape({id:field('id',id),name:field('name',label(120)),brandLabel:field('brand_label',label(60)),isOpen:field('is_open',bool),orderingEnabled:field('ordering_enabled',bool),timezone:field('timezone',oneOf('Asia/Kolkata')),version:field('version',version),hours:field('hours',list(interval,14))});
export function decodeSettings(value: unknown, rid: string) {
  const settings = settingsShape(value);
  if (settings.id !== rid || settings.hours.some((h,i,a) => h.opensMinute >= h.closesMinute || a.some((other,j) => j !== i && h.day === other.day && h.opensMinute < other.closesMinute && other.opensMinute < h.closesMinute))) return invalid();
  return settings;
}
export type LiveSettings = ReturnType<typeof decodeSettings>;
export type SettingsUpdate = Pick<LiveSettings,'name'|'brandLabel'|'isOpen'|'timezone'|'hours'> & {expectedVersion:number};
export type MenuUpdate = {expectedCatalogVersion:number;item:LiveMenuItem};
export type AvailabilityUpdate = {expectedCatalogVersion:number;available:boolean};
const selection = shape({groupId:field('group_id',id),optionIds:field('option_ids',list(id,30))});
const line = shape({id:field('id',id),restaurantId:field('restaurant_id',id),menuItemId:field('menu_item_id',id),quantity:field('quantity',integer(1,10)),modifiers:field('modifiers',list(selection,20)),specialInstructions:field('special_instructions',nullable(string(0,500))),name:field('name',label(120)),unitMinor:field('unit_minor',money),lineMinor:field('line_minor',money)});
const totals = shape({currency:field('currency',oneOf('INR')),subtotalMinor:field('subtotal_minor',money),discountMinor:field('discount_minor',money),taxMinor:field('tax_minor',money),chargesMinor:field('charges_minor',money),totalMinor:field('total_minor',money)});
const identity: Decoder<Record<string,string>> = value => Object.fromEntries(Object.entries(record(value)).map(([k,v]) => [k,string()(v)]));
const receiptShape = shape({schemaVersion:field('schema_version',oneOf(1)),kind:field('kind',oneOf('live-v1')),id:field('id',uuid),createdAt:field('created_at',utc),paymentInstruction:field('payment_instruction',oneOf('Pay at restaurant')),fulfillment:field('fulfillment',oneOf('dine_in','takeaway')),tableId:field('table_id',nullable(uuid)),restaurantId:field('restaurant_id',id),restaurantName:field('restaurant_name',label(120)),tableLabel:field('table_label',nullable(label(30))),items:field('items',list(line,50)),totals:field('totals',totals),pricingVersion:field('pricing_version',version),promotionCode:field('promotion_code',nullable(string())),offerVersion:field('offer_version',nullable(version)),businessIdentity:field('business_identity',identity),synthetic:field('synthetic',bool)});
export function decodeReceipt(value: unknown, rid: string, oid?: string) {
  const receipt = receiptShape(value);
  if (receipt.restaurantId !== rid || (oid !== undefined && receipt.id !== oid) || receipt.items.some(item => item.restaurantId !== rid || item.unitMinor * item.quantity !== item.lineMinor)) return invalid();
  unique(receipt.items, item => item.id);
  for (const item of receipt.items) { unique(item.modifiers, m => m.groupId); for (const m of item.modifiers) unique(m.optionIds, o => o); }
  const t = receipt.totals;
  if (receipt.items.reduce((sum,item) => sum + item.lineMinor,0) !== t.subtotalMinor || t.discountMinor > t.subtotalMinor || t.subtotalMinor - t.discountMinor + t.taxMinor + t.chargesMinor !== t.totalMinor) return invalid();
  if (receipt.fulfillment === 'dine_in' ? receipt.tableId === null || receipt.tableLabel === null : receipt.tableId !== null || receipt.tableLabel !== null) return invalid();
  return receipt;
}
export type LiveReceipt = ReturnType<typeof decodeReceipt>;
export type SubmitOrder = {expectedRevision:number;quoteDigest:string;fulfillment:'dine_in'|'takeaway';tableId:string|null;promotionCode:string|null};
export function decodeOwnMembershipList(value: unknown) {
  const memberships = decodeOwnMemberships(value);
  if (!memberships) return invalid();
  return {memberships: memberships.map(m => ({restaurantId:m.restaurant_id,role:m.role,version:m.version}))};
}
const operation = shape({status:field('status',oneOf('Submitted','Accepted','Preparing','Ready','Completed','Rejected','Cancelled')),version:field('version',version),reason:field('reason',nullable(string(0,500))),updatedAt:field('updated_at',utc)});
const payment = shape({status:field('status',oneOf('Unpaid','Paid')),amountMinor:field('amount_minor',money),currency:field('currency',oneOf('INR')),activePaymentEventId:field('active_payment_event_id',nullable(uuid)),settlementRequired:field('settlement_required',bool)});
const event = shape({id:field('id',uuid),kind:field('kind',string(1)),at:field('at',utc),actor:field('actor',string(1)),reason:field('reason',nullable(string()))});
export function decodeOrderDetail(value: unknown, rid: string, oid: string) {
  const detail = shape({receipt:field('receipt',v => decodeReceipt(v,rid,oid)),operation:field('operation',operation),payment:field('payment',payment),events:field('events',list(event))})(value);
  unique(detail.events, e => e.id);
  return detail;
}
export type OrderDetail = ReturnType<typeof decodeOrderDetail>;
export type PaymentReversal = {expectedVersion:number;paymentEventId:string;reason:string};

// CON-12 and CON-06 owner responses: exact shape, tenant and target binding.
const tableShape = shape({id:field('id',uuid),restaurantId:field('restaurant_id',id),label:field('label',label(30)),active:field('active',bool),version:field('version',version),url:field('url',string(1,2048))});
export function decodeTable(value: unknown, rid: string, target?: string) {
  const table = tableShape(value);
  const path = '/r/' + encodeURIComponent(rid) + '?table=' + table.id;
  // The frozen synthetic fixture uses example.invalid; the provider returns a relative path.
  if (table.restaurantId !== rid || (target !== undefined && table.id !== target) || (table.url !== path && table.url !== 'https://example.invalid' + path)) return invalid();
  return {...table,url:path};
}
export type LiveTable = ReturnType<typeof decodeTable>;
export type TableUpdate = {expectedVersion:number;label:string;active:boolean};
export function decodeTables(value:unknown,rid:string) {
  return shape({tables:field('tables',v=>unique(list(item=>decodeTable(item,rid))(v), item=>item.id))})(value).tables;
}
export const memberSubject = label(256);
const role = oneOf('owner','order_staff','cashier');
const memberShape = shape({restaurantId:field('restaurant_id',id),subject:field('clerk_user_id',memberSubject),role:field('role',role),active:field('active',bool),version:field('version',version)});
export function decodeMember(value:unknown,rid:string,target?:string) {
  const member = memberShape(value);
  if (member.restaurantId !== rid || (target !== undefined && member.subject !== target)) return invalid();
  return member;
}
export type LiveMember = ReturnType<typeof decodeMember>;
export type MemberUpdate = {expectedVersion:number;role:LiveMember['role'];active:boolean};
export function decodeMembers(value:unknown,rid:string) {
  return shape({memberships:field('memberships',v=>unique(list(item=>decodeMember(item,rid))(v),item=>item.subject))})(value).memberships;
}
export function tableUpdateWire(input: TableUpdate) {
  const normalized = label(30)(input.label).normalize('NFC').trim().replace(/\s+/gu,' ');
  return {expected_version:integer(0)(input.expectedVersion),label:label(30)(normalized),active:bool(input.active)};
}
export function memberUpdateWire(input: MemberUpdate) {
  return {expected_version:integer(0)(input.expectedVersion),role:role(input.role),active:bool(input.active)};
}
