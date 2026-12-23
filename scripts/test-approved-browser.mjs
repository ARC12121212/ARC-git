import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {handleApi} from '../server/api.mjs';
import {adminEmail} from '../server/access.mjs';
import {createPassword} from '../server/passwords.mjs';
const sql=new DatabaseSync(':memory:');
sql.exec('PRAGMA foreign_keys=ON');
for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
class St{constructor(q,a=[]){this.q=q;this.a=a;}bind(...a){return new St(this.q,a);}async first(){return sql.prepare(this.q).get(...this.a)||null;}async all(){return {results:sql.prepare(this.q).all(...this.a)};}async run(){return sql.prepare(this.q).run(...this.a);}}
const DB={prepare:q=>new St(q),batch:async list=>{sql.exec('BEGIN');try{const out=[];for(const st of list)out.push(await st.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
const env={DB,ARC_AUTH_KEY:'fixture-only-browser-test',ARC_PACKAGE_DELIVERY_READY:'1'};
const origin='https://arc-fixture.invalid',pw='Local-browser-test-only-91$';let ip=0;
const pass=await createPassword(pw),t=Date.now();
const mail={owner:adminEmail,paid:'paid@example.invalid',other:'unpaid@example.invalid'};
for(const [id,email] of Object.entries(mail))
 sql.prepare("INSERT INTO access_requests(id,email,name,status,requested_at,updated_at,activated_at,password_hash,password_salt) VALUES (?,?,?,'approved',?,?,?,?,?)").run(id,email,id,1,1,1,pass.hash,pass.salt);
const order=crypto.randomUUID();
sql.prepare("INSERT INTO membership_orders(id,account_id,tier,total_centavos,created_at) VALUES (?,'paid','premium',30000,?)").run(order,t-1000);
sql.prepare("INSERT INTO membership_proofs(order_id,object_key,content_type,size_bytes,sha256,applicant_reference,submitted_at) VALUES (?,?,'image/png',20,?,'TESTAPP',?)").run(order,"test-object","a".repeat(64),t-900);
sql.prepare("INSERT INTO membership_decisions VALUES (?,'owner','approved','TESTREF',30000,'ARC-DEVICE-FIXTURE',?,?, '')").run(order,t-500,t+86400000);
let mf,live=DB;
if(process.argv.includes('--built')){
 const {Miniflare}=await import('miniflare'),root=resolve('dist/server');
 const modules=['index.js',...readdirSync(root,{recursive:true}).filter(x=>x!=='index.js'&&x.endsWith('.js'))].map(x=>({type:'ESModule',path:join(root,x)}));
 mf=new Miniflare({modules,modulesRoot:root,d1Databases:{DB:'arc-browser-management-fixture'},r2Buckets:['BUCKET'],bindings:{ARC_AUTH_KEY:env.ARC_AUTH_KEY,ARC_PACKAGE_DELIVERY_READY:'1'},compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat']});
 live=await mf.getD1Database('DB');
 try{
  for(const type of ['table','view','index','trigger'])for(const {sql:ddl} of sql.prepare("SELECT sql FROM sqlite_master WHERE type=? AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all(type))await live.prepare(ddl).run();
  for(const table of ['site_settings','access_requests','membership_orders','membership_proofs','membership_decisions']){
   for(const row of sql.prepare('SELECT * FROM '+table).all()){
    const columns=Object.keys(row);
    await live.prepare('INSERT INTO '+table+'('+columns.join(',')+') VALUES ('+columns.map(()=>'?').join(',')+')').bind(...Object.values(row)).run();
   }
  }
 }catch(e){await mf.dispose();throw e;}
}
try{
function jar(ua='Chrome/135.0 Android'){return {ua,jar:new Map()};}
async function call(b,path,body,source=origin){
 const request=new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{Origin:source,'Content-Type':'application/json','User-Agent':b.ua,Cookie:[...b.jar.values()].join('; '),'CF-Connecting-IP':'fixture-'+(++ip)},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const r=mf?await mf.dispatchFetch(request.url,{method:request.method,headers:Object.fromEntries(request.headers),...(body===undefined?{}:{body:JSON.stringify(body)})}):await handleApi(request,env);
 for(const raw of r.headers.getSetCookie()){
  const a=raw.split(';')[0],k=a.split('=')[0];
  if(raw.includes('Max-Age=0'))b.jar.delete(k);else b.jar.set(k,a);
 }
 return {code:r.status,data:await r.json()};
}
const login=(b,user='paid',path='/api/access/request',password=pw)=>call(b,path,{email:mail[user],password});
const allowed=async b=>(await call(b,'/api/access/me')).data.allowed;
const A=jar(),B=jar('Version/18.1 Safari/604 Macintosh'),C=jar(),D=jar(),owner=jar(),owner2=jar(),U=jar();
assert.equal((await login(owner,'owner','/api/access/admin-signin')).code,200);
assert.equal((await login(owner2,'owner','/api/access/admin-signin')).code,200);
assert(await allowed(owner));assert(await allowed(owner2));
assert.equal((await call(owner,'/api/access/me')).data.examLayoutPreview,true,'Verified owner sees the new interface');
assert.equal((await login(A)).code,200);assert(await allowed(A));
assert.equal((await call(A,'/api/access/me')).data.examLayoutPreview,true,'Paid reviewees see the new interface');
assert.equal((await call(A,'/api/access/me')).data.isAdmin,false);
assert.notEqual((await call(jar(),'/api/access/me')).data.examLayoutPreview,true,'Anonymous visitors have no account layout flag');
assert(A.jar.has('arc_approved_browser'));
assert.equal((await login(B,'paid','/api/access/membership-signin')).code,200);
assert(!await allowed(A),'Signing in on the second approved browser revokes the first');assert(await allowed(B));
assert([401,403].includes((await call(A,'/api/study')).code),'The other browser cannot fetch study data');
assert.equal((await login(C,'paid','/api/access/membership-signin','wrong')).code,401);
assert(!C.jar.has('arc_device_support'));
assert.equal((await call(C,'/api/access/device-support')).code,401);
const deny=await login(C,'paid','/api/access/membership-signin');
assert.equal(deny.code,403);
assert.equal(deny.data.error,'Maximum device limit reached. Please contact the administrator.');
assert.equal(deny.data.code,'device_limit');assert(C.jar.has('arc_device_support'));
assert(!C.jar.has('arc_membership_browse'));assert(!await allowed(A));assert(await allowed(B),'Rejected third browser does not revoke current access');
const stolen=jar();
stolen.jar.set('arc_membership_browse',B.jar.get('arc_membership_browse'));
assert(!await allowed(stolen),'Study session needs its registered browser cookie');
stolen.jar.set('arc_approved_browser',A.jar.get('arc_approved_browser'));
assert(!await allowed(stolen),'Even another authorized browser cannot reuse this session token');
assert.equal((await call(C,'/api/access/device-support',{message:'Need another device.'},'https://other.invalid')).code,403);
assert.equal((await call(C,'/api/access/device-support',{message:'Need another device.'})).code,200);
assert.equal((await login(D)).code,403);
assert.deepEqual((await call(D,'/api/access/device-support')).data.messages,[]);
assert.equal((await call(C,'/api/admin/access/device-support')).code,401);
const inbox=(await call(owner,'/api/admin/access/device-support')).data.threads;
assert.equal(inbox.length,1);assert.equal(inbox[0].account_id,'paid');
const repliesDue='/api/admin/access/device-support?awaitingReply=1';
assert.equal((await call(C,repliesDue)).code,401);
assert([401,403].includes((await call(A,repliesDue)).code),'A signed-in reviewee cannot read the owner inbox');
const due=(await call(owner,repliesDue)).data;
assert.equal(due.hasMore,false);
assert.deepEqual(due.threads.map(t=>t.id),[inbox[0].id]);
assert.equal(due.threads[0].account_id,'paid');
assert(!('email' in due.threads[0])&&!('message' in due.threads[0]));

const panel='/api/admin/access/paid/browser-controls';
assert.equal((await call(C,panel)).code,401);
assert.equal((await call(owner,panel)).data.threads.length,1);
assert.equal((await call(owner,panel)).data.deviceCount,2);
assert.equal((await call(owner,panel)).data.devices.length,2);
assert.equal((await call(owner,'/api/admin/access/other/browser-controls')).data.threads.length,0);
if(mf)assert.equal((await call(owner,'/api/admin/membership/orders')).data.reviewed[0].supportWaiting,true);

const thread='/api/admin/access/device-support/'+inbox[0].id;
assert.equal((await call(owner,thread,{message:'I can reset it now.'})).code,200);
assert.deepEqual((await call(owner,repliesDue)).data,{threads:[],hasMore:false});
assert.equal((await call(owner,'/api/admin/access/device-support')).data.threads.length,1,'The full Accounts inbox keeps replied conversations');

if(mf)assert.equal((await call(owner,'/api/admin/membership/orders')).data.reviewed[0].supportWaiting,false);
assert.equal((await call(C,'/api/access/device-support')).data.messages[1].message,'I can reset it now.');
assert.equal((await call(owner,'/api/admin/access/paid/logout-sessions',{})).code,200);
assert(!await allowed(A));assert(!await allowed(B));assert.equal((await login(C)).code,403);
assert.equal((await login(A)).code,200);assert.equal((await login(B)).code,200);
const previousA=A.jar.get('arc_membership_browse');
assert.equal((await login(A)).code,200);assert(!await allowed(B));assert(await allowed(A));
const oldA=jar();oldA.jar.set('arc_approved_browser',A.jar.get('arc_approved_browser'));oldA.jar.set('arc_membership_browse',previousA);
assert(!await allowed(oldA),'Same-browser sign-in replaces its own prior session');
assert.equal((await call(C,'/api/admin/access/paid/reset-browser',{})).code,401);
assert.equal((await call(owner,'/api/admin/access/paid/reset-browser',{})).code,200);
assert(!await allowed(A));assert(!await allowed(B));
assert.equal((await call(C,'/api/access/device-support')).data.messages.length,2);
assert.equal((await login(B)).code,200);assert(await allowed(B));assert.equal((await login(C)).code,200);assert(!await allowed(B));assert(await allowed(C));assert.equal((await login(A)).code,403);assert(await allowed(C));
assert.equal((await live.prepare("SELECT COUNT(*) as n FROM approved_browser_devices WHERE account_id='paid'").first()).n,2);
assert.equal((await call(owner,'/api/admin/access/owner/reset-browser',{})).code,403);
assert.equal((await login(U,'other','/api/access/membership-signin')).code,200);
assert(U.jar.has('arc_approved_browser'));
const lockedView=(await call(U,'/api/access/me')).data;
assert.equal(lockedView.examLayoutPreview,true,'Locked reviewees also see the new catalog layout');
assert.equal(lockedView.allowed,false);assert.equal(lockedView.membershipBrowse,true);assert.equal(lockedView.isAdmin,false);
const otherBrowser=jar(),thirdOther=jar();
assert.equal((await login(otherBrowser,'other')).code,200);
assert.equal((await call(U,'/api/access/me')).data.membershipBrowse,undefined,'Unpaid browsers also cannot remain signed in simultaneously');
assert.equal((await call(otherBrowser,'/api/access/me')).data.allowed,false);
assert.equal((await login(thirdOther,'other')).code,403);
assert.equal((await call(thirdOther,'/api/access/device-support',{message:'Manual access support.'})).code,200);
assert.deepEqual((await call(owner,repliesDue)).data.threads.map(t=>t.account_id),['other'],'A support message does not require a matching payment');
await live.prepare("UPDATE access_requests SET password_hash='different' WHERE id='paid'").run();
assert.equal((await call(C,'/api/access/device-support')).code,401,'Credential changes revoke prior support tickets');
assert.equal((await live.prepare("SELECT COUNT(*) n FROM review_sessions WHERE request_id='paid' AND verified_at IS NOT NULL").first()).n,1);
console.log('PASS two saved browsers; one active sign-in; third denied; session isolation; support; scoped logout/reset; owner and locked accounts');

}finally{if(mf)await mf.dispose();}
