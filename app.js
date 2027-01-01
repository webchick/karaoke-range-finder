{
const $=i=>document.getElementById(i), KEY='karaoke-range', LO=36, HI=84, root=document.documentElement;
const DB=SONGS.map(([title,artist,year,l,h,fame,src])=>({id:title+'|'+artist,title,artist,year,lo:midi(l),hi:midi(h),fame,src,secs:LENGTHS[title],call:CALL[title],drag:DRAG[title],crowd:PARTY.has(title)&&LENGTHS[title]<=255&&!DRAG[title],rap:src==='rap',parts:DUETS[title]?.map(([n,a,b])=>a?{name:n,lo:midi(a),hi:midi(b)}:{name:n,rap:true}),team:TEAM[title]?.map(([n,a,b])=>a?{name:n,lo:midi(a),hi:midi(b)}:{name:n,rap:true}),lang:LANG[title]||'',themes:[...Object.keys(THEMES).filter(t=>THEMES[t].includes(title)),...(year>=1960?[(year>=2000?Math.floor(year/10)*10:Math.floor(year/10)%10*10)+'s night']:[])],mature:MATURE.has(title),explicit:EXPLICIT.has(title),tough:TOUGH.has(title),genres:Object.keys(GENRES).filter(g=>GENRES[g].includes(title))}));
const S={step:'year',born:1990,hi:null,lo:null,saved:[],genres:[],past:null,clean:false,duo:false,mate:null,me:null,group:false,crew:[],myName:'',myRap:false,naming:'',turn:0,favs:[],theme:'',lang:'',kid:false,young:'',auto:false,nope:[],mute:[]};
const now=new Date().getFullYear(),Y0=1930,Y1=now-5;
let pick=null,shown=12,tab='you',mic=null,mctx=null,run=0;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const btn=(t,f,go)=>{const b=document.createElement('button');b.type='button';b.textContent=t;if(go)b.className='go';b.onclick=f;return b};
const quiet=(t,f)=>{const b=btn(t,f);b.className='txt';return b};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const say=(t,h)=>{if($('say').textContent!==t)$('say').textContent=t;if(h!=null&&$('hint').textContent!==h)$('hint').textContent=h};
const v=(k,x)=>root.style.setProperty('--'+k,x);
const acts=(...b)=>$('acts').replaceChildren(...b);

// The character: mouth, height and screen colour follow the note.
const COL=[[92,10,60],[211,18,47],[214,72,0]];
function pose(m,open=.22,p=0){
  v('o',open);v('p',p);v('e',open>.7?.75:1);
  $('note').hidden=m==null;if(m!=null)$('note').textContent=name(m);
  const x=m==null?.5:Math.min(1,Math.max(0,(m-40)/38));v('y',m==null?0:(.5-x)*50);
  const a=x<.5?0:1,f=x<.5?x*2:x*2-1;
  document.body.style.backgroundColor=m==null?'':`rgb(${COL[a].map((c,i)=>Math.round(c+(COL[a+1][i]-c)*f))})`;
}

// Year wheel
for(let y=Y0;y<=Y1;y++){const b=el('b','',y);b.onclick=()=>spin(y,true);$('wheel').append(b)}
function spin(y,smooth){y=Math.min(Y1,Math.max(Y0,y));$('wheel').scrollTo({left:(y-Y0)*150,behavior:smooth?'smooth':'instant'});setYear(y)}
function setYear(y){
  S.born=y;[...$('wheel').children].forEach((b,i)=>b.classList.toggle('on',i===y-Y0));
  const w=$('wheel');w.setAttribute('aria-valuenow',y);w.setAttribute('aria-valuemin',Y0);w.setAttribute('aria-valuemax',Y1);
  const s=DB.filter(s=>s.year-y>=10&&s.year-y<=20).sort((a,b)=>b.fame-a.fame||Math.abs(a.year-y-16)-Math.abs(b.year-y-16))[0];
  $('hint').textContent=s?`You were about ${s.year-y} when “${s.title}” came out.`:'Spin to your year.';
}
$('wheel').onscroll=()=>{if(S.step==='year')setYear(Math.min(Y1,Math.max(Y0,Y0+Math.round($('wheel').scrollLeft/150))))};
$('wheel').onkeydown=e=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:10,PageDown:-10}[e.key];if(d){e.preventDefault();spin(S.born+d)}};

// Playback. A fresh context each time the mic has been used: phones otherwise keep routing
// sound to the quiet earpiece. Strong overtones make low notes audible on small speakers.
let pctx=null,playing=0;
async function play(m){
  const id=++playing;
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
  if(!pctx||pctx.state==='closed')pctx=new(window.AudioContext||window.webkitAudioContext)();
  const a=pctx;
  try{await Promise.race([a.resume(),new Promise(r=>setTimeout(r,600))])}catch{}
  if(id!==playing)return;
  if(a.state!=='running'){$('hint').textContent='Your browser blocked the sound. Tap Hear it once more.';pctx=null;return}
  const f=440*2**((m-69)/12),t=a.currentTime+.03,o=a.createOscillator(),g=a.createGain(),c=a.createDynamicsCompressor();
  const im=new Float32Array([0,.7,.9,.8,.7,.55,.45,.35,.28,.2,.15,.1]);
  o.setPeriodicWave(a.createPeriodicWave(new Float32Array(im.length),im));o.frequency.value=f;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.95,t+.04);g.gain.setValueAtTime(.95,t+1.3);g.gain.linearRampToValueAtTime(0,t+1.7);
  o.connect(g).connect(c).connect(a.destination);o.start(t);o.stop(t+1.75);
  play.out=c;pose(m,1,1);setTimeout(()=>{if(id===playing&&pick===m)pose(m,.3,1)},1600);
}

function stop(){run++;playing++;mic?.getTracks().forEach(t=>t.stop());mic=null;mctx?.close().catch(()=>{});mctx=null}
async function listen(){
  stop();pctx?.close().catch(()=>{});pctx=null;
  const id=run;pick=null;pose(null);say('Ready?','Tap Allow if your browser asks for the mic.');acts();
  try{
    try{if(navigator.audioSession)navigator.audioSession.type='play-and-record'}catch{}
    mctx=new(window.AudioContext||window.webkitAudioContext)();mctx.resume();
    const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    if(id!==run){st.getTracks().forEach(t=>t.stop());return}
    mic=st;
  }catch(e){if(id===run){stop();go(S.step);$('hint').textContent=(e?.name==='NotFoundError'?'No mic found.':'The mic isn’t available here.')+(S.me&&!S.me.crew?' Try opening this page in your browser.':' You can skip the singing, or try opening this page in your browser.')}return}
  const a=mctx,an=a.createAnalyser(),buf=new Float32Array(an.fftSize=8192),T=new Tracker(LO,HI,S.step==='hi'),t0=performance.now();
  a.createMediaStreamSource(mic).connect(an);
  const up=S.step==='hi';let last=null,hush=0;
  acts(btn('Stop',()=>go(S.step)));
  const tick=()=>{
    if(id!==run)return;
    an.getFloatTimeDomainData(buf);const t=performance.now(),r=T.push(buf,a.sampleRate,t);
    if(r.state==='room'){say('Shh, one sec','Checking how loud it is in here.');v('e',.12)}
    else{
      const on=r.state==='sing';hush=on?0:hush+1;
      if(r.note==null)say('Start easy',hush>25?'Get right up on the mic, lips almost touching.':'Any comfy note. Hold an “ahhh”.');
      else if(r.moved<3)say(up?'Now slide up!':'Now slide down!','Nice and slow, like a siren.');
      else say(r.progress<.3?up?'Keep climbing!':'Keep sinking!':up?'Any higher?':'Any lower?',`Best so far: ${name(r.note)}. Beat it, or let the ring fill.`);
      pose(r.now??r.note,on?.95+.15*Math.sin(t/70):.22,r.progress);
      if(r.locked){choose(r.note,true,r.noisy);return}
      if(r.note!=null&&(r.moved>=3||t-t0>5000)){if(!last)acts(btn(up?'That’s my highest':'That’s my lowest',()=>choose(last.note,true,last.noisy),true),btn('Stop',()=>go(S.step)));last=r}
    }
    setTimeout(tick,40);
  };
  tick();
}

