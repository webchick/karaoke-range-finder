// Pure music logic: note names, pitch detection, song matching. No DOM.
const NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const name=m=>NAMES[m%12].replace('#','♯')+(Math.floor(m/12)-1);
const midi=n=>{const [,l,a,o]=n.match(/^([A-G])([#b]?)(\d)$/);return NAMES.indexOf(l)+(a==='#'?1:a==='b'?-1:0)+12*(+o+1)};

// YIN pitch detection. Returns a fractional MIDI number, or null for silence or noise.
function pitch(buf,rate){
  const W=buf.length>>1, lo=Math.floor(rate/1400), hi=Math.min(W-1,Math.ceil(rate/60));
  let e=0;for(let i=0;i<W;i++)e+=buf[i]*buf[i];
  if(Math.sqrt(e/W)<.006)return null;
  const d=new Float32Array(hi+1);let sum=0;d[0]=1;
  for(let t=1;t<=hi;t++){let s=0;for(let i=0;i<W;i++){const x=buf[i]-buf[i+t];s+=x*x}sum+=s;d[t]=sum?s*t/sum:1}
  for(let t=lo;t<hi;t++)if(d[t]<.15){
    while(t+1<hi&&d[t+1]<d[t])t++;
    const a=d[t-1],b=d[t],c=d[t+1],q=a+c-2*b,f=rate/(t+(q?(a-c)/(2*q):0));
    return 69+12*Math.log2(f/440);
  }
  return null;
}

// Noise-tolerant version for loud rooms: lower sample rate, longer window, and it reports
// how unclear the pitch is (0 = clean, 1 = noise) instead of giving up.
function pitchLoud(buf,rate,cut=60){
  const q=Math.max(1,Math.round(rate/16000)),r=rate/q,N0=Math.floor(buf.length/q),N=N0-(cut>100?200:0),x=new Float32Array(N);
  let e=0,lp=0;const hp=Math.exp(-2*Math.PI*cut/r),y=[0,0,0],p=[0,0,0],n=cut>100?3:1,skip=n>1?200:0;
  for(let i=0;i<N0;i++){let v=0;for(let j=0;j<q;j++)v+=buf[i*q+j];v/=q;
    for(let k=0;k<n;k++){const u=v;v=y[k]=hp*(y[k]+u-p[k]);p[k]=u}lp+=.45*(v-lp);if(i>=skip){x[i-skip]=lp;e+=lp*lp}}
  const rms=Math.sqrt(e/N),hi=Math.ceil(r/60),lo=Math.floor(r/1100),W=N-hi-1,d=new Float32Array(hi+2);
  let sum=0,best=1;d[0]=1;
  for(let t=1;t<=hi+1;t++){let s=0;for(let i=0;i<W;i++){const z=x[i]-x[i+t];s+=z*z}sum+=s;d[t]=sum?s*t/sum:1;if(t>=lo&&t<=hi&&d[t]<best)best=d[t]}
  for(let t=lo;t<=hi;t++)if(d[t]<=best+.1&&d[t]<=d[t-1]&&d[t]<=d[t+1]){
    const a=d[t-1],b=d[t],c=d[t+1],k=a+c-2*b;
    return {rms,unclear:b,midi:69+12*Math.log2(r/(t+(k?(a-c)/(2*k):0))/440)};
  }
  return {rms,unclear:1,midi:null};
}
// Listens to the room first, then follows a slide from any easy note to the highest (or lowest) one.
// A note counts once it's been held for a moment. The ring fills while nothing beats the best so far.
class Tracker{
  constructor(lo,hi,high){Object.assign(this,{lo,hi,high,cut:high?190:60,room:[],votes:[],t0:null,floor:0,start:null,best:null,noisy:false,since:0})}
  push(buf,rate,t){
    this.t0??=t;const f=pitchLoud(buf,rate,this.cut),age=t-this.t0;
    if(age<900){this.room.push(f.rms);return{state:'room',progress:0}}
    if(!this.floor){this.room.sort((a,b)=>a-b);this.floor=Math.max(.003,this.room[Math.floor(this.room.length*.75)]||0)}
    // A very clear pitch also counts, in case they were already singing during the room check.
    const loud=f.rms>this.floor*1.35||(f.unclear<.1&&f.rms>this.floor*.7),good=loud&&f.midi!=null&&f.unclear<.5&&f.midi>this.lo-.5&&f.midi<this.hi+.5;
    if(good)this.votes.push({t,m:f.midi,w:1-f.unclear});
    this.votes=this.votes.filter(v=>t-v.t<1500);
    const up=this.high?1:-1,near=this.votes.filter(v=>Math.abs(v.m-f.midi)<.8);
    if(good){
      const held=near.reduce((s,v)=>s+v.w,0),mid=near.reduce((s,v)=>s+v.w*v.m,0)/held,span=t-near[0].t;
      // Slides pass through the notes in between. A leap with nothing between is often a misheard octave or
      // someone else, so it has to last longer.
      const gain=this.best==null?0:up*(mid-this.best),path=this.votes.map(v=>up*(v.m-this.best)).filter(d=>d>-1&&d<gain).sort((a,b)=>a-b);
      const leap=gain>4&&[0,...path,gain].some((d,i,l)=>i&&d-l[i-1]>2.5),need=leap?[12,700]:this.best==null?[8,400]:[6,300];
      if(held>=need[0]*.65&&near.length>=need[0]&&span>=need[1]&&(this.best==null||gain>.5)){
        this.start??=mid;this.best=mid;this.since=t;this.noisy=near.reduce((s,v)=>s+1-v.w,0)/near.length>.2}
    }
    const moved=this.best==null?0:Math.abs(this.best-this.start),wait=moved>=3?3200:7000;
    const progress=this.best==null?0:Math.min(1,(t-this.since)/wait);
    return {noisy:this.noisy,state:loud?'sing':'quiet',progress,moved,now:good&&near.length>2?Math.round(f.midi):null,note:this.best==null?null:Math.round(this.best),locked:progress>=1};
  }
}

// Best way to fit a song in lo..hi: original key, a key change, an octave move, or a small stretch.
// Once the key is changing anyway, a few more presses are cheap, so it also leaves room at the top.
function fit(s,lo,hi){
  if(s.rap)return {oct:0,k:0,shift:0,over:0,top:12,cost:1};
  let best=null;
  for(const oct of[0,-12,12])for(let k=-6;k<=6;k++){
    const shift=oct+k,top=hi-s.hi-shift,bottom=s.lo+shift-lo,over=Math.max(0,-top)+Math.max(0,-bottom);
    if(over>2)continue;
    const cost=(k?.6+.4*Math.abs(k):0)+(oct?1.5:0)+Math.max(0,-top)*5+Math.max(0,-bottom)*1.3+.9*Math.max(0,2-Math.max(0,top))+.5*Math.max(0,1-Math.max(0,bottom));
    if(!best||cost<best.cost)best={oct,k,shift,over,top,cost};
  }
  return best;
}
// How a song sits for THIS singer, in the suggested key. lo..hi is the range they find comfortable, so a song
// inside it is never a boss on range alone. s.tough marks songs that are demanding for anyone.
//   boss:  the tough stuff lands on or above their top note
//   great: original key and makes good use of their voice
//   easy:  plenty of room to spare
function effort(s,f,lo,hi){
  if(s.rap)return s.tough?{level:'boss',use:.7,why:'Fast, with a lot of words.'}:{level:'mid',use:.7,why:''};
  const use=(s.hi-s.lo)/(hi-lo),past=Math.max(0,-f.top);
  if(past&&(s.tough||past>1))return {level:'boss',use,why:`Goes ${past>1?'two notes':'a note'} above your comfortable range${s.tough?', with big belts, long notes or fast runs':''}.`};
  if(s.tough&&f.top===0)return {level:'boss',use,why:'The big belts, long notes or fast runs hit your very top note.'};
  if(!f.shift&&!past&&use>=.6)return {level:'great',use,why:''};
  return {level:!s.tough&&!f.over&&f.top>=2&&use<=.85?'easy':'mid',use,why:''};
}
// How well a song suits the voice, 0 to about 1: original key, and using a good share of the range without maxing it out.
function suits(f,e,rap){
  if(rap)return .5;  // rap fits anyone, so it shouldn't crowd out songs that fit this voice
  return .5*Math.exp(-(((e.use-.8)/.22)**2))+(f.shift?0:.35)-(f.oct?.15:0)-.03*Math.abs(f.k)-.12*f.over+(f.top>=1&&f.top<=5?.15:0);
}
// Duets: one shared key, while each singer picks their own octave. Singers are {lo,hi}.
// Songs with parts try both ways round; anything else is sung together.
function pair(s,A,B){
  const side=(p,v,k)=>{
    if(p.rap)return {rap:true,part:p.name,oct:0,k:0,shift:0,over:0,top:12,use:.7,cost:.3};
    let best=null;
    for(const oct of[0,-12,12]){
      const shift=oct+k,top=v.hi-p.hi-shift,bottom=p.lo+shift-v.lo,over=Math.max(0,-top)+Math.max(0,-bottom);if(over>2)continue;
      const cost=(oct?1.5:0)+Math.max(0,-top)*5+Math.max(0,-bottom)*1.3+.9*Math.max(0,2-Math.max(0,top));
      if(!best||cost<best.cost)best={part:p.name,oct,k,shift,over,top,use:(p.hi-p.lo)/(v.hi-v.lo),cost};
    }
    return best;
  };
  const whole={lo:s.lo,hi:s.hi,rap:s.rap},[p,q]=s.parts||[whole,whole];let best=null;
  for(let k=-6;k<=6;k++)for(const [x,y] of s.parts?[[p,q],[q,p]]:[[p,q]]){
    if(s.rap&&k)continue;
    const a=side(x,A,k),b=a&&side(y,B,k);if(!b)continue;
    const cost=a.cost+b.cost+(k?.6+.4*Math.abs(k):0);
    if(!best||cost<best.cost)best={a,b,k,oct:0,shift:k||a.oct||b.oct,over:Math.max(a.over,b.over),cost};
  }
  return best;
}
function pairEffort(s,f){
  if(s.rap)return s.tough?{level:'boss',why:'Fast, with a lot of words.'}:{level:'mid',why:''};
  const v=[f.a,f.b],past=Math.max(...v.map(x=>-x.top));
  if(past>1||(s.tough&&past>=0))return {level:'boss',why:''};
  if(!f.shift&&past<=0)return {level:'great',why:''};
  return {level:!s.tough&&!f.over&&v.every(x=>x.top>=2)?'easy':'mid',why:''};
}
// Groups: one shared key. A song works if somebody can lead it (or every part has a singer); the rest join the chorus.
// crew is [{lo,hi,rap}]; people without lo/hi are only here for the chorus.
// cast also reads .fan: this is their go-to song, so they should lead it.
function seat(p,v,k){
  if(v.lo==null)return null;let best=null;
  for(const oct of[0,-12,12]){
    const shift=oct+k,top=v.hi-p.hi-shift,bottom=p.lo+shift-v.lo,over=Math.max(0,-top)+Math.max(0,-bottom);if(over>2)continue;
    const cost=(oct?1.5:0)+Math.max(0,-top)*5+Math.max(0,-bottom)*1.3+.9*Math.max(0,2-Math.max(0,top));
    if(!best||cost<best.cost)best={oct,k,shift,over,top,use:(p.hi-p.lo)/(v.hi-v.lo),cost};
  }
  return best;
}
function groupFit(s,crew){
  const end=(k,whole,parts)=>{
    const sung=parts?parts.map(r=>r.filter(Boolean)).filter(r=>r.length):[whole.filter(Boolean)];
    const lead=sung.map(r=>r.reduce((a,b)=>b.cost<a.cost?b:a));
    return {group:true,k,oct:0,shift:k,over:Math.max(0,...lead.map(x=>x.over)),whole,parts,lead,share:whole.filter(Boolean).length/crew.length};
  };
  if(s.rap)return end(0,crew.map(()=>null),[]);
  for(const parts of[s.team||s.parts,null]){
    if(parts===undefined)continue;let best=null,low=1/0;
    for(let k=-6;k<=6;k++){
      const whole=crew.map(v=>seat(s,v,k)),rows=parts&&parts.map(p=>p.rap?[]:crew.map(v=>seat(p,v,k)));
      if(parts?rows.some((r,i)=>!parts[i].rap&&!r.some(Boolean)):!whole.some(Boolean))continue;
      const cost=(k?.6+.4*Math.abs(k):0)+(parts?rows.reduce((t,r)=>t+(r.length?Math.min(...r.filter(Boolean).map(x=>x.cost)):0),0):crew.reduce((t,v,i)=>t+(v.lo==null?0:whole[i]?Math.min(6,whole[i].cost):7),0));
      if(cost<low){low=cost;best=end(k,whole,rows)}
    }
    if(best)return best;
  }
  return null;
}
// Hand out the jobs. load[i] counts how often person i has had the spotlight, so leads get shared; luck(i,j) is 0 to 1.
function cast(s,f,crew,load,luck){
  const n=crew.length,least=Math.min(...load),turn=i=>(load[i]-least)*2.5,jobs=crew.map(()=>[]),rapper=crew.some(v=>v.rap);
  const wants=(i,j)=>turn(i)*(crew[i].rap?0:1)+luck(i,j)*12+(crew[i].rap?-20:0)-(crew[i].fan?20:0)+(crew[i].lo==null?6:0);
  const parts=f.parts&&!s.rap?s.team||s.parts:null;
  if(s.rap){
    const pool=crew.map((_,i)=>i).filter(i=>!rapper||crew[i].rap).sort((a,b)=>wants(a,0)-wants(b,0));
    for(const i of pool.slice(0,2))jobs[i].push({job:'lead'});
  }else if(parts){
    // Few parts and few people, so try every way round. Doubling up is a last resort.
    let best=null,low=1/0;const pick=[];
    const go=(j,c)=>{
      if(c>=low)return;if(j===parts.length){low=c;best=[...pick];return}
      for(let i=0;i<n;i++){
        const x=parts[j].rap?{cost:0}:f.parts[j][i];if(!x)continue;
        const again=pick.slice(0,j).filter(q=>q===i).length;pick[j]=i;
        go(j+1,c+again*50+60+(parts[j].rap?wants(i,j):x.cost*1.5+turn(i)+luck(i,j)*12-(crew[i].fan&&!again?6:0)));
      }
    };
    go(0,0);best.forEach((i,j)=>jobs[i].push({job:'part',part:parts[j],...(f.parts[j][i]||{oct:0,over:0})}));
  }else{
    const pool=crew.map((_,i)=>i).filter(i=>f.whole[i]).sort((a,b)=>f.whole[a].cost*1.2-(crew[a].fan?30:0)+turn(a)+luck(a,0)*12-(f.whole[b].cost*1.2-(crew[b].fan?30:0)+turn(b)+luck(b,0)*12));
    for(const i of pool.slice(0,2))jobs[i].push({job:'lead',...f.whole[i]});
  }
  jobs.forEach((x,i)=>{if(x.length)load[i]++;else x.push({job:'chorus',oct:f.whole[i]?.oct||0,over:0})});
  return jobs;
}
function groupEffort(s,f){
  if(s.rap)return s.tough?{level:'boss',why:'Fast, with a lot of words.'}:{level:'mid',why:''};
  if(s.tough&&f.lead.some(x=>x.top<1))return {level:'boss',why:''};
  return {level:!f.k&&!f.over&&f.lead.every(x=>!x.oct)?'great':'mid',why:''};
}
// How much a song is like one the singer already loves, 0 to about 1: style, era, artist, energy and how hard you have to sing.
function alike(s,t){
  let same=s.lang&&s.lang===t.lang?.25:0;if(s.artist&&t.artist){const who=a=>a.toLowerCase().split(/ & | ft\. | and /);if(who(s.artist).some(a=>who(t.artist).includes(a)))same+=.25}
  const g=x=>x.genres.filter(y=>y!=='Kids and family'),a=g(s),b=g(t),both=a.filter(x=>b.includes(x)).length,all=new Set([...a,...b]).size;
  const style=all?both/all:0,era=Math.exp(-(((s.year-t.year)/8)**2)/2);
  let r=.45*style+.25*era;
  if(t.lo==null)return Math.min(1,r/.7*.9+same);  // typed in by hand, so style and era are all there is to go on
  r+=.1*(!!s.tough===!!t.tough)+.1*(!!s.crowd===!!t.crowd)+.1*Math.exp(-(((s.hi-t.hi)/4)**2)/2);
  return Math.min(1,(s.rap===t.rap?r:r*.6)+same);
}
// How many ordinary voices can manage a song in its original key, 0 to 1, for people who skip the singing.
// Eight typical voices, low to high, each about an octave and a half; anyone may move an octave.
function anyone(s){
  if(s.rap)return s.tough?0:.4;let t=0;
  for(const lo of[41,43,45,47,53,55,57,59]){let b=0;
    for(const o of[-12,0,12]){const over=Math.max(0,s.hi+o-lo-18)+Math.max(0,lo-s.lo-o);b=Math.max(b,over?over<=2?.5:0:1)}t+=b/8}
  return t;
}
// Songs from your teens stick hardest; singalong standards are known at any age.
function know(s,born,now=new Date().getFullYear()){
  const a=s.year-born,floor=[.05,.3,.62][s.fame];let peak=Math.exp(-(((a-16)/8)**2)/2);
  // Under 19s haven't had those years yet: they know what's out now, and "everyone knows it" oldies much less.
  if(now-born<=18){peak=Math.exp(-(((now-s.year)/6)**2)/2);return Math.max(peak*(.7+.15*s.fame),s.year<born?floor*.45:floor)+.1*peak}
  return Math.max(peak*(.7+.15*s.fame),floor)+.1*peak;
}
if(typeof module!=='undefined')module.exports={name,midi,pitch,pitchLoud,Tracker,fit,effort,suits,pair,pairEffort,groupFit,cast,groupEffort,alike,anyone,know};
