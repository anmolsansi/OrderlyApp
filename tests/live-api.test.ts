import { describe, expect, it, vi } from 'vitest';
import { createLiveApi } from '../lib/live-api';
import { decodeMenu, decodeReceipt, decodeSettings } from '../lib/live-types';
import fixture from './fixtures/restaurant-service/v1.json';

const rid = 'r-demo';
const key = '00000004-1111-4111-8111-111111111111';
const oid = fixture.core.receipt.id;
const tableId = fixture.core.receipt.table_id;
const body = () => ({expectedRevision:1,quoteDigest:'a'.repeat(64),fulfillment:'dine_in' as const,tableId,promotionCode:null});
const wire = (id:string) => { const found = fixture.wire_cases.find(c => c.id === id); if (!found) throw new Error('Missing fixture'); return found; };
const response = (data:unknown,status=200) => Response.json(data,{status});
const error = (code:string, fields:string[] = []) => ({error:{code,message:'Safe message',fields,request_id:'synthetic'}});
const access = (controller = new AbortController(), restaurantId=rid) => async () => ({restaurantId,token:'synthetic-token',signal:controller.signal});
const transport = () => vi.fn<typeof fetch>();

describe('CON-41 live runtime decoding', () => {
  it('maps the shared live receipt fixture and preserves integer INR amounts and schema', () => {
    const value = decodeReceipt(fixture.core.receipt,rid);
    expect(value).toMatchObject({id:oid,schemaVersion:1,kind:'live-v1',restaurantId:rid,tableId,totals:{currency:'INR',totalMinor:1200},items:[{menuItemId:'i-one',unitMinor:1200,lineMinor:1200}]});
  });
  it.each([['wrong schema',{schema_version:2}],['foreign restaurant',{restaurant_id:'r-other'}],['invalid id',{id:'opaque'}],['wrong currency',{totals:{...fixture.core.receipt.totals,currency:'USD'}}],['float money',{totals:{...fixture.core.receipt.totals,total_minor:1200.5}}],['missing amount',{totals:{...fixture.core.receipt.totals,total_minor:undefined}}],['overflow',{totals:{...fixture.core.receipt.totals,total_minor:2147483648}}],['foreign line',{items:[{...fixture.core.receipt.items[0],restaurant_id:'r-other'}]}]])('rejects %s',(_,change) => {
    expect(()=>decodeReceipt({...fixture.core.receipt,...change},rid)).toThrow('Invalid live-v1 payload');
  });
  it('maps actual CON-09/10 fixture fields without confusing opaque reads with UUID writes',()=>{
    const menu=decodeMenu(wire('CON-10-1').response,rid);
    expect(menu).toMatchObject({restaurantId:rid,catalogVersion:1,items:[{id:'i-one',priceCents:1200}]});
    expect(decodeSettings(wire('CON-09-1').response,rid)).toMatchObject({id:rid,version:1,brandLabel:'Demo Kitchen',orderingEnabled:false});
  });
});