function choose(m,sung,noisy){
  stop();pick=m;const bad=S.step==='lo'&&m>=S.hi-4,hi=S.step==='hi';
  say(bad?'Lower, lower!':noisy?'I think I got it':sung?'Nailed it!':'This one?',bad?`That’s ${name(m)} and your high was ${name(S.hi)}. Dig deeper, or redo the high note.`:noisy?`Sounds like ${name(m)}, but it’s loud in here. Tap Hear it to check, or try again somewhere quieter.`:`${name(m)} is your ${hi?'high':'low'} note.`);
  pose(m,.3,1);
  const n=d=>()=>choose(Math.min(HI,Math.max(LO,pick+d))),fix=[btn('Hear it',()=>play(pick)),btn('Lower',n(-1)),btn('Higher',n(1))];
  acts(bad?btn('Sing again',listen,true):btn(hi?'Next, my low note':S.me?.crew?'Join the group':S.me?'Show our duets':'Show me my songs',()=>{if(hi){S.hi=m;S.lo=null;go('lo')}else{S.lo=m;go('done')}},true),
    bad?btn('Redo high',()=>go('hi')):btn('Sing again',listen),
    // Most people just carry on, so the fiddly buttons wait until they're needed.
    ...(sung&&!noisy&&!bad?[quiet('Not quite right?',function(){this.replaceWith(...fix)})]:fix));
  if(!sung)play(m);
}

const KIDS='Kids and family';
function skipIt(){
  if(S.hi!=null&&S.lo!=null)S.past={hi:S.hi,lo:S.lo};S.hi=S.lo=null;S.duo=false;
  // Little ones start on family songs with explicit ones hidden. Both are ordinary filters, so they can be changed.
  const kid=now-S.born<=12;if(kid){S.genres=[KIDS];S.theme=S.lang=''}else if(S.kid)S.genres=[];
  S.kid=kid;go('done');
}
// For people who already know their range, say from using the app on another phone.
function typeNotes(P){
  const a=$('nlo'),b=$('nhi'),all=()=>[new Option('–',''),...Array.from({length:HI-LO+1},(_,i)=>new Option(name(LO+i),LO+i))];
  a.replaceChildren(...all());b.replaceChildren(...all());
  const done=btn(S.me?.crew?'Join the group':S.me?'Show our duets':'Show me my songs',()=>{S.lo=+a.value;S.hi=+b.value;go('done')},true);
  a.onchange=b.onchange=()=>{const full=a.value&&b.value,bad=full&&b.value-a.value<5;done.disabled=!full||bad;
    say(P('What are your notes?'),bad?'Those are too close together. Check the low one is the lower of the two.':'Copy them from your results, like F♯2–G♯4. The low one comes first.')};
  a.onchange();acts(done);
}
function go(step){
  stop();shush();for(const d of document.querySelectorAll('dialog[open]'))d.close();
  // The partner borrows the same screens; afterwards the first singer's details come back.
  if(step==='done'&&S.me?.crew){addCrew(S.hi!=null&&S.lo!=null?{hi:S.hi,lo:S.lo}:{})}
  else if(step==='done'&&S.me){S.mate={born:S.born,hi:S.hi,lo:S.lo};Object.assign(S,S.me);S.me=null;S.duo=true}
  S.step=step;pick=null;if(step==='hi'){if(S.hi!=null&&S.lo!=null)S.past={hi:S.hi,lo:S.lo};S.hi=S.lo=null}save();pose(null);
  const d=step==='done',y=step==='year',nm=step==='name';$('name').hidden=!nm;$('notes').hidden=step!=='type';$('dots').style.visibility=nm?'hidden':'';
  $('app').hidden=d;$('done').hidden=!d;$('wheel').hidden=!y;$('back').hidden=y&&!S.me;
  $('back').onclick=()=>{if(nm)unname();else if(y&&S.me.crew){S.naming='crew';go('name')}else if(y){Object.assign(S,S.me);S.me=null;go('done')}else go(step==='hi'?'year':'hi')};
  const P=S.me?t=>(S.me.crew||'Partner')+', '+t[0].toLowerCase()+t.slice(1):t=>t;
  [...$('dots').children].forEach((i,n)=>i.classList.toggle('on',n<=(step==='type'?2:['year','hi','lo'].indexOf(step))));
  // Nobody has to sing. Skipping gives songs that suit most voices; in a group it means chorus only.
  const skip=!S.me?[quiet('Skip the singing',skipIt)]:S.me.crew?[btn('Just here for the chorus',()=>{S.hi=S.lo=null;go('done')})]:[];
  if(nm)askName();
  else if(step==='type')typeNotes(P);
  else if(y){say(P('When were you born?'));acts(btn('That’s me',()=>go('hi'),true),...skip);spin(S.born)}
  else if(d){shown=12;page=0;tab='you';results();scrollTo(0,0)}
  else if(step==='hi'){say(P('How high can you go?'),'Start on an easy note, then slide up like a siren. Stop while it still feels good.');acts(btn('Sing it',listen,true),quiet('I know my notes',()=>go('type')),...skip)}
  else{say(P('Now go low'),'Start on an easy note and slide down, until just before it turns to gravel. Mic close!');acts(btn('Sing it',listen,true),...skip)}
}

