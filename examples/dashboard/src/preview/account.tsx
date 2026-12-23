import {useState,useEffect} from 'react';
import {History,ShieldCheck,Download,Trash2,ClipboardCheck,NotebookPen,CalendarDays,Flame,Timer,Settings2,ArrowRight,Pause,Play,Search} from 'lucide-react';
import {useStore} from './store';
const types={tasks:['Task',ClipboardCheck],events:['Event',CalendarDays],habits:['Habit',Flame],notes:['Note',NotebookPen],sessions:['Focus session',Timer],profile:['Profile',Settings2]} as const;
type Entry={id:string,kind:keyof typeof types,action:string,at:string,ref:string};
export function Account({privacy,go}:{privacy:boolean,go:(v:any)=>void}){
 const {data,send,toast}=useStore();
 const [state,set]=useState<{enabled:boolean,items:Entry[]}|null>(null),[error,fail]=useState(false),[busy,lock]=useState(false),[confirm,ask]=useState(false);
 const [type,filter]=useState(''),[query,search]=useState(''),[period,range]=useState(0);
 useEffect(()=>{let alive=true;send<any>('/api/history').then(x=>{if(alive)x?set(x):fail(true)});return()=>{alive=false}},[send]);
 if(!state||!data)return <div className="nx-box">{error?'History unavailable. Refresh to retry.':'Loading your settings…'}</div>;
 const {enabled,items}=state;
 async function change(clear=false){
  lock(true);
  const r=await send('/api/history',clear?'DELETE':'PATCH',clear?{confirm:true}:{enabled:!enabled});
  if(r){set(clear?{enabled,items:[]}:{enabled:!enabled,items});ask(false);toast(clear?'History cleared':enabled?'History paused':'History resumed')}
  lock(false)
 }
 async function download(){
  try{const r=await fetch('/api/export?format=json');if(!r.ok)throw Error();
   const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='nexora-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }catch{toast('Could not download your data.',{tone:'warn'})}
 }
 const title=(i:Entry)=>{if(i.kind==='profile')return '';const v=(data[i.kind] as any[]).find(t=>t.id===i.ref);return v?.title||v?.name||v?.label||''};
 const list=items.filter(i=>(!type||i.kind===type)&&(!period||Date.now()-Date.parse(i.at)<period*86400000)&&[types[i.kind][0],i.action,title(i)].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
 const day=(i:Entry)=>new Date(i.at).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
 return <div className="nx-page">
 <div className="nx-intro"><div><small>MY ACCOUNT</small><h2>{privacy?'Privacy & data':'Activity history'}</h2><p>{privacy?'Choose what your workspace remembers.':'Review your latest changes across devices.'}</p></div>
 <button onClick={()=>go(privacy?'history':'privacy')}>{privacy?<History/>:<ShieldCheck/>}{privacy?'View history':'Privacy controls'}</button></div>
 {privacy?<><div className="nx-box">
 <div className="nx-item"><ShieldCheck/><div><h3>Account access</h3><p>ChatGPT handles sign-in. Other dashboard accounts have separate records. Site administrators with database access may be able to read stored data.</p></div></div>
 <div className="nx-item"><History/><div><h3>Activity history · {enabled?'On':'Paused'}</h3><p>Keep the last 100 changes with the action, time, category and record ID. Titles come from current items. Pausing keeps previous entries and lets you continue saving work.</p></div><button disabled={busy} onClick={()=>change()}>{enabled?<Pause/>:<Play/>}{enabled?'Pause':'Resume'}</button></div>
 <div className="nx-item"><Download/><div><h3>Download your data</h3><p>Get a JSON copy of your profile, workspace and activity. Keep the downloaded file private.</p></div><button onClick={download}>Export JSON</button></div>
 <div className="nx-item"><Trash2/><div><h3>Clear activity history</h3><p>{confirm?'Permanently remove all your history entries? This cannot be undone.':'Your tasks, notes, habits, sessions and calendar entries stay in place.'}</p></div>{confirm&&<button onClick={()=>ask(false)}>Cancel</button>}<button className="nx-danger" disabled={!items.length||busy} onClick={()=>confirm?change(true):ask(true)}>{confirm?'Confirm deletion':'Clear history'}</button></div>
 </div><div className="nx-box"><h3>Storage and deletion</h3><p>Your records are saved in a hosted database under your account ID. NEXORA stores display preferences in your browser. The daily briefing uses local rules. Exported copies and any earlier demo data saved in your browser are separate.</p><p>To erase workspace entries and activity while keeping your profile and account, open Settings and choose Erase workspace data.</p><button onClick={()=>go('settings')}>Open settings <ArrowRight/></button></div></>:
 <div className="nx-box">
 <div className="nx-filters"><label><Search/><input placeholder="Search activity" aria-label="Search activity" value={query} onChange={e=>search(e.target.value)}/></label>
 <select aria-label="Activity type" value={type} onChange={e=>filter(e.target.value)}><option value="">All activity</option>{Object.entries(types).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}</select>
 <select aria-label="Time range" value={period} onChange={e=>range(Number(e.target.value))}><option value="0">All dates</option><option value="1">Last 24 hours</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></div>
 <p>{enabled?'Recording is on':'Recording paused'} · {list.length} of {items.length} entries · Up to 100 saved</p>
 {!list.length&&<div className="nx-empty"><History/><h3>{items.length?'No matching activity':enabled?'Your history starts here':'History is paused'}</h3><p>{items.length?'Try a different date or search.':enabled?'Create your first task to see it in this timeline.':'Resume recording in Privacy to see new changes.'}</p><button onClick={()=>items.length?(filter(''),range(0),search('')):go(enabled?'tasks':'privacy')}>{items.length?'Reset filters':enabled?'Open tasks':'Privacy controls'}</button></div>}
 {list.map((i,n)=>{const [label,Icon]=types[i.kind];return <div key={i.id}>{(!n||day(list[n-1])!==day(i))&&<small className="nx-day">{day(i)}</small>}<div className="nx-item"><Icon/><div><h3>{label} {i.action}</h3>{title(i)&&<p>{title(i)}</p>}</div><time dateTime={i.at}>{new Date(i.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time></div></div>})}</div>}
 </div>
}