describe('CON-41 same-origin commands',()=>{
  it('uses original operation, target, body and key for explicit replay after malformed success',async()=>{
    const send=transport().mockResolvedValueOnce(response({...fixture.core.receipt,schema_version:2},201)).mockResolvedValueOnce(response(fixture.core.receipt));
    const input=body(); const command=createLiveApi(send).prepareOrder(rid,key,input); input.expectedRevision=9;
    expect(await command.execute()).toMatchObject({ok:false,error:{kind:'uncertain',code:'invalid_response'}});
    expect(send).toHaveBeenCalledTimes(1);
    expect(await command.execute()).toMatchObject({ok:true,data:{id:oid}});
    const [path,init]=send.mock.calls[0];
    expect(path).toBe(wire('CON-18-1').gateway_path);
    expect(init).toMatchObject({method:'POST',credentials:'same-origin',cache:'no-store',mode:'same-origin',redirect:'error',headers:{'Idempotency-Key':key}});
    expect(JSON.parse(String(init?.body))).toEqual(wire('CON-18-1').request);
    expect(send.mock.calls[1][1]?.body).toBe(init?.body);
    expect(send.mock.calls[1][1]?.headers).toEqual(init?.headers);
    expect(init?.headers).not.toHaveProperty('Authorization');
  });
  it.each([502,503,504,500])('does not retry an HTTP %s mutation',async status=>{
    const send=transport().mockResolvedValue(response(error('upstream_unavailable'),status));
    expect(await createLiveApi(send).prepareOrder(rid,key,body()).execute()).toMatchObject({ok:false,error:{kind:'uncertain'}});
    expect(send).toHaveBeenCalledTimes(1);
  });
  it.each([[404,'not_found'],[409,'version_conflict'],[422,'invalid_input']] as const)('retains structured %s rejection fields',async(status,code)=>{
    const send=transport().mockResolvedValue(response(error(code,['expected_revision']),status));
    expect(await createLiveApi(send).prepareOrder(rid,key,body()).execute()).toMatchObject({ok:false,error:{kind:'definitive',code,fields:['expected_revision']}});
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('network failure then identity loss cannot resolve original uncertainty',async()=>{
    const send=transport().mockRejectedValueOnce(new Error('do not expose credentials')).mockResolvedValueOnce(response(error('guest_session_required'),401));
    const command=createLiveApi(send).prepareOrder(rid,key,body());
    expect(await command.execute()).toMatchObject({ok:false,error:{kind:'uncertain'}});
    expect(await command.execute()).toMatchObject({ok:false,error:{code:'guest_session_required',kind:'uncertain'}});
    expect(send.mock.calls[0][1]?.headers).toEqual(send.mock.calls[1][1]?.headers);
  });
  it('abort after send stays uncertain and does not allocate a new action key',async()=>{
    const ctl=new AbortController(); const send=transport().mockImplementation(async()=>{ctl.abort(); return response(fixture.core.receipt);});
    expect(await createLiveApi(send).prepareOrder(rid,key,body()).execute(ctl.signal)).toMatchObject({ok:false,error:{kind:'uncertain'}});
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1]?.headers).toHaveProperty('Idempotency-Key',key);
  });
  it('does not treat unrecognized or malformed 4xx as a definitive mutation rejection',async()=>{
    const send=transport().mockResolvedValue(response({error:{code:'not_found'}},404));
    expect(await createLiveApi(send).prepareOrder(rid,key,body()).execute()).toMatchObject({ok:false,error:{kind:'uncertain'}});
  });
  it('uses exact reversal method and path with fresh staff authority, not demo authority',async()=>{
    const send=transport().mockResolvedValue(response(wire('CON-23-1').response));
    const command=createLiveApi(send).preparePaymentReversal(rid,oid,key,access(),{expectedVersion:3,paymentEventId:'00000011-1111-4111-8111-111111111111',reason:'Synthetic correction'});
    expect(await command.execute()).toMatchObject({ok:true,data:{receipt:{id:oid}}});
    expect(send.mock.calls[0][0]).toBe(wire('CON-23-1').gateway_path);
    expect(send.mock.calls[0][1]).toMatchObject({method:'POST',credentials:'omit',headers:{Authorization:'Bearer synthetic-token','Idempotency-Key':key}});
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toEqual(wire('CON-23-1').request);
  });
});