const sg=n=>`${n>0?'+':'−'}${Math.abs(n)}`;
const tag=f=>[f.oct?(f.oct<0?'Octave down':'Octave up'):'',f.k?'Key '+sg(f.k):''].filter(Boolean).join(', ')||'Original key';
const label=f=>f.easy?f.ease>=.5?'Easy for most people':f.ease>=.15?'Fine for most people':'Goes high and low':tag(f);
const how=f=>[f.k?`Press key-${f.k<0?'down':'up'} ${Math.abs(f.k)===1?'once':Math.abs(f.k)===2?'twice':Math.abs(f.k)+' times'}.`:'',f.oct?`Sing it an octave ${f.oct<0?'lower':'higher'}.`:'',f.over?'One note is a stretch.':''].filter(Boolean).join(' ')||'Fits you as is. Just sing.';
// Duet instructions: who takes which part, or how to sing it together.
const ROLE=(f,who)=>`${who}: ${f.part?f.part+(f.rap?'’s rap':'’s part'):'sing it'}${f.oct?`${f.part?',':''} an octave ${f.oct<0?'lower':'higher'}`:f.part?'':' as written'}${f.over?' (a stretch)':''}.`;
// Not written as a duet, but both voices can sing the whole thing at once.
const together=f=>['Sing it together.',...[[f.a,'You'],[f.b,'Partner']].filter(([x])=>x.oct||x.over).map(([x,w])=>`${w}: ${[x.oct?`an octave ${x.oct<0?'lower':'higher'}`:'',x.over?'a stretch':''].filter(Boolean).join(', ')}.`)].join(' ');
const both=(s,f)=>s.rap?'Trade verses. Any voices work.':!f.a.part?together(f):ROLE(f.a,'You')+' '+ROLE(f.b,'Partner');
const press=f=>f.k?how({k:f.k})+' ':'';
const link=s=>{const a=el('a','','Find it');a.target='_blank';a.rel='noopener';a.href='https://www.youtube.com/results?search_query='+encodeURIComponent(`${s.title} ${s.artist} karaoke`);a.setAttribute('aria-label',`Find ${s.title} karaoke on YouTube`);return a};
// Nope: the opposite of a heart. Hides one song, or a whole genre apart from songs they've hearted or named as favourites.
const gone=s=>S.nope.includes(s.id)||s.genres.some(g=>S.mute.includes(g))&&!S.saved.includes(s.id)&&!people().some(c=>c.favs.includes(s.id));
function redraw(){save();const d=$('deck'),at=d.scrollLeft;results();d.scrollLeft=at}
let toasting=0;
function toast(text,...b){
  const t=$('toast');t.replaceChildren(el('span','',text),...b);t.hidden=false;clearTimeout(toasting);toasting=setTimeout(()=>{t.hidden=true},8000);
}
const shush=()=>{$('toast').hidden=true};
function nope(s){
  const b=btn('',()=>{
    const was=S.saved.includes(s.id);S.nope.push(s.id);S.saved=S.saved.filter(x=>x!==s.id);redraw();
    // Offer the genre that says most about the song, which is the smallest one it belongs to.
    const g=s.genres.filter(x=>x!=='Kids and family').sort((a,b)=>GENRES[a].length-GENRES[b].length)[0];
    toast(`Noped: ${s.title}`,btn('Undo',()=>{S.nope=S.nope.filter(x=>x!==s.id);if(was)S.saved.push(s.id);shush();redraw()}),
      ...(g&&!S.mute.includes(g)?[btn(`No more ${g}`,()=>{S.mute.push(g);S.genres=S.genres.filter(x=>x!==g);page=0;redraw();toast(`No more ${g}. Songs you’ve hearted stay.`,btn('Undo',()=>{S.mute=S.mute.filter(x=>x!==g);shush();redraw()}))})]:[]));
  });
  b.className='sv no';b.setAttribute('aria-label',`Nope, hide ${s.title}`);
  b.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M5.800 5.800 18.200 18.200"/></svg>';return b}
// What's been noped, so it can come back.
function nopes(){
  const back=(t,f)=>{const b=btn(t+' ×',()=>{f();redraw()});b.setAttribute('aria-label','Bring back '+t);return b};
  const all=[...S.mute.map(g=>back('All '+g,()=>{S.mute=S.mute.filter(x=>x!==g)})),...S.nope.map(i=>back(i.split('|')[0],()=>{S.nope=S.nope.filter(x=>x!==i)}))];
  $('nopes').hidden=!all.length;$('nopes').replaceChildren(el('p','','Noped. Tap to bring back.'),...all);
}
function heart(s){const b=btn('',()=>{S.saved=S.saved.includes(s.id)?S.saved.filter(x=>x!==s.id):[...S.saved,s.id];save();
    for(const h of document.querySelectorAll('.sv'))h.setAttribute('aria-pressed',S.saved.includes(h.dataset.id));chips();if(tab==='set')list()});
  b.className='sv';b.dataset.id=s.id;b.setAttribute('aria-label','Save '+s.title+' to setlist');b.setAttribute('aria-pressed',S.saved.includes(s.id));
  b.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 20.5C5 15.500 2.500 12 2.500 8.300 2.500 5.400 4.700 3.500 7.200 3.500c2 0 3.700 1.100 4.800 3 1.100-1.900 2.800-3 4.800-3 2.500 0 4.700 1.900 4.700 4.800 0 3.700-2.500 7.200-9.500 12.200Z"/></svg>';return b}
let fits=[],page=0;
// Good karaoke beats a merely good fit: fun, short, no dead air, and the room joins in.
const stage=s=>(s.crowd?.5:0)+(s.call?.1:0)-(s.drag?.2:0)-(s.secs>255?.1:0);
const mins=s=>`${Math.floor(s.secs/60)}:${String(s.secs%60).padStart(2,'0')}`;
const star=()=>el('em','star','★ Crowd joins in');
// For a family crowd, what the kids know matters more than what the singer grew up with.
const grown=s=>{const P=people(),k=1-.58*P.filter(c=>c.favs.length).length/P.length;return k*(S.group?knowAll(s):S.duo?.3*(know(s,S.born)+know(s,S.mate.born)):.6*know(s,S.born))};
const picked=(x,t=S.theme,l=S.lang)=>(!t||x.s.themes.includes(t))&&(!l||x.s.lang===l);
const inGenre=()=>{const r=fits.filter(x=>picked(x)&&(!S.genres.length||x.s.genres.some(g=>S.genres.includes(g))));
  const fam=S.genres.includes('Kids and family');
  // Other languages step back too, unless it's the one you picked or one somebody here already sings.
  const speaks=new Set(people().flatMap(c=>loved(c.favs).map(f=>f.lang))),far=s=>s.lang&&!S.lang&&!speaks.has(s.lang)?.5:0;
  // With no genre picked, film songs the kids love step back so they don't take over a grown-up night.
  const less=s=>(fam?.7*grown(s):!S.genres.length&&s.genres.includes('Kids and family')&&s.genres.includes('Stage and screen')?.25:0)+far(s);
  if(fits[0]?.f.easy)return r.map(x=>({x,v:x.score-far(x.s)-(!S.genres.length&&!S.kid&&x.s.genres.includes(KIDS)&&x.s.genres.includes('Stage and screen')?.25:0)})).sort((a,b)=>b.v-a.v).map(o=>o.x);
  return r.map(x=>({x,v:x.score-less(x.s)})).sort((a,b)=>b.v-a.v).map(o=>o.x)};
// Groups. The phone's owner is always first; everyone else is in S.crew. People at the bar keep their range.
const team=()=>[{name:S.myName||'You',born:S.born,hi:S.hi,lo:S.lo,rap:S.myRap,favs:S.favs},...S.crew.filter(c=>!c.out)];
const knowAll=s=>{const k=team().map(c=>know(s,c.born));return .4*k.reduce((a,b)=>a+b)/k.length+.2*Math.min(...k)};
const addCrew=r=>{S.crew.push({name:S.me.crew,born:S.born,...r});const {crew,...me}=S.me;S.hi=S.lo=null;Object.assign(S,me);S.me=null;S.group=true;S.duo=false};
function startGroup(){
  if(S.crew.length){S.group=true;S.duo=false;return go('done')}
  S.naming='me';go('name');
}
function nextSinger(){S.me={born:S.born,hi:S.hi,lo:S.lo,past:S.past,crew:'Singer '+(S.crew.length+2)};S.hi=S.lo=S.past=null;S.naming='crew';go('name')}
function unname(){if(S.me){const {crew,...me}=S.me;Object.assign(S,me);S.me=null}S.naming='';go('done')}
function askName(){
  const w=S.naming,mate=w==='mate',def=/^Singer \d$/.test(S.me?.crew)?'':S.me?.crew||'';
  say(w==='me'?'First, what’s your name?':mate?'And your duet partner?':'Who’s next?',w==='me'?'So the app can hand out parts. Names stay on this phone.':mate?'They already sang, so they’re in.':'Type a name, then pass the phone.');
  $('nm').value=w==='me'?S.myName:mate?'':def;
  const ok=()=>{const t=$('nm').value.trim();
    if(w==='me'){S.myName=t;if(S.mate){S.naming='mate';return go('name')}return nextSinger()}
    if(mate){S.crew.push({...S.mate,name:t||'Partner',favs:[...(S.mate.favs||[])]});S.group=true;S.duo=false;S.naming='';return go('done')}
    if(t)S.me.crew=t;S.naming='';go('year')};
  $('name').onsubmit=e=>{e.preventDefault();$('nm').blur();ok()};
  acts(btn('Next',ok,true),...(mate?[btn('Skip them',()=>nextSinger())]:[]));
}
function crewPanel(){
  const row=(c,i)=>{
    const r=el('div','who'+(c.out?' out':'')),d=el('div');d.append(el('b','',c.name),el('small','',c.out?'At the bar':`${c.lo==null?'Chorus only':name(c.lo)+'–'+name(c.hi)}, ${c.born}`));
    const tog=(t,on,f,l)=>{const b=btn(t,()=>{f();save();results()});b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',`${c.name}: ${l}`);return b};
    r.append(d,tog('Raps',c.rap,()=>{if(i<0)S.myRap=!S.myRap;else S.crew[i].rap=!c.rap},'takes the raps'));
    if(i>=0){r.append(tog('Bar',c.out,()=>{S.crew[i].out=!c.out},'at the bar, sits this out'));
      const x=btn('×',()=>{if(x.textContent==='×'){x.textContent='Sure?';setTimeout(()=>{x.textContent='×'},3000);return}S.crew.splice(i,1);if(!S.crew.length)S.group=false;save();results()});x.setAttribute('aria-label',`Remove ${c.name}`);r.append(x)}
    return r};
  $('crew').replaceChildren(el('h1','','Your group'),row({name:S.myName||'You',born:S.born,hi:S.hi,lo:S.lo,rap:S.myRap},-1),...S.crew.map(row));
  $('redo').replaceChildren(...(S.crew.length<5?[btn('Add a singer',nextSinger,true)]:[]),btn('Back to solo',()=>{S.group=false;go('done')}));
}
// Jobs are handed out as songs appear, so the spotlight gets shared across what you actually see.
let load=[];
function jobs(x){
  if(x.jobs)return x.jobs;const t=team().map(c=>({...c,fan:(c.favs||[]).includes(x.s.id)}));
  const luck=n=>(i,j)=>{if(!S.turn)return 0;let h=S.turn*7919+n*104729+i*1299709+j*15485863;for(const c of x.s.id)h=Math.imul(h^c.charCodeAt(0),16777619);
    h=Math.imul(h^h>>>15,2246822519);h=Math.imul(h^h>>>13,3266489917);return((h^h>>>16)>>>0)/2**32};
  // A shuffle should change something, so try a few times to beat the last line-up.
  let got,next,sig;for(let n=0;n<8;n++){next=[...load];got=cast(x.s,x.f,t,next,luck(n));sig=JSON.stringify(got);if(sig!==x.was)break}
  load=next;x.sig=sig;
  if(x.f.easy&&!x.s.rap)return x.jobs=[['All of you','sing it together']];
  const by=new Map();got.forEach((js,i)=>{
    if(js.length>1&&js.length===(x.s.team||x.s.parts)?.length)js=[{...js[0],job:'lead'}];
    const say=js.map(o=>(o.job==='part'?o.part.name+(x.s.team?'':o.part.rap?'’s rap':'’s part'):o.job==='lead'?x.s.rap?'the rap':'lead':t[i].lo==null&&x.s.call?'chorus and shouts':'chorus')+(o.oct?`, an octave ${o.oct<0?'lower':'higher'}`:'')+(o.over?' (a stretch)':'')).join(' + ');
    by.set(say,[...(by.get(say)||[]),t[i].name])});
  return x.jobs=[...by].map(([r,w])=>[w.length>1?w.slice(0,-1).join(', ')+' and '+w.at(-1):w[0],r]).sort((a,b)=>a[1].startsWith('chorus')-b[1].startsWith('chorus'));
}
const jobLines=(x,c)=>jobs(x).map(([w,r])=>{const l=el('small',c);l.append(el('strong','',w),': '+r);return l});
$('mix').onclick=()=>{S.turn++;save();load=team().map(()=>0);for(const x of fits){x.was=x.sig;delete x.jobs}const at=$('deck').scrollLeft;deck();list();$('deck').scrollLeft=at};
// Karaoke regulars can name up to three go-to songs each, and picks lean towards songs like them.
// A favourite is a song from the list, or {title,year,genres} typed in by hand.
const songOf=f=>typeof f==='string'?DB.find(s=>s.id===f):f, loved=l=>(l||[]).map(songOf).filter(Boolean);
// Whoever is singing right now, each with their own favourites.
const people=()=>{const p=S.group?team():[{name:'You',born:S.born,hi:S.hi,lo:S.lo,favs:S.favs},...(S.duo?[S.mate]:[])];for(const c of p)c.favs||=[];return p};
const callThem=(c,i)=>i===0&&!(S.group&&S.myName)?'you':c.name||'your partner';
// How much a song is like what these people sing. Everyone with favourites counts, and a song one of them adores gets a lift.
function like(s){
  const all=people().map((c,i)=>{const r=loved(c.favs).map(f=>({f,v:alike(s,f)})).sort((a,b)=>b.v-a.v);
    return r.length&&{v:.8*r[0].v+.2*r.reduce((a,o)=>a+o.v,0)/r.length,by:r[0].f.title,who:callThem(c,i)}}).filter(Boolean).sort((a,b)=>b.v-a.v);
  if(!all.length)return null;const top=all[0];
  return {by:top.by,who:top.who,best:top.v,v:.6*all.reduce((a,o)=>a+o.v,0)/all.length+.4*top.v};
}
const fans=s=>people().map((c,i)=>c.favs.includes(s.id)?callThem(c,i):'').filter(Boolean);
const fanTag=w=>w.length>1?'A shared go-to':w[0]==='you'?'Your go-to':w[0]==='your partner'?'Partner’s go-to':w[0]+'’s go-to';
const because=l=>`Because ${l.who} ${l.who==='you'?'sing':'sings'} ${l.by}`;
let adding='',editing=null;  // adding: '' or 'find'. editing: whose list is open in a duet or group
function favPanel(){
  const box=$('favs'),P=people(),many=P.length>1;
  if(!P.some(c=>c.favs===editing))editing=null;
  const set=()=>{save();page=0;shown=12;results()},focus=()=>box.querySelector('input')?.focus({preventScroll:true});
  const row=(...b)=>{const r=el('div','row');r.append(...b);return r};
  const line=(t,sub,b,warn)=>{const r=el('div','fav'),s=el('span','',t);s.append(el('small','',sub));if(warn)s.append(el('small','',warn));r.append(s,b);return r};
  const songs=(c,i)=>loved(c.favs).map((f,n)=>{const x=btn('×',()=>{c.favs.splice(n,1);set()});x.setAttribute('aria-label','Remove '+f.title);
    return line(f.title,f.artist||`${f.genres[0]}, ${f.year-5}s`,x,f.lo!=null&&c.lo!=null&&!fit(f,c.lo,c.hi)?`Needs more notes than I heard from ${callThem(c,i)}.${many?'':' Try Sing again!'}`:'')});
  const finder=(c,done)=>{
    const add=f=>{c.favs.push(f);if(c.favs.length>2&&!many)adding='';set();focus()};
    const q=el('input');q.type='text';q.maxLength=60;q.placeholder='Song or artist';q.setAttribute('aria-label','Find a go-to song');q.autocomplete='off';
    const hits=el('div'),look=()=>{const t=norm(q.value);hits.replaceChildren();if(t.length<2)return;
      const m=DB.filter(s=>!c.favs.includes(s.id)&&norm(s.title+' '+s.artist).includes(t)).sort((a,b)=>norm(b.title).startsWith(t)-norm(a.title).startsWith(t)||b.fame-a.fame).slice(0,4);
      hits.append(...m.map(s=>{const b=btn(s.title,()=>add(s.id));b.className='hit';b.append(el('small','',`${s.artist}, ${s.year}`));return b}));
      const own=btn(`${m.length?'Not there? ':''}Add “${q.value.trim()}” myself`,()=>byHand(q.value.trim()));own.className='hit';hits.append(own)};
    const byHand=title=>{
      const pick=(l,o)=>{const a=el('label','',l),s=el('select');s.append(...o.map(([v,t])=>{const e=el('option','',t);e.value=v;return e}));a.append(s);return [a,s]};
      const [a,g]=pick('What style is it?',Object.keys(GENRES).filter(x=>x!=='Kids and family').map(x=>[x,x])),[b,y]=pick('And from when?',[1950,1960,1970,1980,1990,2000,2010,2020].map(d=>[d+5,d+'s']));y.value=1995;
      hits.replaceChildren(el('p','',`“${title}” isn’t in my list, so tell me a bit about it.`),a,b,row(btn('Add it',()=>add({title,year:+y.value,genres:[g.value]}),true)));q.hidden=true};
    q.oninput=look;q.onkeydown=e=>{if(e.key==='Enter'&&hits.firstChild){e.preventDefault();hits.firstChild.click()}};
    return [...(c.favs.length<3?[q,hits]:[]),row(btn('Done',done))]};
  if(many){
    box.replaceChildren(el('h2','','Everyone’s top 3'),el('p','','Picks lean towards songs like the ones you all sing.'),...P.flatMap((c,i)=>{
      const L=loved(c.favs),open=editing===c.favs,n=i===0&&!(S.group&&S.myName)?'You':c.name||'Partner',b=btn(L.length?'Edit':'Add',()=>{editing=c.favs;favPanel();focus()});b.setAttribute('aria-label',`${L.length?'Edit':'Add'} go-to songs: ${n}`);
      if(!open)return [line(n,L.map(f=>f.title).join(', ')||'No songs yet',b)];
      const d=el('div','open');d.append(el('b','',n),...songs(c,i),...finder(c,()=>{editing=null;favPanel()}));return [d]}));
    return;
  }
  const c=P[0],F=loved(c.favs);
  box.replaceChildren(el('h2','',F.length?'Your top '+(F.length>1?F.length:'song'):'Karaoke regular?'),el('p','',F.length?'Your picks lean towards songs like '+(F.length>1?'these.':'this. Add more for better picks.'):'Name your top 3 songs and get more like them.'),...songs(c,0),
    ...(F.length>2?[]:adding?finder(c,()=>{adding='';favPanel()}):[row(btn(F.length?'Add another':'Add my songs',()=>{adding='find';favPanel();focus()},true))]));
}
const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.!?,()]/g,'').replace(/\s+/g,' ').trim();
// Anyone under 18 here? Then explicit songs start hidden. It's a default: the switch still works, and is only
// reset when the young people change. Birth years alone can't say if 18 has been reached, so that year counts as under.
const minors=()=>[{born:S.born},...(S.group?S.crew:S.duo?[S.mate]:[])].map(c=>c.born).filter(y=>now-y<=18);
const hidden=s=>S.clean&&(s.explicit||s.mature&&minors().length>0);
function guard(){
  const y=minors().sort().join();if(y===S.young)return;S.young=y;
  if(y){if(!S.clean){S.clean=S.auto=true}}else if(S.auto)S.clean=S.auto=false;
  save();
}
const startMate=()=>{S.me={born:S.born,hi:S.hi,lo:S.lo,past:S.past};S.hi=S.lo=S.past=null;go('year')};
function results(){
  const grp=S.group=!!(S.group&&S.crew.length);load=team().map(()=>0);
  const easy=S.hi==null||S.lo==null,duo=S.duo=!!(!grp&&!easy&&S.duo&&S.mate);if(easy&&tab==='orig')tab='you';if(!duo&&!grp&&tab==='parts')tab='you';
  $('rng').textContent=easy?'Easy picks':`${name(S.lo)}–${name(S.hi)}`;$('rng').classList.toggle('words',easy);$('len').textContent=easy?`Songs that suit most voices, born ${S.born}`:duo?`Born ${S.born}`:`${((S.hi-S.lo)/12).toFixed(1)} octaves, born ${S.born}`;
  guard();$('clean').setAttribute('aria-checked',!!S.clean);$('clean').lastChild.textContent=minors().length?'Hide explicit and grown-up songs':'Hide explicit songs';
  $('redo').replaceChildren(btn(easy?'Sing for my own picks':'Sing again',()=>go('hi')),' ',btn('Change year',()=>go('year')));
  $('mate').hidden=!duo;$('who').textContent=duo?'You':easy?'No singing needed':'Your voice';$('top').firstElementChild.textContent=duo||grp?'Sing these together':'Sing these tonight';
  $('crew').hidden=$('mix').hidden=!grp;$('vh').hidden=grp;$('vh').textContent=duo?'Your duet':'Your voice';$('rng').classList.toggle('names',grp);
  if(grp){const t=team().map(c=>c.name);$('who').textContent='Your group';$('rng').textContent=t.length>1?t.slice(0,-1).join(', ')+' and '+t.at(-1):t[0];$('len').textContent=''}
  $('pals').hidden=duo||grp;
  const duet=(t,f)=>btn(t,f,true),solo=on=>()=>{S.duo=on;go('done')};
  // Loud rooms swallow low notes, so a very small range is more likely a bad reading than a small voice.
  const slim=!easy&&!duo&&!grp&&S.hi-S.lo<15;$('tip').hidden=!slim;
  if(duo){const m=S.mate;$('mrng').textContent=`${name(m.lo)}–${name(m.hi)}`;$('mlen').textContent=`Born ${m.born}`;
    $('redo').replaceChildren(btn('Back to solo',solo(false)),btn('New partner',startMate))}
  else if(grp)crewPanel();
  const mode=(t,d,f)=>{const b=btn(t,f);b.append(el('small','',d));return b};
  $('join').replaceChildren(...(easy?[]:[S.mate?mode('Back to duet','Pick up where you two left off.',solo(true)):mode('Sing a duet','Two voices, one song, one key.',startMate)]),
    mode(S.crew.length?'Back to group':'Start a group','Up to six of you. Everyone gets a part.',startGroup));
  // A noisy room can shrink a range, so offer the earlier one back. Swapping keeps both.
  const p=S.past;if(!duo&&!grp&&p&&(easy||p.lo<=S.lo-3||p.hi>=S.hi+3))$('redo').append(' ',btn(`Use earlier ${name(p.lo)}–${name(p.hi)}`,()=>{S.past=easy?null:{hi:S.hi,lo:S.lo};S.hi=p.hi;S.lo=p.lo;go('done')}));
  const db=DB.filter(s=>!hidden(s)&&!gone(s));
  // The more of you who named songs, the more those songs count against birth years and crowd-pleasers.
  const P=people(),given=P.filter(c=>loved(c.favs).length).length,part=given/P.length,tasty=given>0,brave=P.some(c=>loved(c.favs).some(f=>f.tough));
  const lean=x=>{const l=tasty?like(x.s):null;return {like:l,fans:tasty?fans(x.s):[],w:l?1.5*(.5+.5*part)*l.v:0}},kn=1-.58*part,st=1-.4*part;
  const mute=grp?team().every(c=>c.lo==null):easy;
  // With no voice to match, birth year does the heavy lifting. Kids know film songs and recent hits, whatever the year says.
  const little=c=>now-c.born<=12,kidKnow=s=>s.genres.includes(KIDS)?s.genres.includes('Stage and screen')||s.genres.includes('K-pop')||s.title==='Baby Shark'?s.year>=2010?1.15:.85:s.year>=2008?.8:.35:.1;
  const known=s=>{const k=P.map(c=>little(c)?kidKnow(s):know(s,c.born));return 1.3*kn*k.reduce((a,b)=>a+b)/k.length};
  if(mute)fits=db.map(s=>{
    const a=anyone(s),l=lean({s}),f={easy:true,group:grp,oct:0,k:0,shift:0,over:0,top:3,ease:a,whole:[],parts:null,lead:[],share:0};
    return {s,f,e:{level:s.tough&&!S.kid?'boss':a>=.5&&!s.rap?'easy':'mid',why:''},...l,mine:!grp&&l.fans.length>0,score:l.w+known(s)+.6*a+st*stage(s)-(s.tough?.4:0)-(s.parts&&!grp&&s.artist.includes(' & ')?.25:0)};
  }).sort((a,b)=>b.score-a.score);
  else if(grp){const t=team();fits=db.map(s=>({s,f:groupFit(s,t)})).filter(x=>x.f).map(x=>({...x,e:groupEffort(x.s,x.f)})).map(x=>{
    const l=x.f.lead,fit=x.s.rap||!l.length?.5:l.reduce((a,o)=>a+suits(o,o),0)/l.length;
    const t2=lean(x);return {...x,...t2,score:t2.w+(t2.fans.length?.3:0)+kn*knowAll(x.s)+.4*fit+.25*x.f.share+(x.f.parts?.length?x.s.team?.35:.2:0)-(x.e.level==='boss'&&!brave?.3:0)+st*stage(x.s)}}).sort((a,b)=>b.score-a.score)}
  else if(duo)fits=db.map(s=>({s,f:pair(s,S,S.mate)})).filter(x=>x.f).map(x=>({...x,e:pairEffort(x.s,x.f)})).map(x=>({...x,...lean(x)})).map(x=>({...x,score:x.w+(x.fans.length?.3:0)+kn*.3*(know(x.s,S.born)+know(x.s,S.mate.born))+.25*(suits(x.f.a,x.f.a,x.s.rap)+suits(x.f.b,x.f.b,x.s.rap))+(x.s.parts?.35:0)-(x.e.level==='boss'&&!brave?.3:0)+st*stage(x.s)})).sort((a,b)=>b.score-a.score);
  else if(tasty){
    // Their own songs say more than their birth year does. If they already sing tough songs, hard ones aren't held back.
    fits=db.map(s=>({s,f:fit(s,S.lo,S.hi)})).filter(x=>x.f).map(x=>({...x,e:effort(x.s,x.f,S.lo,S.hi),...lean(x)})).map(x=>({...x,mine:x.fans.length>0,score:x.w+.25*know(x.s,S.born)+.4*suits(x.f,x.e,x.s.rap)-(x.e.level==='boss'?brave?0:.3:0)+.6*stage(x.s)-(x.s.parts&&x.s.artist.includes(' & ')?.25:0)})).sort((a,b)=>b.score-a.score)}
  else fits=db.map(s=>({s,f:fit(s,S.lo,S.hi)})).filter(x=>x.f).map(x=>({...x,e:effort(x.s,x.f,S.lo,S.hi)})).map(x=>({...x,score:.6*know(x.s,S.born)+.5*suits(x.f,x.e,x.s.rap)-(x.e.level==='boss'?.3:0)+stage(x.s)-(x.s.parts&&x.s.artist.includes(' & ')?.25:0)})).sort((a,b)=>b.score-a.score);
  S.genres=S.genres.filter(g=>fits.some(x=>x.s.genres.includes(g)));
  favPanel();pickers();genres();deck();chips();list();nopes();
  const on=$('genres').querySelector('.on');if(on)$('genres').scrollLeft=on.offsetLeft-$('genres').offsetLeft-20;
}
// Theme and language pickers. Each shows only what's left after the other one.
function pickers(){
  const fill=(id,none,groups,now,count)=>{const s=$(id);s.replaceChildren(new Option(none,''),...groups.flatMap(([label,names])=>{
      const o=names.map(n=>[n,count(n)]).filter(([,c])=>c).map(([n,c])=>new Option(`${n} (${c})`,n));if(!label||!o.length)return o;const g=el('optgroup');g.label=label;g.append(...o);return [g]}));
    s.value=now;s.classList.toggle('on',!!now)};
  const decades=[...new Set(DB.flatMap(s=>s.themes))].filter(t=>/^\d+s night$/.test(t)).sort((a,b)=>(parseInt(a)<100?1900:0)+parseInt(a)-(parseInt(b)<100?1900:0)-parseInt(b));
  const tc=t=>fits.filter(x=>picked(x,t)).length,lc=l=>fits.filter(x=>picked(x,S.theme,l)).length;
  if(S.theme&&!tc(S.theme))S.theme='';if(S.lang&&!lc(S.lang))S.lang='';
  fill('theme','Any theme',[['',Object.keys(THEMES)],['By decade',decades]],S.theme,tc);
  fill('lang','Any language',[['',[...new Set(Object.values(LANG))].sort()]],S.lang,lc);
  const big=[...Object.keys(THEMES),...decades].filter(t=>t!==S.theme&&tc(t)>=6);$('spin').hidden=!big.length;
  $('spin').onclick=()=>choosePick({theme:big[Math.floor(Math.random()*big.length)]});
  S.genres=S.genres.filter(g=>fits.some(x=>picked(x)&&x.s.genres.includes(g)));
  $('top').firstElementChild.textContent=S.theme||(S.lang?`Sing in ${S.lang}`:S.duo||S.group?'Sing these together':'Sing these tonight');
}
function choosePick(o){Object.assign(S,o);shown=12;page=0;tab='you';pickers();save();genres();deck();chips();list()}
$('theme').onchange=e=>choosePick({theme:e.target.value});$('lang').onchange=e=>choosePick({lang:e.target.value});
// Genre filter: pick one or more genres (a song needs to match any of them), and the posters and the list both follow.
function genres(){
  const at=$('genres').scrollLeft;
  $('genres').replaceChildren(...['',...Object.keys(GENRES)].map(g=>{
    const n=fits.filter(x=>picked(x)&&(!g||x.s.genres.includes(g))).length;if(!n)return null;
    const on=g?S.genres.includes(g):!S.genres.length;
    const b=btn(g||'All genres',()=>{S.genres=!g?[]:on?S.genres.filter(x=>x!==g):[...S.genres,g];shown=12;page=0;save();genres();deck();list()});
    b.append(' ',el('small','',n));if(on)b.className='on';b.setAttribute('aria-pressed',on);return b}).filter(Boolean));
  $('genres').scrollLeft=at;
}
// When picks come from favourites, no artist gets more than 2 of a page's 8 posters and no favourite inspires more than 3.
function mixUp(r){
  if(!r.some(x=>x.like))return r;const left=[...r],out=[];
  while(left.length){const pg=out.slice(out.length-out.length%8),n=f=>pg.filter(f).length;
    const i=left.findIndex(x=>n(y=>y.s.artist===x.s.artist)<2&&(!x.like||n(y=>y.like.by===x.like.by)<3));out.push(...left.splice(Math.max(0,i),1))}
  return out;
}
// Rap fits every voice, so with a small range it would crowd out everything else. Keep it to one song in eight,
// unless they picked hip-hop or named a rap song as a favourite.
const raps=s=>s.rap||s.genres.includes('Hip-hop')&&!s.genres.some(g=>['Pop','Soul and R&B'].includes(g));
// In a duet, songs written for two come before songs you'd just sing at the same time.
const duetsFirst=r=>S.duo&&!S.group?[...r.filter(x=>x.s.parts),...r.filter(x=>!x.s.parts)]:r;
function thinRap(r){
  if(S.genres.includes('Hip-hop')||people().some(c=>loved(c.favs).some(raps)))return r;
  const rap=r.filter(x=>raps(x.s)),rest=r.filter(x=>!raps(x.s)),out=[];let gap=7;const at=new Map(r.map((x,i)=>[x,i]));
  while(rap.length||rest.length){const go=rap.length&&(!rest.length||gap>=7&&at.get(rap[0])<at.get(rest[0]));out.push((go?rap:rest).shift());gap=go?0:gap+1}
  return out;
}
// Mostly kids singing? Then every page of 8 posters gets three kid anthems, unless they've picked something else.
const young=()=>{const p=people();return p.filter(c=>now-c.born<=15).length*2>=p.length};
function kidMix(pool,all){
  if(!young()||S.theme||S.lang||S.genres.some(g=>g!==KIDS))return pool;
  const wild=ANTHEMS.map(t=>all.find(x=>x.s.title===t)).filter(Boolean),rest=pool.filter(x=>!wild.includes(x)),out=[];
  while(wild.length||rest.length)out.push((([0,3,6].includes(out.length%8)&&wild.length)||!rest.length?wild:rest).shift());
  return out;
}
function deck(){
  const g=inGenre().filter(x=>!x.mine),easy=g.filter(x=>x.e.level!=='boss'||people().some(c=>loved(c.favs).some(f=>f.tough))),pool=kidMix(duetsFirst(mixUp(thinRap(easy.length?easy:g))),g),picks=pool.slice(page*8,page*8+8);
  const n=S.genres.length+!!S.theme+!!S.lang;$('vibe').textContent=n?`Filters: ${n}`:'Filters';$('vibe').classList.toggle('on',n>0);const c=inGenre().length;$('seen').textContent=`Show ${c} ${c===1?'song':'songs'}`;
  $('reroll').hidden=pool.length<=8;$('reroll').onclick=()=>{page=(page+1)*8<pool.length?page+1:0;deck();$('deck').scrollLeft=0};
  const C=[['#ffd21f','#2b0614'],['#ff9cc0','#2b0614'],['#1746d1','#fff'],['#fff','#b50d27'],['#2b0614','#ffd21f'],['#ff8a3c','#2b0614']];
  $('deck').replaceChildren(...picks.map((o,i)=>{const {s,f}=o;const c=el('article','card');c.style.cssText=`--c:${C[i%6][0]};--k:${C[i%6][1]}`;
    const k=el('div','key',s.rap?'Mostly rapped':label(f));if(f.group)k.append(...(f.k?[el('small','',press(f))]:[]),...jobLines(o));else k.append(el('small','',f.a?press(f)+both(s,f):s.rap?'Any voice works. It’s all about the flow.':f.easy?'Start on any note that feels good.':how(f)));
    if(s.call)k.append(el('small','',`Crowd: ${s.call}`));if(s.drag&&!(s.drag==='very repetitive'&&young()&&ANTHEMS.includes(s.title)))k.append(el('small','',`Heads up: ${s.drag}.`));if(o.fans?.length)k.append(el('small','',fanTag(o.fans)+'.'));else if(o.like?.best>=.5)k.append(el('small','',because(o.like)));const a=link(s);a.textContent='Find the karaoke';
    c.append(el('h3','',s.title),el('p','',`${s.artist}, ${s.year} · ${mins(s)}`),...(S.duo&&!S.group&&s.parts?[el('span','x duo','Real duet')]:[]),...(s.call?[el('span','x','★ Crowd joins in')]:[]),...(young()&&ANTHEMS.includes(s.title)?[el('span','x','Kids go wild')]:[]),...(s.lang?[el('span','x',`In ${s.lang}`)]:[]),...(s.explicit?[el('span','x','Explicit')]:[]),k,a,nope(s),heart(s));return c}));
  $('deck').scrollLeft=0;$('top').hidden=$('deck').hidden=!fits.length;
}
// One plain line on what the chosen pill means.
function about(){
  const g=S.group,d=S.duo,e=fits[0]?.f.easy;
  return {you:g?'The best matches for your whole group.':d?'The best matches for both of you.':e?'Well-known songs for your birth year.':'The best matches for your voice and birth year.',
    parts:g?'Songs with a different part for each singer.':'Written for two singers.',crowd:'Songs the whole room loves. ★ means the crowd has a part.',orig:'No key changes. Just press play and sing.',
    easy:e?'Easy notes for most people.':d?'Comfy notes for you both, no big belting.':'Comfy notes, no big belting.',boss:'Big notes or fast words. Good luck!',old:'Oldest first. Slide to choose where to start.',set:'The songs you’ve hearted.'}[tab]||'';
}
function chips(){$('means').textContent=about();$('chips').replaceChildren(...[['you',S.group?'For your group':S.duo?'For you two':'For you'],...(S.group?[['parts','Split into parts']]:S.duo?[['parts','Real duets']]:[]),['crowd','Crowd-pleasers'],...(fits[0]?.f.easy?[]:[['orig','Original key']]),...(S.group?[]:[['easy','Easy wins']]),['boss','Boss level'],['old','By year'],['set',`Setlist ${S.saved.filter(i=>{const x=DB.find(s=>s.id===i);return x&&!hidden(x)}).length||''}`]].map(([id,t])=>{
  const b=btn(t.trim(),()=>{tab=id;shown=12;chips();list()});if(id===tab)b.className='on';b.setAttribute('aria-pressed',id===tab);return b}))}
// By year starts around their teens rather than a century ago. Searching looks at every year.
let from=null,fromBorn=null;
function byYear(r,q){
  r=[...r].sort((a,b)=>a.s.year-b.s.year);const last=r.at(-1)?.s.year,w=$('from');$('when').hidden=!!q||!r.length||last<=1950;if($('when').hidden)return r;
  if(from==null||fromBorn!==S.born){from=Math.min(S.born+13,now-8);fromBorn=S.born}
  w.min=1950;w.max=last;const y=Math.min(last,Math.max(1950,from));w.value=y;const t=y<=1950?'All the way back':`From ${y}`;
  $('fromy').textContent=t;w.setAttribute('aria-valuetext',t);w.style.setProperty('--at',(y-1950)/(last-1950)*100+'%');
  return y<=1950?r:r.filter(x=>x.s.year>=y);
}
$('from').oninput=()=>{from=+$('from').value;shown=12;list()};
function list(){
  const q=norm($('q').value);let r=tab==='set'?fits.slice():inGenre();
  if(tab==='orig')r=r.filter(x=>!x.f.shift&&!x.f.over);if(tab==='set')r=r.filter(x=>S.saved.includes(x.s.id));
  // One list: songs rooms love, plus any where the crowd has a part. Those carry the star.
  if(tab==='crowd')r=r.filter(x=>x.s.crowd||x.s.call);if(tab==='parts')r=r.filter(x=>S.group?x.f.parts?.length:x.s.parts);if(tab==='boss'||tab==='easy')r=r.filter(x=>x.e.level===tab);if(tab==='old')r=byYear(r,q);else $('when').hidden=true;
  if(tab!=='old'&&tab!=='set')r=duetsFirst(thinRap(r));
  r=r.filter(x=>norm(x.s.title+' '+x.s.artist).includes(q));
  $('count').textContent=r.length?`${r.length} ${S.lang&&tab!=='set'?S.lang+' ':''}${S.genres.length===1&&tab!=='set'?S.genres[0]+' ':''}${tab==='set'?'on your setlist':(r.length===1?'song':'songs')+(fits[0].f.easy?S.group?' for':'':r.length===1?' fits':' fit')}${tab==='set'?'':S.group?' your group':S.duo?' you both':''}`:q?'No matches':S.genres.length&&tab!=='you'&&tab!=='set'?`No ${S.genres.join(' or ')} here`:tab==='crowd'||tab==='star'?'No crowd songs fit yet':tab==='parts'?S.group?'No split songs fit your group':'No real duets fit you both':tab==='set'?'Tap a heart to start your setlist':tab==='boss'?S.group?'No boss levels for this lot. Show-offs':'No boss levels here':tab==='orig'?'Nothing fits without a key change':S.group?'Nothing fits. Add another singer':S.duo?'Nothing fits you both. Try a new partner':S.mute.length&&!fits.length?'You noped everything! Tap Filters to bring some back':'Too narrow. Sing again, a bit higher and lower';
  $('songs').replaceChildren(...r.slice(0,shown).map(o=>{const {s,f,e}=o;const li=el('li'),d=el('div');
    d.append(el('b','',s.title),el('small','',`${s.artist}, ${s.year} · ${mins(s)}`),el('br'),el('span','k',s.rap?'Mostly rapped':label(f)+(f.over&&!f.a?', a stretch':'')),el('small','',(f.a&&s.parts)||f.group||f.easy?'':s.rap?' · any voice':` · ${s.src==='about'?'about ':''}${name(s.lo)}–${name(s.hi)}`));
    if(f.a)d.append(el('small','why',both(s,f)));if(s.lang)d.querySelector('b').append(' ',el('em','lang',s.lang));if(f.group)d.append(...jobLines(o,'why'));if(f.group?f.parts?.length:s.parts)d.querySelector('b').append(' ',el('em','duo',f.group?'Split into parts':'Duet'));
    if(s.call){d.querySelector('b').append(' ',star());d.append(el('small','why',`Crowd: ${s.call}`))}if(s.drag)d.append(el('small','why',`Heads up: ${s.drag}.`));
    if(o.fans?.length)d.querySelector('b').append(' ',el('em','fave',fanTag(o.fans)));
    if(s.explicit)d.querySelector('b').append(' ',el('em','x','Explicit'));
    if(e.level!=='mid')d.querySelector('b').append(' ',el('em',e.level,{boss:S.duo||S.group||f.easy?'Boss level':'Boss level for you',great:'Great fit',easy:'Easy win'}[e.level]));
    if(e.level==='boss'&&e.why)d.append(el('small','why',e.why));const two=el('span','two');two.append(heart(s),nope(s));li.append(d,link(s),two);return li}));
  $('more').hidden=r.length<=shown;
  const a=el('a','','Singing Carrots');a.href='https://singingcarrots.com/';a.target='_blank';a.rel='noopener';
  $('src').replaceChildren(`${DB.filter(s=>s.src==='sc').length} of ${DB.filter(s=>!s.rap).length} sung songs’ ranges come from `,a,'. “About” means less certain, so try the chorus first.'+(S.duo||S.group?' Who sings what is estimated too.':''));
}
// Everything that isn't a song lives in a sheet that slides up.
const sheets=['dvoice','dvibe','dpals'].map($);
for(const [b,d] of [['edit','dvoice'],['vibe','dvibe'],['pals','dpals']])$(b).onclick=()=>$(d).showModal();
for(const d of sheets)d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)d.close()}};
$('tip').onclick=()=>go('hi');
$('clean').onclick=()=>{S.clean=!S.clean;S.auto=false;shown=12;page=0;save();results()};
$('q').oninput=()=>{shown=12;list()};$('more').onclick=()=>{shown+=24;list()};

const boot=d=>{let o=d?.step?d:null;if(!o)try{o=JSON.parse(localStorage.getItem(KEY))}catch{}
  if(o)Object.assign(S,o);S.born=+S.born||1990;if(!Array.isArray(S.saved))S.saved=[];if(!Array.isArray(S.genres))S.genres=[];if(!Array.isArray(S.crew))S.crew=[];if(!Array.isArray(S.favs))S.favs=[];if(!Array.isArray(S.nope))S.nope=[];S.mute=(Array.isArray(S.mute)?S.mute:[]).filter(g=>GENRES[g]);if(!DB.some(s=>s.themes.includes(S.theme)))S.theme='';if(!DB.some(s=>s.lang===S.lang))S.lang='';
  if(S.step==='name'&&S.naming)return go('name');if(S.step==='name')S.step='done';
  go(S.step==='done'||S.step==='type'?S.step:S.step==='lo'&&S.hi!=null?'lo':['hi','lo'].includes(S.step)?'hi':'year')};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({...S}));
hot?.ready?hot.ready(boot):boot(hot?.data);
window.karaokeTest={badScores:()=>fits.filter(x=>!Number.isFinite(x.score)).length,play,choose,ctx:()=>pctx};
}
