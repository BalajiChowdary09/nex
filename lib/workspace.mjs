const headers={'Cache-Control':'private, no-store'};
const json=(x,status=200)=>Response.json(x,{status,headers});
const fail=(error,status=400)=>json({error},status);
const fields={
 tasks:'title category notes estimate priority completed dueDate',
 habits:'name color icon unit target',
 notes:'title body color pinned',
 events:'title day time kind notes',
 profile:'name title theme accent avatarHue focusWork focusShort focusLong',
 sessions:'minutes mode label'
};
export async function handle(req,who,db){
 if(!who?.userId)return fail('Sign in to your account.',401);
 const url=new URL(req.url), method=req.method, owner=who.userId;
 const [,,route,key]=url.pathname.split('/');
 const kind=route==='focus'?'sessions':route;
 const stmt=(sql,...args)=>db.prepare(sql).bind(owner,...args);
 const now=new Date().toISOString();
 const profile={name:who.fullName||who.email.split('@')[0],title:'',avatarHue:224,theme:'dark',accent:'blue',focusWork:25,focusShort:5,focusLong:15};
 const user=p=>({...profile,...p,email:who.email,id:owner});
 const timeline=async()=> (await stmt("SELECT payload FROM records WHERE owner=? AND kind='activity' ORDER BY rowid DESC LIMIT 100").all()).results.map(r=>JSON.parse(r.payload));
 const enabled=async()=> (await stmt("SELECT payload FROM records WHERE owner=? AND kind='privacy' AND id='history'").first())?.payload!=='off';
 if(route==='history'&&method==='GET')return json({items:await timeline(),enabled:await enabled()});
 if(method==='GET'&&['bootstrap','export'].includes(route)){
  const data={user:user({}),tasks:[],notes:[],habits:[],habitLogs:[],events:[],sessions:[]};
  const rows=await stmt("SELECT kind,payload FROM records WHERE owner=? AND kind NOT IN ('activity','privacy') ORDER BY rowid DESC").all();
  for(const r of rows.results){const v=JSON.parse(r.payload);if(r.kind==='profile')data.user=user(v);else data[r.kind].push(v)}
  if(route==='export'&&url.searchParams.get('format')==='csv'){
   const k=url.searchParams.get('scope'),list=data[k==='focus'?'sessions':k==='habits'?'habitLogs':k];
   if(!Array.isArray(list))return fail('Unknown export');
   const cols=Object.keys(list[0]||{}),cell=x=>{let s=String(x??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
   return new Response([cols,...list.map(v=>cols.map(c=>v[c]))].map(r=>r.map(cell).join(',')).join('\r\n'),{headers:{...headers,'Content-Type':'text/csv'}});
  }
  if(route==='export'){data.activity=await timeline();data.historyEnabled=await enabled()}
  return json(data)
 }
 if((!Object.hasOwn(fields,kind)&&route!=='history')||!['POST','PATCH','DELETE'].includes(method))return fail('Unknown request',404);
 if(req.headers.get('x-nexora')!=='1'||req.headers.get('sec-fetch-site')==='cross-site')return fail('Use the dashboard to save changes.',403);
 const body=await req.json().catch(()=>({}));
 if(!body||typeof body!=='object'||JSON.stringify(body).length>120000)return fail('Invalid or oversized entry');
 if(route==='history'){
  if(method==='PATCH'&&typeof body.enabled==='boolean'){
   await stmt("INSERT OR REPLACE INTO records(owner,kind,id,payload) VALUES(?,'privacy','history',?)",body.enabled?'on':'off').run();
   return json({enabled:body.enabled})
  }
  if(method==='DELETE'&&body.confirm===true){
   await stmt("DELETE FROM records WHERE owner=? AND kind='activity'").run();
   return json({ok:true})
  }
  return fail('Select a history option.')
 }
 const id=kind==='profile'?'settings':method==='POST'?crypto.randomUUID():key||body.id;
 if(!id||typeof id!=='string')return fail('Missing entry');
 const read=async(k,i)=>{const r=await stmt('SELECT payload FROM records WHERE owner=? AND kind=? AND id=?',k,i).first();return r?JSON.parse(r.payload):null};
 const save=(k,i,v)=>stmt('INSERT INTO records(owner,kind,id,payload) VALUES(?,?,?,?) ON CONFLICT(owner,kind,id) DO UPDATE SET payload=excluded.payload',k,i,JSON.stringify(v));
 const del=(k,i)=>stmt('DELETE FROM records WHERE owner=? AND kind=? AND id=?',k,i);
 const commit=async(operations,action)=>{
  const entry={id:crypto.randomUUID(),kind,action,at:now,ref:id};
  const add=stmt("INSERT INTO records(owner,kind,id,payload) SELECT ?, 'activity', ?, ? WHERE NOT EXISTS (SELECT 1 FROM records WHERE owner=? AND kind='privacy' AND id='history' AND payload='off')",entry.id,JSON.stringify(entry),owner);
  const trim=stmt("DELETE FROM records WHERE owner=? AND kind='activity' AND rowid IN (SELECT rowid FROM records WHERE owner=? AND kind='activity' ORDER BY rowid DESC LIMIT -1 OFFSET 100)",owner);
  await db.batch([...operations,add,trim])
 };
 if(method==='DELETE'){
  if(kind==='profile')await stmt("DELETE FROM records WHERE owner=? AND kind NOT IN ('profile','privacy')").run();
  else if(!(await read(kind,id)))return json({ok:true});
  else if(kind==='habits')await commit([del(kind,id),stmt("DELETE FROM records WHERE owner=? AND kind='habitLogs' AND json_extract(payload,'$.habitId')=?",id)],"deleted");
  else await commit([del(kind,id)],"deleted");
  return json({ok:true})
 }
 const old=await read(kind,id);
 if(method==='PATCH'&&!old&&kind!=='profile')return fail('Entry no longer exists. Refresh the dashboard.',404);
 if(kind==='habits'&&method==='PATCH'&&body.day){
  const day=body.day,logId=id+'_'+day;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return fail('Invalid day');
  const present=await read('habitLogs',logId);
  if(present)await commit([del('habitLogs',logId)],'unchecked');
  else await commit([save('habitLogs',logId,{id:logId,userId:owner,habitId:id,day,value:1,createdAt:now})],'checked');
  return json({day,value:present?0:1})
 }
 const v=old||{id,userId:owner,createdAt:now,...(kind==='tasks'?{completed:false,completedAt:null}:kind==='notes'?{pinned:false}:{})};
 for(const f of fields[kind].split(' '))if(Object.hasOwn(body,f)){
  if(typeof body[f]==='object'&&body[f]!==null)return fail('Invalid field');
  v[f]=body[f]
 }
 if(kind==='tasks'&&'completed' in body)v.completedAt=v.completed?(v.completedAt||now):null;
 if(kind==='notes')v.updatedAt=now;
 if(kind==='sessions'){v.startedAt=new Date(Date.now()-Number(v.minutes)*60000).toISOString();v.endedAt=now}
 if(kind==='profile'&&'name'in v&&!String(v.name||'').trim())return fail('Enter your name');
 const action=kind==='sessions'?'logged':kind==='profile'?'updated':!old?'created':kind==='tasks'&&'completed' in body?(v.completed?'completed':'reopened'):'updated';
 await commit([save(kind,id,v)],action);
 return kind==='profile'?json({user:user(v)}):json({[kind.slice(0,-1)]:v})
}
