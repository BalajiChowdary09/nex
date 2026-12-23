import {getChatGPTUser,chatGPTSignInPath,chatGPTSignOutPath} from './chatgpt-auth';
export const dynamic='force-dynamic';
export default async function Page(){
 const user=await getChatGPTUser();
 const link=(tab:string)=>user?'/workspace#'+tab:chatGPTSignInPath('/workspace#'+tab);
 return <div className="nx-home"><div className="nx-wrap">
 <nav><a className="nx-brand" href="/"><b>N</b>NEXORA</a><div className="nx-links"><a href={link('privacy')}>Privacy</a><a href={link('history')}>History</a><a target="_top" href={user?chatGPTSignOutPath('/'):chatGPTSignInPath('/')}>{user?'Sign out':'Sign in'}</a></div></nav>
 <main><section className="nx-hero"><div><small>PERSONAL WORKSPACE</small>
 <h1>Plan your day.<br/><span>Keep your focus.</span></h1>
 <p>Organize deadlines, track habits and make time for focused work. Your progress stays with your account.</p>
 <a className="nx-cta" target="_top" href={link('overview')}>{user?'Open my dashboard':'Sign in with ChatGPT'} <span>→</span></a></div>
 <svg viewBox="0 0 480 380" aria-hidden="true"><defs>
 <radialGradient id="sky" cx=".34" cy=".2" r=".75"><stop stopColor="#c1eaff"/><stop offset=".25" stopColor="#6596ff"/><stop offset=".7" stopColor="#4634af"/><stop offset="1" stopColor="#131a45"/></radialGradient>
 <linearGradient id="orb"><stop stopColor="#4380ff"/><stop offset=".5" stopColor="#a3e3ff"/><stop offset="1" stopColor="#9b7afc"/></linearGradient></defs>
 {Array.from({length:91},(_,i)=><circle key={i} cx={(i*173)%468+6} cy={(i*i*67+i*5)%364+8} fill="#b1ccff" opacity={.18+i%5*.13} r={i%8===0?1.6:.72}/>)}
 <g transform="translate(240 193) rotate(-24)">{[0,1,2,3].map(i=><ellipse key={i} rx={233-i*21} ry={119-i*12} stroke="url(#orb)" strokeOpacity={.35+i*.1} fill="none"/>)}
 <circle r="113" fill="url(#sky)" stroke="#90b8ff"/><path d="M-212 0a212 107 0 0 0 424 0" stroke="url(#orb)" strokeWidth="2" fill="none"/><path d="M-170 0a170 83 0 0 0 340 0" stroke="#c6bcff" fill="none"/><circle cx="0" cy="107" r="7" fill="#bceaff"/><circle cx="-212" cy="0" r="14" fill="url(#sky)"/><circle cx="170" cy="0" r="8" fill="url(#sky)"/></g>
 <path d="M206 191l23 24 49-55" fill="none" stroke="white" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round"/></svg>
 </section><section className="nx-cards">{[['tasks','Tasks & deadlines','Set due dates and choose what to do next.'],['history','Activity history','Review recent changes by date or category.'],['privacy','Privacy & data','Pause history, clear entries or export a copy.']].map(([key,name,desc],i)=><a key={key} href={link(key)}><small>0{i+1}　↗</small><h2>{name}</h2><p>{desc}</p></a>)}</section></main>
 <footer><span>© 2026 NEXORA</span><span>{user?'Signed in with ChatGPT':'Restricted access · ChatGPT sign-in required'}</span></footer>
 </div></div>
}