describe('CON-41 staff settings and menu',()=>{
  it('gets a fresh token per protected request and maps the catalog version, sends no guest cookie',async()=>{
    const send=transport().mockImplementation(async()=>response(wire('CON-10-1').response));
    const get=vi.fn(access()); const api=createLiveApi(send);
    expect(await api.getMenu(rid,get)).toMatchObject({ok:true,data:{catalogVersion:1}});
    await api.getMenu(rid,get);
    expect(get).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][1]).toMatchObject({method:'GET',credentials:'omit',cache:'no-store',headers:{Authorization:'Bearer synthetic-token'}});
  });
  it('serializes settings from the approved fixture, without sending read-only fields',async()=>{
    const send=transport().mockResolvedValue(response(wire('CON-09-1').response));
    const settings=decodeSettings(wire('CON-09-1').response,rid);
    expect(await createLiveApi(send).updateSettings(rid,access(),{...settings,expectedVersion:settings.version})).toMatchObject({ok:true,data:{version:1}});
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toEqual(wire('CON-09-1').request);
    expect(send.mock.calls[0][0]).toBe(wire('CON-09-1').gateway_path);
  });
  it('uses expected catalog version unchanged and does not retry conflicts',async()=>{
    const send=transport().mockResolvedValue(response(error('version_conflict',['expected_catalog_version']),409));
    expect(await createLiveApi(send).updateAvailability(rid,access(),oid,{expectedCatalogVersion:7,available:false})).toMatchObject({ok:false,error:{kind:'definitive',fields:['expected_catalog_version']}});
    expect(send.mock.calls[0][0]).toBe(`/api/orderly/live/staff/restaurants/${rid}/menu/${oid}/availability`);
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toEqual({expected_catalog_version:7,available:false});
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('does not send a wrong-restaurant or unavailable token',async()=>{
    const send=transport(); const api=createLiveApi(send);
    expect(await api.getMenu(rid,access(new AbortController(),'r-other'))).toMatchObject({ok:false,error:{code:'staff_auth_required'}});
    expect(await api.getMenu(rid,async()=>null)).toMatchObject({ok:false});
    expect(send).not.toHaveBeenCalled();
  });
  it('discards a delayed response after staff scope is invalidated even if transport ignores abort',async()=>{
    const controller=new AbortController(); const send=transport().mockImplementation(async()=>{controller.abort();return response(wire('CON-10-1').response);});
    expect(await createLiveApi(send).getMenu(rid,access(controller))).toMatchObject({ok:false,error:{code:'cancelled'}});
    expect(send.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
  it('rejects a response scoped to a different restaurant',async()=>{
    const send=transport().mockResolvedValue(response({...decodeMenu(wire('CON-10-1').response,rid),restaurant_id:'r-other'}));
    expect(await createLiveApi(send).getMenu(rid,access())).toMatchObject({ok:false,error:{code:'invalid_response'}});
  });
});

describe('CON-41 gateway integration and lifecycle',()=>{
  it('passes adapter requests through the actual gateway allowlist and staff header isolation', async()=>{
    const {NextRequest}=await import('next/server');
    const {GET}=await import('../app/api/orderly/[...path]/route');
    vi.stubEnv('ORDERLY_API_ORIGIN','https://api.orderly.test');
    const upstream=vi.spyOn(globalThis,'fetch').mockResolvedValue(response(wire('CON-10-1').response));
    try {
      const browser:typeof fetch=async (url,init)=>{
        const path=String(url);
        const headers=new Headers(init?.headers); headers.set('origin','https://orderly.test'); headers.set('cookie','guest=synthetic');
        return GET(new NextRequest(`https://orderly.test${path}`,{...init,signal:init?.signal ?? undefined,headers}),{params:Promise.resolve({path:path.slice('/api/orderly/'.length).split('/')})});
      };
      expect(await createLiveApi(browser).getMenu(rid,access())).toMatchObject({ok:true,data:{catalogVersion:1}});
      expect(String(upstream.mock.calls[0][0])).toBe('https://api.orderly.test/v1/live/staff/restaurants/r-demo/menu');
      const forwarded=new Headers(upstream.mock.calls[0][1]?.headers);
      expect(forwarded.get('authorization')).toBe('Bearer synthetic-token');
      expect(forwarded.has('cookie')).toBe(false);
    } finally { upstream.mockRestore(); vi.unstubAllEnvs(); }
  });
  it('aborts a pending token acquisition without transmitting stale credentials',async()=>{
    const ctl=new AbortController(); const send=transport();
    let release!: (value:Awaited<ReturnType<ReturnType<typeof access>>>)=>void;
    const slow=()=>new Promise<Awaited<ReturnType<ReturnType<typeof access>>>>(resolve=>{release=resolve;});
    const pending=createLiveApi(send).getMenu(rid,slow,ctl.signal);
    ctl.abort();
    expect(await pending).toMatchObject({ok:false,error:{code:'cancelled'}});
    release(await access()());
    expect(send).not.toHaveBeenCalled();
  });
  it('rejects concurrent execution while retaining the original key',async()=>{
    let release!: (value:Response)=>void;
    const send=transport().mockImplementation(()=>new Promise<Response>(resolve=>{release=resolve;}));
    const command=createLiveApi(send).prepareOrder(rid,key,body());
    const original=command.execute();
    expect(await command.execute()).toMatchObject({ok:false,error:{kind:'uncertain',code:'command_pending'}});
    expect(send).toHaveBeenCalledTimes(1);
    release(response(fixture.core.receipt,201));
    expect(await original).toMatchObject({ok:true});
  });
  it('does not mark a rehydrated command definitive after unauthorized replay',async()=>{
    const send=transport().mockResolvedValue(response(error('guest_session_required'),401));
    expect(await createLiveApi(send).prepareOrder(rid,key,body(),true).execute()).toMatchObject({ok:false,error:{kind:'uncertain'}});
  });
  it('uses the existing own-membership decoder, maps output without tokens',()=>{
    expect(createLiveApi(transport()).decodeOwnMembershipList(wire('CON-06-1').response)).toEqual({memberships:[{restaurantId:rid,role:'owner',version:1}]});
  });
  it('rejects opaque item IDs for writes while retaining INR and nullable defaults',async()=>{
    const send=transport().mockResolvedValue(response(wire('CON-10-1').response));
    const api=createLiveApi(send);const item=decodeMenu(wire('CON-10-1').response,rid).items[0];
    expect(()=>api.updateMenuItem(rid,access(),item.id,{expectedCatalogVersion:1,item})).toThrow();
    expect(send).not.toHaveBeenCalled();
    await api.updateMenuItem(rid,access(),oid,{expectedCatalogVersion:1,item:{...item,id:oid}});
    expect(JSON.parse(String(send.mock.calls[0][1]?.body))).toMatchObject({expected_catalog_version:1,item:{id:oid,price_cents:1200,modifier_groups:[]}});
  });
});

describe('CON-41 credential scope fencing',()=>{
  it('never sends a staff request with guest credentials even if access is unavailable at runtime',async()=>{
    const send=transport();
    // Deliberately exercise an invalid JS caller rather than relying only on TS types.
    const invalidAccess=undefined as unknown as Parameters<ReturnType<typeof createLiveApi>['getMenu']>[1];
    expect(await createLiveApi(send).getMenu(rid,invalidAccess)).toMatchObject({ok:false,error:{code:'staff_auth_required'}});
    expect(send).not.toHaveBeenCalled();
  });
  it('refuses a prepared staff replay across a new authority scope for the same restaurant',async()=>{
    const first=new AbortController(), second=new AbortController(); let scope=first;
    const get=()=>access(scope)();
    const send=transport().mockRejectedValue(new Error('synthetic failure'));
    const command=createLiveApi(send).preparePaymentReversal(rid,oid,key,get,{expectedVersion:3,paymentEventId:'00000011-1111-4111-8111-111111111111',reason:'Synthetic correction'});
    expect(await command.execute()).toMatchObject({ok:false,error:{kind:'uncertain'}});
    first.abort(); scope=second;
    expect(await command.execute()).toMatchObject({ok:false,error:{kind:'uncertain',code:'staff_auth_required'}});
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('RS-50 owner operations',()=>{
  it('uses exact table fixture routes, payload and scoped bearer',async()=>{
    const send=transport().mockResolvedValueOnce(response(wire('CON-12-1').response)).mockResolvedValueOnce(response(wire('CON-12-2').response));
    const api=createLiveApi(send);
    expect(await api.getTables(rid,access())).toMatchObject({ok:true,data:[{id:tableId,restaurantId:rid}]});
    expect(await api.updateTable(rid,tableId!,access(),{expectedVersion:1,label:'T1',active:true})).toMatchObject({ok:true});
    expect(send.mock.calls[1][0]).toBe(wire('CON-12-2').gateway_path);
    expect(JSON.parse(String(send.mock.calls[1][1]?.body))).toEqual(wire('CON-12-2').request);
  });
  it('rejects foreign table acknowledgement and retains uncertainty',async()=>{
    const send=transport().mockResolvedValue(response({...wire('CON-12-2').response,restaurant_id:'r-other'}));
    expect(await createLiveApi(send).updateTable(rid,tableId!,access(),{expectedVersion:1,label:'T1',active:true})).toMatchObject({ok:false,error:{kind:'uncertain'}});
  });
  it('uses membership fixture and rejects wrong staff scope before send',async()=>{
    const send=transport().mockResolvedValue(response(wire('CON-06-2').response));
    const api=createLiveApi(send);
    expect(await api.updateMember(rid,'clerk-synthetic-owner',access(),{expectedVersion:1,role:'owner',active:true})).toMatchObject({ok:true});
    expect(send.mock.calls[0][0]).toBe(wire('CON-06-2').gateway_path);
    expect(await api.getMembers(rid,access(new AbortController(),'other'))).toMatchObject({ok:false,error:{code:'staff_auth_required'}});
    expect(send).toHaveBeenCalledTimes(1);
  });
});

it('RS-50 create/update acknowledgement must have exact HTTP success status',async()=>{
  const send=transport().mockResolvedValue(response(wire('CON-12-2').response,200));
  expect(await createLiveApi(send).updateTable(rid,tableId!,access(),{expectedVersion:0,label:'T1',active:true})).toMatchObject({ok:false,error:{kind:'uncertain'}});
  send.mockResolvedValue(response(wire('CON-12-2').response,201));
  expect(await createLiveApi(send).updateTable(rid,tableId!,access(),{expectedVersion:1,label:'T1',active:true})).toMatchObject({ok:false,error:{kind:'uncertain'}});
});
