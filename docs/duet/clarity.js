/* Single-clock 60 fps high bit rate playback. One multiplexed buffer.
   Standard playback and the two separate seats are regular MP4 files. */
(function(){
'use strict';
const mime='video/mp4; codecs="avc1.64002A,mp4a.40.2"';
class VibeDetail {
 static supported(){
  try{
   return location.protocol.startsWith('http')&&!VibeWire.lan&&!!window.MediaSource&&
    MediaSource.isTypeSupported(mime)&&!!window.fetch&&!!window.AbortController;
  }catch{return false}
 }
 constructor(film,start,onerror){
  this.film=film;this.start=start;this.onerror=onerror;
  this.opened=false;this.closed=false;this.have=new Set();this.task=false;
  this.source=new MediaSource();this.url=URL.createObjectURL(this.source);
  this.source.addEventListener('sourceopen',()=>this.begin(),{once:true});
  this.nudge=()=>this.fill();
  this.onseek=()=>{
   this.start=0;
   const k=this.loading;
   if(this.abort&&this.index&&k!=null&&Math.abs(this.locate(film.currentTime)-k)>1){
    this.wrong=true;this.abort.abort();
   }
   this.fill();
  };
  this.events=['playing','play','timeupdate','waiting','canplay','pause'];
  for(const event of this.events)film.addEventListener(event,this.nudge);
  film.addEventListener('seeking',this.onseek);
  this.deadline=setTimeout(()=>this.fail(),21000);
  film.preload='auto';film.src=this.url;
 }
 async get(name,n=0){
  for(let trial=0;trial<2;trial++){
   if(this.closed)throw Error();
   this.wrong=false;
   const a=this.abort=new AbortController();
   const timer=setTimeout(()=>a.abort(),trial?8700:11500);
   try{
    const rev=VibeWire.online&&['index.json','head.mp4','001.m4s','002.m4s','046.m4s','047.m4s'].includes(name)?'?v=4':'';
    const r=await fetch((document.body.dataset.mediaRoot||'')+'plus/'+name+rev,{credentials:'omit',signal:a.signal,referrerPolicy:'no-referrer'});
    if(!r.ok)throw Error();
    const result=n?await r.arrayBuffer():await r.json();
    if(n&&result.byteLength!==n)throw Error();
    return result;
   }catch{
    if(this.wrong||this.closed||trial)throw Error();
   }finally{clearTimeout(timer);this.abort=null}
  }
 }
 operate(fn){
  return new Promise((resolve,reject)=>{
   const buf=this.buffer;
   const clear=()=>{
    buf.removeEventListener('updateend',ok);buf.removeEventListener('error',bad);buf.removeEventListener('abort',bad);
   };
   const ok=()=>{clear();resolve()},bad=e=>{clear();reject(e)};
   buf.addEventListener('updateend',ok);buf.addEventListener('error',bad);buf.addEventListener('abort',bad);
   try{fn(buf)}catch(e){bad(e)}
  });
 }
 async begin(){
  if(this.closed||this.opened)return;
  this.opened=true;
  try{
   this.buffer=this.source.addSourceBuffer(mime);
   const index=this.index=await this.get('index.json');
   if(index.fps!==60||index.total!==11213||index.codec!=='avc1.64002A'||!index.pieces.length||index.pieces.length>130)throw Error();
   this.stop=index.total/index.fps;
   this.source.duration=this.stop;
   const h=await this.get('head.mp4',index.init[0]);
   if(this.closed)return;
   await this.operate(b=>b.appendBuffer(h));
   if(this.closed)return;
   this.live=true;this.fill();
  }catch{this.fail()}
 }
 locate(t){
  const list=this.index.pieces;
  for(let j=list.length-1;j>0;j--)if(list[j][0]<=t*60+.0001)return j;
  return 0;
 }
 when(k){return k<this.index.pieces.length?this.index.pieces[k][0]/60:this.stop}
 async evict(t){
  if(this.have.size<9)return;
  // Keep a few complete, independently decodable blocks around the playhead.
  for(const i of Array.from(this.have)){
   if(this.when(i+1)>t-10&&this.when(i)<t+25)continue;
   // Both tracks in a moof have a common decode clock. Removing close to an
   // AAC boundary may evict the start of the next GOP, so retain a small guard.
   const a=this.when(i),b=this.when(i+1);
   await this.operate(s=>s.remove(Math.max(0,a-.000002),Math.min(this.stop,b-.085)));
   this.have.delete(i);
   if(this.closed)return;
  }
 }
 async fill(){
  if(this.closed||!this.live||this.task)return;
  this.task=true;
  let more=false;
  try{
   const t=this.film.currentTime||this.start||0;
   const k=this.locate(Math.max(0,t-.09)),last=this.locate(t+(this.film.paused?.25:13));
   let missing=k;
   while(missing<=last&&this.have.has(missing))missing++;
   if(missing>last){
    if(last===this.index.pieces.length-1&&this.source.readyState==='open'&&!this.buffer.updating)this.source.endOfStream();
    return;
   }
   await this.evict(t);
   if(this.closed)return;
   this.loading=missing;
   const body=await this.get(String(missing).padStart(3,'0')+'.m4s',this.index.pieces[missing][1]);
   if(this.closed)return;
   await this.operate(s=>s.appendBuffer(body));
   this.have.add(missing);clearTimeout(this.deadline);
   more=true;
  }catch{if(this.wrong)more=true;else this.fail()}
  finally{
   this.task=false;this.loading=null;
   if(more&&!this.closed)this.fill();
  }
 }
 fail(){
  if(this.closed)return;
  this.close();this.onerror();
 }
 close(){
  if(this.closed)return;
  this.closed=true;clearTimeout(this.deadline);
  this.film.removeEventListener('seeking',this.onseek);
  for(let e of this.events)this.film.removeEventListener(e,this.nudge);
  if(this.abort)this.abort.abort();
  URL.revokeObjectURL(this.url);
 }
}
window.VibeDetail=VibeDetail;
})();
