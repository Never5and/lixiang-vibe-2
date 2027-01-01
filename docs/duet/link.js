/* Point-to-point playback control. No video, audio or account data is transmitted.
   The local server and same-browser transport use the same small message vocabulary. */
(function () {
'use strict';
const mono=()=>performance.now();
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
const SIGNAL='https://never5and-games.netlify.app/.netlify/functions/pair';
const internet=location.origin==='https://never5and.github.io';
const SONG=document.body.dataset.song==='steady'?'steady':'duet';
const SONGS={steady:'稳稳地接住你',duet:'理想 Vibe-2'};
const local=!!document.querySelector('meta[name="vibe-lan"]');
class VibeWire {
 constructor(role,code,onopen,ondata,onend,onhint=()=>{}) {
  this.onhint=onhint;
  this.id=random();this.role=role;this.code=code;this.peer='';this.active=false;
  this.closed=false;this.last=mono();this.pulse=0;this.samples=[];this.rtt=0;this.delta=0;
  this.onopen=onopen;this.ondata=ondata;this.onend=onend;
  this.name='同机';this.opened=Date.now();this.key='vibe-2|stars.v3|'+code;
 }
 open(hall) {
  if(hall?.lobby&&hall.active){
   // Keep the original playback clock, readiness and scene protocol.
   this.name=hall.path;
   this.bc={postMessage:packet=>hall.send(packet),close:()=>hall.close()};
   // Both seats are already present on the private per-title channel.
   // Skip the public room search and do not invite another tab.
   this.id=(hall.seat?'2':'1').repeat(24);
   this.peer=(hall.seat?'1':'2').repeat(24);
   this.active=true;this.last=mono();
   hall.onmessage=packet=>this.inbox(packet);
   queueMicrotask(()=>{if(hall.active&&!this.closed){this.ping();this.onopen(this)}});
  }else if(local){
   this.name='局域网';
   let u=new URL('link/'+this.code+'/'+this.role,location.href);
   u.protocol=location.protocol==='https:'?'wss:':'ws:';
   try {
    this.ws=new WebSocket(u);
    this.ws.onopen=()=>this.find();
    this.ws.onmessage=e=>{if(typeof e.data==='string'&&e.data.length<=2048){try{this.inbox(JSON.parse(e.data))}catch{}}};
    this.ws.onclose=()=>this.fail('局域网连接已断开，请重新配对。');
    this.ws.onerror=()=>this.fail('连不上本地放映机，请确认两个窗口使用同一地址。');
   }catch{this.fail('此设备未能打开局域网连接。');return}
  } else {
   try {
    this.bc=new BroadcastChannel(this.key);
    this.bc.onmessage=e=>this.inbox(e.data);
   }catch{
    try {
     localStorage.setItem(this.key+'.check','1');localStorage.removeItem(this.key+'.check');
     this.storage=e=>{if(e.key===this.key&&e.newValue){try{this.inbox(JSON.parse(e.newValue))}catch{}}};
     window.addEventListener('storage',this.storage);
    } catch {if(!internet){this.fail('这个浏览器不能在窗口之间传消息，可选择独立设备定时。');return}}
   }
   this.find();
   if(internet)this.delay=setTimeout(()=>this.direct(),680);
  }
  this.timer=setInterval(()=>{
   if(this.closed)return;
   if(this.active){
    if(mono()-this.last>9500)return this.fail('另一边暂时离线。回到两个窗口后，请重新配对。');
    if(++this.pulse%2===0)this.ping();
   }else{
    if(mono()-this.last>120000)return this.fail('配对码已过期，请重新选择。');
    this.find();
   }
  },490);
 }
 find(){this.post('hello',this.opened,'')}
 post(type,payload=null,to=this.peer){
  if(this.closed)return;
  const data={v:3,song:SONG,s:this.role,id:this.id,to,type,x:payload};
  try{
   if(this.dc&&this.dc.readyState==='open'){
    if(this.dc.bufferedAmount>64000)throw Error('busy');
    this.dc.send(JSON.stringify(data));return;
   }
   if(this.bc)this.bc.postMessage(data);
   if(this.ws&&this.ws.readyState===1){
    if(this.ws.bufferedAmount>65536)throw Error('link busy');
    this.ws.send(JSON.stringify(data));
   }
   if(this.storage){localStorage.setItem(this.key,JSON.stringify(data));localStorage.removeItem(this.key)}
  }catch{if(type!=='bye')this.fail('连接中断，请重新配对。')}
 }
 send(msg){if(this.active)this.post('data',msg)}
 ping(){this.post('ping',mono())}
 age(t){return this.samples.length?Math.max(0,Math.min(.52,(mono()+this.delta-t)/1000)):.004}
 inbox(d) {
  if(this.closed||!d||typeof d!=='object')return;
  if(d.type==='full')return this.fail('这块屏幕已经入座，请确认中控和副驾选择了不同位置。');
  if(d.type==='offline')return this.fail('另一边已离开，两屏播放已暂停。');
  if(d.v!==3||typeof d.id!=='string'||!(/^[0-9a-f]{24}$/).test(d.id)||d.id===this.id||d.to&&d.to!==this.id||!['left','right'].includes(d.s))return;
  const x=d.x,who=d.id;
  const title=d.song===undefined?'duet':d.song;
  // Unversioned tabs play the original. A mistyped pin must never change
  // the title or the playhead of an already connected pair.
  if(title!==SONG){
   if(this.active||this.role===d.s||!['hello','mismatch','offer'].includes(d.type))return;
   if(this.role==='left'){
    this.post('mismatch',null,who);
    this.onhint('副驾选了另一首歌。两边都选《'+SONGS[SONG]+'》再连接。');
   }else{
    const want=typeof title==='string'&&Object.prototype.hasOwnProperty.call(SONGS,title)?'《'+SONGS[title]+'》':'同一首歌';
    this.fail('两块屏选的歌不同。请返回选歌，和中控一起选'+want+'。');
   }
   return;
  }
  if(d.type==='busy'&&!this.active)return this.fail('这个位置已被使用，请换一个配对码。');
  if(d.type==='hello'){
   if(d.s===this.role){
    if(this.active||x>this.opened||(this.opened===x&&who>this.id))this.post('busy',null,who);
    else this.fail('这个配对码已有人使用，请换一个。');
    return;
   }
   if(this.active){if(this.peer!==who)this.post('busy',null,who);else this.post('welcome');return}
   if(this.role==='left'){
    if(!this.offer||this.offer===who||mono()-this.offered>2050){
     this.offer=who;this.offered=mono();this.post('offer',null,who)
    }
   }else this.find();
   return;
  }
  if(d.s===this.role||this.peer&&this.peer!==who||d.to!==this.id)return;
  if(d.type==='offer'&&!this.active&&this.role==='right'){
   if(!this.offer||this.offer===who||mono()-this.offered>2050){
    this.offer=who;this.offered=mono();this.post('accept',null,who);
   }
   return;
  }
  if(!this.active){
   if(who!==this.offer)return;
   if(this.role==='left'&&d.type==='accept'||this.role==='right'&&d.type==='welcome'){
    this.peer=who;this.active=true;this.fastPath();this.last=mono();
    this.post('welcome');this.ping();this.onopen(this);
   }
   return;
  }
  this.last=mono();
  if(d.type==='bye')return this.fail('另一边已退出，已为你暂停影片。');
  if(d.type==='accept'){this.post('welcome');return}
  if(d.type==='ping'&&Number.isFinite(x)){this.post('pong',[x,mono()]);return}
  if(d.type==='pong'&&Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)){
   const now=mono(),rtt=now-x[0];
   if(rtt<0||rtt>1250)return;
   this.samples.push([rtt,x[1]-(now+x[0])/2]);if(this.samples.length>14)this.samples.shift();
   // The shortest round trip is least affected by decoder stalls.
   let best=this.samples.reduce((a,b)=>a[0]<b[0]?a:b);
   this.delta=best[1];this.rtt=best[0];
   return;
  }
  if(d.type==='data'&&Array.isArray(x)&&x.length<20&&typeof x[0]==='string')this.ondata(x);
 }
 fastPath(){
  clearTimeout(this.delay);
  if(!this.dc&&this.pc){
   try{this.pc.close()}catch{}
   this.pc=null;this.releaseRoom();
  }
 }
 releaseRoom(){
  if(!this.registered)return;
  this.registered=false;
  fetch(SIGNAL,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',keepalive:true,headers:{'Content-Type':'text/plain'},body:JSON.stringify({...this.registration,leave:true})}).catch(()=>{});
 }
 async direct(){
  if(this.closed||this.active||!window.RTCPeerConnection||!internet)return;
  let pc,remote=false,submitted=false,failed=0,sdp='',target='';
  const seat=Number(this.role==='right');
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),q=>('0'+q.toString(16)).slice(-2)).join('');
  this.registration={id,game:'vibe2',code:this.code,seat};
  const still=()=>this.pc===pc&&!this.active&&!this.dc&&!this.closed;
  const wait=n=>new Promise(resolve=>setTimeout(resolve,n));
  const gather=async desc=>{
   await pc.setLocalDescription(desc);
   if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
    let alarm=setTimeout(resolve,2600);
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(alarm);resolve()}};
   });
   return pc.localDescription.sdp;
  };
  const bind=dc=>{
   if(dc.label!=='vibe2'||dc.readyState==='closed'){try{dc.close()}catch{}return}
   const begin=()=>{
    if(!still()){if(this.dc!==dc)dc.close();return}
    this.dc=dc;this.name='双屏直连';this.last=mono();
    if(this.bc){this.bc.close();this.bc=null}
    if(this.storage){window.removeEventListener('storage',this.storage);this.storage=null}
    this.offer='';this.find();
    setTimeout(()=>this.releaseRoom(),2600);
   };
   dc.onmessage=e=>{
    if(this.dc!==dc||typeof e.data!=='string'||e.data.length>2048)return;
    let data;try{data=JSON.parse(e.data)}catch{return}
    this.inbox(data);
   };
   dc.onopen=begin;
   dc.onclose=dc.onerror=()=>{if(this.dc===dc&&!this.closed)this.fail('另一屏已断开，请重新配对。')};
   if(dc.readyState==='open')begin();
  };
  try{
   // The user's existing signalling service exchanges temporary data-channel descriptions.
   // Only private-network candidates are requested. No camera, microphone, STUN or TURN.
   pc=this.pc=new RTCPeerConnection({iceServers:[]});
   if(seat)pc.ondatachannel=e=>bind(e.channel);
   else{bind(pc.createDataChannel('vibe2',{ordered:true}));sdp=await gather(await pc.createOffer())}
   let tries=0;
   while(still()&&tries++<90){
    let reply;
    const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),7200);
    try{
     this.registered=true;
     const res=await fetch(SIGNAL,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain'},signal:ctl.signal,body:JSON.stringify({...this.registration,sdp:submitted?'':sdp,target})});
     if(!res.ok)throw Error('unavailable');
     reply=await res.json();failed=0;
    }catch{
     if(!still())return;
     if(++failed>=4){this.onhint('暂时连不上配对服务。可改用定时开场或局域网放映包。');return}
     this.onhint('正在重连配对服务…');await wait(620*failed);continue;
    }finally{clearTimeout(timeout)}
    if(!still()){this.releaseRoom();return}
    if(reply.busy){this.fail('这个位置已被使用，请更换配对码后再试。');return}
    if(reply.retry){await wait(375);continue}
    if(sdp)submitted=true;
    if(!remote&&typeof reply.sdp==='string'&&reply.sdp.length>0&&reply.sdp.length<=15000&&typeof reply.peer==='string'){
     if(!/^v=0/.test(reply.sdp)||!reply.sdp.includes('m=application')||/m=(audio|video)/.test(reply.sdp))throw Error('unsupported media');
     remote=true;target=reply.peer;
     this.onhint('已找到另一屏，正在建立直连…');
     await pc.setRemoteDescription({type:seat?'offer':'answer',sdp:reply.sdp});
     if(seat){sdp=await gather(await pc.createAnswer());submitted=false;continue}
    }
    if(remote&&submitted){
     setTimeout(()=>{if(still())this.fail('两屏未能直连。请连接同一个可互访的网络，或试试定时开场。')},14200);
     return;
    }
    await wait(tries<7?780:1420);
   }
  }catch{if(still())this.onhint('未能建立浏览器直连。可改用定时开场或局域网放映包。')}
 }

 fail(text){if(!this.closed){this.close(false);this.onend(text)}}
 close(notify=true){
  if(this.closed)return;
  if(notify&&this.active)this.post('bye');
  this.closed=true;this.active=false;clearInterval(this.timer);clearTimeout(this.delay);
  this.releaseRoom();
  for(const pipe of [this.dc,this.pc])if(pipe)try{pipe.close()}catch{}
  if(this.storage)window.removeEventListener('storage',this.storage);
  if(this.ws)try{this.ws.close()}catch{}
  if(this.bc)this.bc.close();
 }
}
VibeWire.lan=local;VibeWire.online=internet;
VibeWire.pin=()=>String(crypto.getRandomValues(new Uint16Array(1))[0]%10000).padStart(4,'0');
// Local QR symbol for the current seat invitation. Version 6-M, byte mode.
// Neither the room code nor a private projection URL goes to a QR service.
VibeWire.invitation=function(canvas,href){
 const text=new TextEncoder().encode(href);
 if(!text.length||text.length>106)return false;
 const bytes=new Uint8Array(108);
 let ptr=0;
 const add=(num,len)=>{for(let j=len-1;j>=0;j--,ptr++)bytes[ptr>>3]|=((num>>j)&1)<<(7-ptr%8)};
 add(4,4);add(text.length,8);for(const c of text)add(c,8);
 add(0,4);
 let pad=0;while(ptr<864)add(pad++%2?17:236,8);
 function product(a,b){
  let c=0;
  for(;b;b>>=1){if(b&1)c^=a;a=(a<<1)^((a&128)?285:0)}
  return c;
 }
 // Four equal 27-byte blocks, each protected by 16 parity bytes.
 const poly=new Uint8Array(17);poly[0]=1;
 for(let j=0,p=1;j<16;j++,p=product(p,2)){
  for(let i=j+1;i>0;i--)poly[i]^=product(p,poly[i-1]);
 }
 const stream=new Uint8Array(172);
 for(let k=0;k<4;k++){
  const d=new Uint8Array(43);
  for(let i=0;i<27;i++)stream[i*4+k]=d[i]=bytes[27*k+i];
  for(let j=0;j<27;j++)for(let i=1;i<=16;i++)d[j+i]^=product(poly[i],d[j]);
  for(let i=27;i<43;i++)stream[i*4+k]=d[i];
 }
 const n=41,base=Array.from({length:n},()=>new Int8Array(n).fill(-1));
 for(let i=0;i<n;i++)base[i][6]=base[6][i]=1-i%2;
 for(let [cx,cy] of [[3,3],[n-4,3],[3,n-4],[34,34]]){
  const dot=cx===34&&cy===34,radius=dot?2:4;
  for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
   if(cx+i<0||cy+j<0||cx+i>=n||cy+j>=n)continue;
   const d=Math.max(Math.abs(i),Math.abs(j));
   base[cy+j][cx+i]=+(dot?d!==1:d!==4&&d!==2);
  }
 }
 function format(g,id){
  let v=id<<10;
  for(let i=12;i>=10;i--)if(v>>i&1)v^=0x537<<(i-10);
  const f=((id<<10)|v)^0x5412,b=i=>(f>>i)&1;
  for(let i=0;i<6;i++)g[i][8]=b(i);
  g[7][8]=b(6);g[8][8]=b(7);g[8][7]=b(8);
  for(let i=9;i<15;i++)g[8][14-i]=b(i);
  for(let i=0;i<8;i++)g[8][n-1-i]=b(i);
  for(let i=8;i<15;i++)g[n-15+i][8]=b(i);
  g[n-8][8]=1;
 }
 format(base,0);
 const masks=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,
  (x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,
  (x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
 function cost(g){
  let total=0,dark=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const z=g[y][x];dark+=z;
   if(x&&y&&z===g[y][x-1]&&z===g[y-1][x]&&z===g[y-1][x-1])total+=3;
  }
  for(let axis=0;axis<2;axis++)for(let i=0;i<n;i++){
   let last=-1,run=0,pattern=0;
   for(let j=0;j<n+4;j++){
    const v=j>=n?0:axis?g[j][i]:g[i][j];
    pattern=(pattern*2+v)&2047;
    if(pattern===0x5d0||pattern===0x05d)total+=40;
    if(j>=n)continue;
    run=v===last?run+1:1;last=v;
    if(run>=5)total+=run===5?3:1;
   }
  }
  return total+10*Math.floor(Math.abs(dark*20/(n*n)-10));
 }
 let best=null,score=Infinity;
 for(let m=0;m<8;m++){
  const g=base.map(row=>row.slice());
  format(g,m);
  let at=0,up=true;
  for(let hi=n-1;hi>0;hi-=2,up=!up){
   if(hi===6)hi--;
   for(let j=0;j<n;j++)for(let x=hi;x>=hi-1;x--){
    const y=up?n-1-j:j;
    if(g[y][x]!==-1)continue;
    g[y][x]=((stream[at>>3]>>(7-at%8))&1)^Number(masks[m](x,y)===0);
    at++;
   }
  }
  if(at!==1383)return false;
  const s=cost(g);
  if(s<score){best=g;score=s}
 }
 const px=8;
 canvas.width=canvas.height=(n+8)*px;
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#101422';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(best[y][x])ctx.fillRect((x+4)*px,(y+4)*px,px,px);
 return true;
};
// Same HH:MM:SS displayed on both devices, even if entered 30 seconds late.
VibeWire.timedCode=(stamp=Date.now()+37000)=>{
 const d=new Date(Math.ceil(stamp/5000)*5000);
 return [d.getMinutes(),d.getSeconds()].map(n=>('0'+n).slice(-2)).join('');
};
VibeWire.target=(code,stamp=Date.now())=>{
 if(!/^[0-5][0-9][0-5][0-9]$/.test(code))return 0;
 const d=new Date(stamp);d.setMinutes(+code.slice(0,2),+code.slice(2),0);
 const match=[+d-3600000,+d,+d+3600000].sort((a,b)=>Math.abs(a-stamp)-Math.abs(b-stamp))[0];
 return (match-stamp>150000||match-stamp<-170000)?0:match;
};
window.VibeWire=VibeWire;
})();
