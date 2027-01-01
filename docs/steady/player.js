/* 稳稳地接住你. 'duet' is the unpaired control film. Only panorama and
   the explicit preview use the two-story video.
   For two browsers the control seat is the time authority, never a second audio source. */
(function(){
'use strict';
const $=id=>document.getElementById(id),clamp=(a,b,x)=>Math.max(a,Math.min(x,b)),now=()=>performance.now();
const config=new URLSearchParams(location.search),fragment=new URLSearchParams(location.hash.slice(1));
const app=$('app'),film=$('movie'),glass=$('aperture'),mirror=$('second'),mc=mirror.getContext('2d',{alpha:false});
const sheet=document.querySelector('.sheet'),shade=$('shade'),nav=$('strip'),seek=$('seek');
const tracks=window.VIBE_TRACKS;
const mediaRoot=document.body.dataset.mediaRoot||'';
const mp4={panorama:'Duet',preview:'Duet',duet:'Control',left:'Control',right:'Passenger'};
const title={panorama:'大连屏',preview:'双画面预览',duet:'中控正片',left:'中控',right:'副驾'};
const menu=['manual','pairing','chapterView','ticket','fault'];
const labels=tracks.map(item=>item.key);
const small=()=>matchMedia('(max-width:720px)').matches;
const hasTouch=matchMedia('(pointer:coarse)').matches;
const pad=num=>('0'+Math.floor(num)).slice(-2);
function mmss(val){if(!Number.isFinite(val)||val<0)val=0;return pad(val/60)+':'+pad(val%60)}
function prettyDate(n){const d=new Date(n);return [d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join(':')}
function src(mode){return mediaRoot+'Steady_'+mp4[mode]+'_720p60.mp4'+(VibeWire.online?'?v=6':'')}
function textBtn(id,txt,icon){
 const b=$(id);b.title=txt;b.setAttribute('aria-label',txt);
 b.querySelector('use').setAttribute('href','#i-'+icon);
}
function pressed(id,check){$(id).setAttribute('aria-pressed',String(!!check))}
let mode='',stack=false,started=false,playing=false,stuck=false,scrubbing=false,wasPlaying=false,ready=false;
let duration=5458/60,afterLoad=null,frameT=0,uiTime=0,stageSerial=0,swapping=false,scene=-2,lastStamp=-1;
let forced=false,immersive=false,hideTimer,keepTimer,bufferTimer,toastTimer,panel='',lastFocus=null;
let muted=false,wake=null,afterModal=false,remoteEnd=false,finished=false;
let wire=null,joinMode='live',seat='left',pin='',waiting=false,clock=null,epoch=0;
let sentAt=0,desired=false,peerBusy=false,peerStamp=0,lastSnap=-1000,followAim=null,previousReport=0;
let remoteBlocked=false,loadingRemote=false,lagPause=null;
let retryMode='panorama',retryAt=0,pairSeek=0,ticketReturn=null;
const paired=()=>!!(wire&&wire.active),other=()=>paired()&&mode==='right';
const seatMode=()=>mode==='left'||mode==='right',single=()=>mp4[mode]!=='Duet';
const position=()=>afterLoad!==null&&!ready?afterLoad:target();
const rate=v=>{if(Math.abs(film.playbackRate-v)>.001)try{film.playbackRate=v}catch{}};
const target=()=>Number.isFinite(film.currentTime)?film.currentTime:0;
const game=new StarRelay(paintAwards,emitGame);
const hasDetail=!!window.VibeDetail&&VibeDetail.supported();
let detail=null,useDetail=hasDetail&&(config.get('hq')==='1'||!config.has('hq')&&N5Display.high);
function displayQuality(){
 const b=$('quality');
 b.hidden=false;$('enhance').hidden=!hasDetail||single();
 $('boost').textContent=useDetail?'切回标准播放':'切到高清+';
 b.textContent=N5Display.title;
 b.title='画质设置 · '+N5Display.title+(detail&&!single()?' · 正在高码率播放':'');
 b.setAttribute('aria-label',b.title);pressed('quality',N5Display.high);
 $('play-picture').textContent='画质设置 · '+N5Display.title;
}
function newGrade(){
 const next=hasDetail&&N5Display.high,resume=playing||afterModal||desired;
 const replace=useDetail!==next&&!single();
 useDetail=next;
 if(replace){
  const t=film.ended?0:position();
  if(panel)closePanel(false);
  applySource(mode,t,resume);
 }else{fit();displayQuality()}
}
function qualitySwitch(){
 if(single()||!hasDetail)return;
 N5Display.set(useDetail?'balanced':'full');
}
function normalQuality(){
 if(!detail||single())return;
 const t=target()||afterLoad||0,resume=playing||desired;
 useDetail=false;applySource(mode,t,resume);
 toast('高清+ 暂时不可用，已切回标准播放。',3400);
}
function toast(msg,ms=2350){
 const el=$('toast');clearTimeout(toastTimer);el.textContent=msg;el.hidden=false;toastTimer=setTimeout(()=>el.hidden=true,ms);
}
function message(t){
 const el=$('transport');
 if(t){el.innerHTML='<svg><use href="#i-'+t+'"></use></svg>';el.hidden=false}
 else el.hidden=true;
}
function setStarted(on){
 started=on;app.classList.toggle('started',started);$('poster').hidden=started;
 $('seam').hidden=mode!=='preview'||!started;
 $('start').hidden=started||waiting;
 $('score').hidden=!game.enable||!started||waiting||!playing;
 if(started)return;
 message('');
}
let wantLoop=config.get('loop')==='1';
function loopUI(){
 const b=$('loopPlay'),ok=!clock&&!wire&&!waiting&&!game.enable;
 film.loop=!!(wantLoop&&ok);b.disabled=!ok;pressed('loopPlay',film.loop);
 b.textContent=ok?'循环播放 · '+(film.loop?'开':'关'):'关闭互动并退出配对后可循环播放';
}
$('loopPlay').onclick=()=>{wantLoop=!wantLoop;loopUI()};
function refreshUI(){
 loopUI();
 const done=film.ended||finished||remoteEnd,active=playing&&!done;
 textBtn('toggle',active?'暂停':done?'再看一遍':'播放',active?'pause':done?'again':'play');
 textBtn('mute',mode==='right'?'副驾静音':film.muted?'开启声音':'静音',film.muted?'mute':'vol');
 $('mute').disabled=mode==='right';
 document.body.classList.toggle('playing',active);
 $('score').hidden=!game.enable||!started||waiting||!active;
 $('try').textContent=game.enable?'关闭爱心接力':'开启爱心接力';
 if(!started||active||waiting||stuck)message('');else message(done?'again':'play');
 $('start').querySelector('span').textContent=({panorama:'一起出发',duet:'播放正片',preview:'同屏播放',left:'播放中控',right:'同步播放'})[mode]||'播放';
 $('start').hidden=started||waiting;
 $('pair').querySelector('span').textContent=paired()||clock||waiting?'退出联动':'两屏配对';
 pressed('pair',paired()||clock||waiting);
 $('connection').hidden=!paired()&&!clock;
 $('chapterButton').hidden=!!clock||waiting;
 $('trim').hidden=!clock||mode!=='right';
 $('seek').disabled=!!clock||waiting;
 $('toggle').disabled=waiting;
 $('where').textContent=clock?'定时 · '+title[mode]:paired()?wire.name+' · '+title[mode]:'';
 $('where').parentElement.title=paired()?'往返约 '+Math.round(wire.rtt)+' 毫秒':'';
 $('game').title=game.enable?'关闭爱心接力':'开启爱心接力';
 $('preview').hidden=seatMode();
 $('preview').textContent=mode==='preview'?'返回中控正片':'在一块屏上预览双画面';
 $('keyGame').textContent=mode==='duet'?'A 点亮爱心':'A 送出　L 接住';
 displayQuality();
}
function awards(){
 nav.textContent='';$('markers').textContent='';
 tracks.forEach((g,i)=>{
  const b=document.createElement('button'),t=Math.max(0,g.b-.95);
  b.className='stop';b.title='回到'+g.key+' '+mmss(t);
  b.setAttribute('aria-label','跳到第 '+(i+1)+' 颗心，'+labels[i]+'，'+mmss(t));
  b.innerHTML='<span class="print" style="--x:'+(i/7*100)+'%"><svg><use href="#i-star"/></svg><time>'+mmss(t)+'</time></span><span class="label"><small>0'+(i+1)+'</small>'+labels[i]+'</span>';
  b.onclick=()=>jump(t,true);nav.appendChild(b);
  const marker=document.createElement('i');marker.style.left=(100*g.c/duration)+'%';$('markers').appendChild(marker);
 });
}
function paintAwards(){
 for(let i=0;i<8;i++){
  const a=!!(game.lights[0]&(1<<i)),b=!!(game.lights[1]&(1<<i));
  let btn=nav.children[i];if(!btn)continue;
  const main=mode==='duet';
  btn.classList.toggle('got',game.enable&&a&&(main||b));btn.classList.toggle('one',game.enable&&!main&&a!==b);
  $('markers').children[i].classList.toggle('got',game.enable&&(a||(!main&&b)));
 }
 paintCaption();
}
function paintCaption(){
 const copy={
  panorama:'左边穿过像素城，右边组装一台相机。',
  duet:'配对后，副驾跟着黄帽同学造相机。',
  preview:stack?'上方跟着车队，下方跟着黄帽同学造相机。':'左边跟着车队，右边跟着黄帽同学造相机。',
  left:'中控播放原声，和副驾一起出发。',right:'副驾跟着黄帽同学收信、造相机、按快门。声音由中控播放。'};
 const active=game.enable;
 $('headline').textContent=active?'接爱心 '+game.count+' / 8':mode==='duet'?'中控正片':mode==='preview'?'双画面预览':'爱心接力';
 $('caption').textContent=active?(
  clock?'点按本屏的爱心，定时模式各自计分。':
  mode==='duet'?'点一下爱心就能点亮这一站，一共有八颗心。':
  mode==='left'?'点爱心送给副驾，点空白处送小心心。':mode==='right'?'点爱心帮理想同学接住，点空白处送小心心。':
  stack?'先点上面的爱心送出，再到下面接住。':'先点左边的爱心送出，再到右边接住。'
 ):copy[mode];
 $('format').textContent=(single()?'16:9':mode==='preview'?'2 × 16:9':'32:9')+'  ·  '+(useDetail&&!single()?'720P+':'720P')+' / 60';
}
function progress(t,force=false){
 if(scrubbing&&!force)return;
 const frac=clamp(0,1,t/duration);
 seek.value=t;$('elapsed').style.width=frac*100+'%';$('head').style.left=frac*100+'%';
 const sec=Math.floor(t+.00001);
 if(lastStamp!==sec||force){
  lastStamp=sec;
  $('current').textContent=mmss(t>=duration-.04?Math.round(duration):t);
  seek.setAttribute('aria-valuetext',$('current').textContent+' / '+$('total').textContent);
  let next=-1;
  for(let j=0;j<8;j++){if(started&&t>=tracks[j].b-1.1)next=j}
  if(next!==scene){scene=next;Array.from(nav.children).forEach((b,j)=>b.classList.toggle('selected',j===next))}
 }
}
function bufferRange(){
 let t=target(),end=0;
 try{let b=film.buffered;for(let j=0;j<b.length;j++)if(b.start(j)<=t+.3&&b.end(j)>t-.12)end=b.end(j)}catch{}
 $('loaded').style.width=clamp(0,100,end*100/duration)+'%';
}
function updateStuck(on){
 stuck=on;clearTimeout(bufferTimer);
 if(on&&started&&!waiting&&!film.ended){
  bufferTimer=setTimeout(()=>{if(stuck&&started&&!waiting&&playing){$('spinner').hidden=false;message('')}},560);
 }else $('spinner').hidden=true;
}
function drawMirror(){
 if(!stack||film.readyState<2||!film.videoWidth||!started)return;
 const w=film.videoWidth/2,h=film.videoHeight;
 try{mc.drawImage(film,w,0,w,h,0,0,mirror.width,mirror.height)}catch{}
}
function filmframe(t,meta){
 frameT=meta.mediaTime;drawMirror();
 if('requestVideoFrameCallback'in film)film.requestVideoFrameCallback(filmframe);
}
function visibleTime(stamp){
 return Math.abs(frameT-stamp)<.064 ? frameT : stamp;
}
function relayInput(x,y,key=-1){
 // A seek may finish before the next overlay repaint on the other screen.
 game.t=visibleTime(target());
 game.touch(x,y,key);
}
let overlayAt=-Infinity;
function tick(t){
 if(playing&&started&&!film.paused){
  const stamp=target();
  if(stack&&!('requestVideoFrameCallback'in film))drawMirror();
  if(t-uiTime>31){progress(stamp);uiTime=t}
  if(game.enable&&(!window.N5Display.low||t-overlayAt>=32)){
   overlayAt=t;
   game.draw(visibleTime(stamp),!waiting&&!stuck&&!scrubbing);
  }
 }
 requestAnimationFrame(tick);
}
function playbackControls(delay){
 if(immersive&&playing&&!panel&&!waiting&&!scrubbing&&film.currentTime<.55){
  clearTimeout(hideTimer);
  app.classList.add('hiddenUi','cleanStart');
  return;
 }
 showChrome(delay);
}
function showChrome(delay=2440){
 app.classList.remove('cleanStart');
 clearTimeout(hideTimer);app.classList.remove('hiddenUi');
 if(immersive&&playing&&!panel&&!waiting&&!scrubbing&&document.visibilityState!=='hidden'){
  hideTimer=setTimeout(()=>{if(!panel&&!waiting&&playing&&!scrubbing)app.classList.add('hiddenUi')},delay)
 }
}
function autoWide(){
 const ratio=innerWidth/Math.max(1,innerHeight);
 return ratio>=2.36||mode==='duet'&&ratio>=1.66||ratio>1&&(innerHeight<=540||seatMode());
}
const nativeScreen=()=>document.fullscreenElement||document.webkitFullscreenElement;
const canExpand=()=>!!(document.fullscreenEnabled&&app.requestFullscreen||document.webkitFullscreenEnabled&&app.webkitRequestFullscreen);
function fit(){
 immersive=!!(forced||document.fullscreenElement||document.webkitFullscreenElement||autoWide()&&!app.classList.contains('windowed'));
 document.body.classList.toggle('immersive',immersive);
 const area=$('stage'),W=immerseWidth(),H=immersive?app.clientHeight:Math.max(230,innerHeight-(small()?218:214));
 function immerseWidth(){return immersive?app.clientWidth:area.clientWidth}
 const tall=innerWidth<innerHeight*.99;
 stack=mode==='preview'&&tall;
 app.classList.toggle('stack',stack);
 let ratio=stack?8/9:single()?16/9:32/9;
 const w=Math.max(1,Math.min(W,ratio*H));
 glass.style.width=w+'px';glass.style.height=w/ratio+'px';
 const extra=mode==='preview'&&started;
 $('seam').hidden=!extra;
 if(stack){
  const screen=window.N5Display;
  const x=Math.min(screen.best?8192:screen.low?768:screen.balanced?1024:1280,Math.max(320,Math.round(w*screen.density(undefined,true))));
  if(mirror.width!==x){mirror.width=x;mirror.height=Math.round(x*9/16)}
  drawMirror();
 }
 game.fit(mode,stack);paintCaption();
 const fullNow=nativeScreen()||forced||immersive&&!canExpand();
 textBtn('full',fullNow?'退出全屏':'全屏',fullNow?'exit':'full');
}
async function full(){
 if(nativeScreen()||forced||immersive&&!canExpand()){
  forced=false;app.classList.add('windowed');
  try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.webkitFullscreenElement)document.webkitExitFullscreen()}catch{}
 }else{
  app.classList.remove('windowed');forced=true;
  try{if(app.requestFullscreen)await app.requestFullscreen({navigationUI:'hide'});else if(app.webkitRequestFullscreen)app.webkitRequestFullscreen()}catch{
   if(immersive){forced=false;app.classList.add('windowed')}
  }
 }
 fit();showChrome();
}
async function stay(on){
 if(!navigator.wakeLock)return;
 if(!on||document.visibilityState!=='visible'){
  if(wake){try{await wake.release()}catch{}wake=null}
 }else if(!wake){try{wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>wake=null)}catch{}}
}
function showPanel(name,title,pause=true){
 clearTimeout(toastTimer);$('toast').hidden=true;
 if(!panel)lastFocus=document.activeElement;
 if(pause&&playing&&!clock){
  afterModal=!paired()&&(name==='manual'||name==='chapterView');cmd('pause');
 }
 panel=name;shade.hidden=false;document.body.classList.add('lock');showChrome();
 sheet.classList.toggle('ticket',name==='ticket');
 sheet.classList.toggle('chapters',name==='chapterView');
 if(name==='chapterView')$('chapterView').appendChild(nav);
 for(const s of menu)$(s).hidden=s!==name;
 $('sheetTitle').textContent=title;sheet.scrollTop=0;sheet.focus({preventScroll:true});
}
function closePanel(resume=true){
 let prior=panel;panel='';shade.hidden=true;document.body.classList.remove('lock');
 if(prior==='chapterView')$('stations').insertBefore(nav,$('stations').querySelector('footer'));
 if(lastFocus&&document.contains(lastFocus)&&!lastFocus.hidden)try{lastFocus.focus({preventScroll:true})}catch{}
 if(prior==='pairing'&&waiting&&!clock)leave(true);
 if(prior==='pairing'&&!seatMode()&&!waiting){
  if(!film.getAttribute('src'))applySource(mode,afterLoad||0,false);
  else address(mode);
 }
 if(prior==='ticket'&&ticketReturn!==null){
  const t=ticketReturn;ticketReturn=null;
  applySource('duet',t,false);
 }
 if(afterModal&&resume&&!film.ended&&!waiting)cmd('play');
 afterModal=false;showChrome();
}
function failure(detail){
 retryMode=seatMode()?'duet':mode;retryAt=position();updateStuck(false);
 if(wire||clock){disconnect();detail+=' 已退出联动，重试后可以重新配对。'}
 $('problem').textContent=detail;$('fallback').href=src(retryMode);
 showPanel('fault','暂时没能开场',false);
}
function openTicket(ended=false){
 if(panel&&panel!=='ticket')return;
 if(!ended&&clock&&playing){toast('定时播放仍在继续，片尾可以保存车票。');return}
 const from=mode==='panorama'?'大连屏 · 爱心接力':mode==='duet'?'双联屏 · 中控正片':clock?'定时合拍 · '+title[mode]:'双联屏 · 爱心接力';
 $('stub').removeAttribute('src');$('take').removeAttribute('href');$('take').hidden=false;
 $('fare').textContent=(game.enable||game.count)?(game.duets===8?'八次接力全部完成，八盏心形灯一起亮了。':game.count===8?'八颗心都点亮了！保存这张车票吧。':'这一程点亮了 '+game.count+' 颗心。'):'从第一个问号，到最后一张合影。';
 $('missing').hidden=!game.enable||(mode==='duet'?game.count===8:game.duets===8)||!!clock;
 $('missing').textContent=game.count===8?'回去补齐双人接力':'回到漏掉的爱心';
 showPanel('ticket',ended?'合影完成':'合影车票',!ended);
 game.ticket(from,mode==='duet'||!!clock&&!paired()).then(url=>{
  $('stub').src=url;$('take').href=url;
 }).catch(()=>{$('fare').textContent='此浏览器无法保存图片，仍可重播影片。';$('take').hidden=true});
}
function setGame(value,tell=true){
 game.set(value);refreshUI();
 if(paired()&&tell){wire.send(['game',+value]);report()}
 if(tell&&value){
  if(mode==='duet'){
   const tip='点一下爱心，点亮这一站';
   if(started&&playing)game.hint(tip,2100);else toast(tip,2400);
  }else if(started&&playing)game.hint(mode==='right'?'看见爱心时，点一下接住':mode==='left'?'点一下爱心送给副驾':stack?'先在上面点，再到下面接':'先点左边，再到右边接',2100);
  else toast(mode==='right'?'点爱心接住，点空白处送小心心。':mode==='left'?'点爱心送出，点空白处送小心心。':stack?'先点上面的爱心，再到下面接。':'先点左边的爱心，再到右边接。',2600);
 }
}
function strips(){
 Array.from(nav.children).forEach((btn,i)=>{
  const b=mode==='right'||!single()&&[1,2,5,6].includes(i);
  if(mediaRoot||VibeWire.online){
   const card='stamps-'+(b?'right':'left')+'.jpg'+(VibeWire.online?'?v=6':'');
   const stripURL=new URL(mediaRoot+card,document.baseURI);
   btn.style.setProperty('--filmstrip','url("'+stripURL.href+'")');
  }else btn.style.setProperty('--filmstrip',b?'url("stamps-right.jpg")':'url("stamps-left.jpg")');
 });
}
function address(next){
 if(mediaRoot&&stageSerial===1&&!config.has('mode'))return;
 if(!location.protocol.startsWith('http'))return;
 try{
  let u=new URL(location.href);u.hash='';u.searchParams.set('mode',next);
  if(useDetail&&mp4[next]==='Duet')u.searchParams.set('hq','1');else u.searchParams.delete('hq');
  if(next==='pair'&&seat==='right')u.searchParams.set('seat',seat);else u.searchParams.delete('seat');
  if(next==='pair'&&joinMode==='clock')u.searchParams.set('join',joinMode);else u.searchParams.delete('join');
  if(u.href!==location.href)history.replaceState(null,'',u);
 }catch{}
}
function selectView(next){
 mode=next;app.dataset.mode=mode;
 pressed('pan',mode==='panorama');pressed('duo',mode!=='panorama');
 film.setAttribute('aria-label','稳稳地接住你 · '+title[mode]);
 $('direct').href=src(mode);strips();
}
function applySource(next,t=0,resume=false){
 stageSerial++;const job=stageSerial;
 // Keep the same buffered control film when joining or leaving the other seat.
 const reuse=mp4[next]==='Control'&&!film.error&&film.getAttribute('src')===src(next);
 if(detail){detail.close();detail=null}
 clearTimeout(bufferTimer);$('spinner').hidden=true;
 ready=reuse&&film.readyState>=1;swapping=!ready;playing=desired=false;stuck=false;frameT=t;remoteEnd=finished=false;
 film.pause();clearGlide();rate(1);game.clear();selectView(next);
 film.muted=mode==='right'||muted;film.defaultMuted=film.muted;
 film.poster=mediaRoot+(single()?(mode==='right'?'right.jpg':'left.jpg'):'cover.jpg');
 $('loaded').style.width='0';afterLoad=t>0&&!ready?t:null;
 // A direct invitation loads no film until a seat is chosen or the dialog is closed.
 const defer=job===1&&config.get('mode')==='pair'&&!seatMode()&&!resume;
 if(defer)film.preload='none';
 if(!defer&&useDetail&&!single()){
  try{detail=new VibeDetail(film,t,()=>{if(job===stageSerial)normalQuality()})}catch{useDetail=false}
 }
 if(!detail&&!defer){
  film.preload=seatMode()||t>0||resume?'auto':'metadata';
  if(!reuse)film.src=src(mode);
 }
 setStarted(t>.025||resume);progress(t,true);fit();refreshUI();showChrome();
 if(!seatMode()&&!defer)address(next);
 if(defer)return;
 if(reuse?Math.abs(target()-t)>.008:t>0)try{film.currentTime=t}catch{}
 if(reuse)bufferRange();
 if(resume)play();
 setTimeout(()=>{if(stageSerial===job&&!ready&&started&&!film.error)updateStuck(true)},900);
}
function switchMode(next){
 if(mode===next&&!seatMode())return;
 const resume=(playing||afterModal)&&!film.ended&&!waiting;
 const t=film.ended?0:position();
 if(wire||clock||waiting)disconnect();
 if(panel)closePanel(false);
 if(!single()&&mp4[next]===mp4[mode]){
  selectView(next);fit();refreshUI();showChrome();address(next);
  if(resume&&!playing)play();
  return;
 }
 applySource(next,t,resume);
}
function play(){
 if(waiting&&!clock)return;
 finished=remoteEnd=false;
 if(film.ended||target()>duration-.025){film.currentTime=0;frameT=0}
 if(!started){clearTimeout(toastTimer);$('toast').hidden=true;setStarted(true);drawMirror()}
 desired=true;
 if(peerBusy&&paired()&&mode==='left'){refreshUI();return}
 const job=stageSerial;
 let p;
 try{p=film.play()}catch(e){playFail(e,job);return}
 if(p&&p.catch)p.catch(e=>playFail(e,job));
 playing=true;refreshUI();if(film.readyState<3)updateStuck(true);playbackControls(game.enable?1100:2240);
}
function playFail(e,job){
 if(job!==stageSerial||e&&e.name==='AbortError')return;
 if(detail&&e&&e.name==='NotSupportedError'){normalQuality();return}
 playing=false;desired=false;refreshUI();showChrome();updateStuck(false);
 if(e&&e.name==='NotAllowedError'){
  if(paired()&&!other())remoteBlocked=true;
  if(clock){remoteBlocked=true;waiting=false;$('hold').hidden=true}
  toast('点一次播放按钮，允许浏览器开始播放。',3400);
  report();return;
 }
 if(!film.error)failure('请确认影片已下载，或检查网络后重试。');
}
function pause(stall=false){
 if(!stall)desired=false;
 film.pause();playing=false;clearGlide();rate(1);showChrome();refreshUI();updateStuck(false);stay(false);
 if(!stall)game.clear();
}
function jump(t,resume=playing){
 if(clock){toast('定时合拍中，退出联动后可以自由拖动。');return}
 if(waiting)return;
 t=clamp(0,duration-.001,t);
 if(other()){wire.send(['jump',t,+resume]);return}
 if(panel)closePanel(false);
 finished=remoteEnd=false;
 game.clear();setStarted(true);
 if(!ready)afterLoad=t;
 frameT=t;try{film.currentTime=t}catch{}
 progress(t,true);
 if(resume&&paired())cueAfterSeek(t);
 else if(resume)play();else pause();
 report(true);
}
function cmd(action){
 if(waiting)return;
 if(other()){wire.send(['cmd',action]);return}
 if(cue)cancelCue(true);
 if(action==='restart'){
  if(panel)closePanel(false);if(clock)disconnect();
  epoch++;game.reset();jump(0,true);return;
 }
 if(clock){
  if(action==='pause'){
   pause();clock.paused=true;toast('本屏暂停。继续时会自动追上定时进度。');
  }else{clock.paused=false;remoteBlocked=false;alignClock(true)}
  return;
 }
 if(action==='play'){
  if(panel)closePanel(false);
  if(paired()&&!remoteBlocked){
   if(!started)primeMedia();
   cueAfterSeek(target());
   return;
  }
  remoteBlocked=false;play();
 }
 if(action==='pause')pause();
 report(true);
}
function replay(){
 if(panel)closePanel(false);
 if(clock){
  const place=mode;
  leave();pairPanel(place);joinMode='clock';leftPin();
 }else cmd('restart');
}
function toggle(){if(film.ended||finished||remoteEnd)replay();else cmd(playing?'pause':'play')}


// Independent windows. Only the control seat is authoritative for the song clock.
function cleanCode(s){return (s||'').replace(/[^0-9]/g,'').slice(0,4)}
function leftPin(){
 pin=joinMode==='live'?VibeWire.pin():VibeWire.timedCode();
 $('pin').textContent=pin;renderPairHint();
}
function renderPairHint(){
 const host=seat==='left',live=joinMode==='live',lan=VibeWire.lan;
 address('pair');
 pressed('routeLive',live);pressed('routeClock',!live);
 pressed('seatL',host);pressed('seatR',!host);
 $('routeLive').textContent=lan?'局域网联动':VibeWire.online?'两屏直连':'同机联动';
 $('showCode').hidden=!host;$('askCode').hidden=host;
 $('pairNote').textContent=live?(lan?'两块屏连到同一私人局域网，打开相同的放映地址。播放、暂停、爱心接力得分都会同步。':VibeWire.online?'两块屏接入同一个可互访的网络。中控准备后，副驾输入配对码。进度、爱心接力得分都会同步。':'适合同一浏览器的两个窗口。中控准备后，副驾输入配对码。播放、暂停、爱心接力得分会同步。'):'两块屏选《稳稳地接住你》，用设备时钟一起开场。请先开启系统自动校时。两边各自计分，不互传操作。';
 $('pinLabel').textContent=live?'配对码':'开场码';
 $('join').textContent=live?(host?'准备中控':'加入副驾'):'准备定时开场';
 $('newScreen').hidden=true;
 if(live){
  $('pairHint').textContent=host?'先准备中控，再在另一个窗口选择副驾。':'中控准备好后，在这里输入同一组数字。';
 }else{
  const moment=VibeWire.target(host?pin:$('code').value);
  $('pairHint').textContent=moment?'开场时间 '+prettyDate(moment)+'，两边准备好后会自动起播。':host?'开场码已过期，请点右边的换码按钮。':'开场码是中控显示的分钟和秒数。准备稍晚也能自动追上。';
 }
 $('lanNote').textContent=lan?'此地址由你的本地放映机提供。关闭放映机后请重新开始。':live?(VibeWire.online?'配对只交换临时连接信息。播放和爱心接力指令在两屏间直传。不能直连时，可选定时开场。':'不同设备可用「独立设备定时」。实时联动请用随片的局域网放映包。'):'副驾可用 + / − 每次微调 40 毫秒。定时播放只在本屏暂停，继续时会自动追上。';
}
function pairPanel(s='left',seed=''){
 if(wire||clock||waiting){leave(true);return}
 showInvite(false);
 joinMode=config.get('join')==='clock'?'clock':'live';
 seat=s;
 pairSeek=film.ended?0:position();
 $('code').value=cleanCode(seed);$('join').disabled=false;
 for(const id of ['routeLive','routeClock','seatL','seatR','refresh','code'])$(id).disabled=false;
 leftPin();showPanel('pairing','两屏配对');
 if(seat==='right'&&!seed)$('code').focus({preventScroll:true});
 if(seat==='right'&&cleanCode(seed).length===4&&joinMode==='live')$('pairHint').textContent='已填好配对码，核对后点「加入副驾」。';
}
function showInvite(on){
 const box=$('scanSeat'),canvas=$('passCode');
 $('pairing').classList.remove('inviting');box.hidden=true;
 canvas.width=canvas.width;
 if(!on||!VibeWire.online&&(!VibeWire.lan||/^127\./.test(location.hostname)))return;
 try{
  // Only this role and the fragment are needed. Do not forward unrelated query strings.
  const target=new URL('./',location.href);
  target.search='?mode=pair&seat=right';target.hash='room='+pin;
  if(!VibeWire.invitation(canvas,target.href))return;
  box.hidden=false;$('pairing').classList.add('inviting');
  $('pinLabel').textContent='手动配对';
  $('pairHint').textContent='让副驾扫码，或在另一屏输入上面的四位码。';
  $('lanNote').textContent='两屏需在同一可互访网络。二维码仅供本次配对，请勿转发。';
  $('sheetTitle').textContent='等待副驾加入';
  sheet.scrollTop=0;
 }catch{}
}
function disconnect(cancel=true){
 showInvite(false);
 cancelCue(false);
 if(wire)wire.close(cancel);
 wire=null;waiting=false;clock=null;remoteBlocked=false;peerBusy=false;desired=false;loadingRemote=false;
 clearTimeout(keepTimer);
 followAim=null;previousReport=0;peerStamp=0;lastSnap=-1000;clearTimeout(lagPause);
 $('stopWait').hidden=false;$('hold').hidden=true;rate(1);setStarted(started);refreshUI();
}
function leave(tell=false){
 const t=film.ended||finished||remoteEnd?0:!waiting&&started?position():pairSeek;
 pause();disconnect();if(panel)closePanel(false);
 applySource('duet',t,false);if(tell)toast('已退出联动，回到中控正片。');
}
function pairError(detail){
 const t=film.ended||remoteEnd||finished?0:started&&!waiting?position():pairSeek;
 pause();disconnect(false);
 // The other viewer may close first. Keep this ticket and its download alive.
 if(panel==='ticket'){
  ticketReturn=t;toast('另一屏已离开，车票仍可保存。',3200);return;
 }
 if(panel)closePanel(false);
 applySource('duet',t,false);
 toast(detail,4100);
}
function join(hall){
 if(hall?.lobby!==true)hall=null;
 if(waiting||wire||clock)return;
 const host=seat==='left',live=joinMode==='live';
 const code=host?pin:cleanCode($('code').value);
 if(!/^[0-9]{4}$/.test(code)){toast('请输入中控显示的四位数字');$('code').focus();return}
 const start=VibeWire.target(code);
 if(!live&&!start){toast('开场码已过期或无效，请重新生成。');return}
 afterModal=false;waiting=true;
 applySource(seat,host&&live?pairSeek:0,false);
 setStarted(false);
 pin=code;
 if(live){
  $('join').disabled=true;$('join').textContent=host?'正在等副驾加入…':'正在寻找中控…';
  $('pairHint').textContent=host?'在另一屏选择副驾，输入 '+code+'。':'配对码 '+code+'。确认两块屏都在此页面。';
  for(const id of ['routeLive','routeClock','seatL','seatR','refresh','code'])$(id).disabled=true;
  $('newScreen').hidden=!host;
  if(host&&!hall)showInvite(true);
  wire=new VibeWire(seat,code,(ch)=>{
   showInvite(false);
   waiting=false;closePanel(false);setStarted(false);$('spinner').hidden=true;
   sentAt=0;previousReport=0;epoch=0;peerBusy=false;desired=false;
   if(host&&pairSeek>.1)try{film.currentTime=pairSeek}catch{}
   if(!host)game.reset();
   refreshUI();showChrome();
   toast(host?'副驾已就位，点播放一起出发。':'已连上中控，准备接爱心。',1800);
   if(host)report(true);else wire.send(['ready']);
  },dataMessage,pairError,s=>{if(waiting)$('pairHint').textContent=s});
  wire.open(hall);
 }else{
  waiting=false;closePanel(false);waiting=true;
  clock={start,offset:0,paused:false,first:true};
  $('hold').hidden=false;$('holdLabel').textContent='准备开场  ·  '+prettyDate(start);$('countdown').textContent=Math.ceil((start-Date.now())/1000)+' 秒';
  $('offset').textContent='0 ms';game.reset();setStarted(false);refreshUI();
  // Prime the media element from this gesture so a later scheduled play is permitted.
  film.preload='auto';
  primeMedia();playing=false;refreshUI();alignClock();
 }
}
function primeMedia(){
 try{
  const warming=film.play();if(warming)warming.catch(()=>{});
  film.pause();
 }catch{}
}
function extraScreen(){
 if(!wire||!waiting)return;
 const url=new URL(location.href);
 url.searchParams.set('mode','pair');url.searchParams.set('seat','right');url.searchParams.delete('join');
 url.hash='room='+pin;
 window.open(url.href,'_blank','noopener');
}
function report(force=false){
 if(!paired()||other()||cue)return;
 sentAt=now();const run=playing&&!film.paused&&!stuck&&!film.seeking&&!film.ended&&!peerBusy;
 wire.send(['state',sentAt,target(),+run,+started,+game.enable,...game.lights,epoch,+force,+film.ended,+peerBusy]);
}
// A seek can take very different times on two devices. Both decoders first
// park at the requested frame. Then they receive a common monotonic start.
let cue=null,cueId=0;
function cancelCue(tell=false){
 if(!cue)return;
 if(tell&&paired()&&!other())wire.send(['cancel',cue.id]);
 clearTimeout(cue.go);cue=null;$('spinner').hidden=true;
 $('spinner').querySelector('span').textContent='正在装片';
}
function placeCue(id,t){
 cancelCue(false);clearTimeout(lagPause);peerBusy=false;loadingRemote=false;
 finished=remoteEnd=false;
 clearTimeout(toastTimer);$('toast').hidden=true;
 cue={id,at:t,since:now(),peer:false,ack:false,go:0};
 followAim=null;pause();setStarted(true);message('');
 film.preload='auto';
 if(!ready)afterLoad=t;
 if(Math.abs(target()-t)>.016)try{film.currentTime=t}catch{}
 frameT=t;progress(t,true);
}
function cueAfterSeek(t){
 placeCue(++cueId,t);
 wire.send(['cue',cue.id,t,epoch]);
}
function rollAt(stamp){
 if(!cue||cue.go)return;
 const seq=cue.id;
 cue.go=setTimeout(()=>{
  if(!cue||cue.id!==seq)return;
  cancelCue();play();report();
 },Math.max(0,stamp-now()));
}
function syncCue(){
 if(!cue||!paired()||cue.go)return;
 const age=now()-cue.since;
 if(age>14100){
  if(!other())cancelCue(true);else cancelCue();
  toast('这一段还没缓冲好，两屏都准备好后再点播放。',3000);return;
 }
 if(age>455){
  $('spinner').querySelector('span').textContent='正在对齐两块屏';
  $('spinner').hidden=false;message('');
 }
 if(!ready||film.seeking||film.readyState<(cue.at>duration-.3?2:3)||Math.abs(target()-cue.at)>.074)return;
 if(other()){
  if(!cue.ack){cue.ack=true;wire.send(['lock',cue.id])}
 }else if(cue.peer){
  const at=now()+Math.min(620,Math.max(178,wire.rtt*1.5+86));
  wire.send(['roll',cue.id,at]);rollAt(at);
 }
}
function emitGame(payload){
 if(!paired())return;
 const msg=payload.concat([epoch,now()]);
 wire.send(msg);if(!other()&&msg[0]==='hit')report();
}
function holdPeer(flag){
 if(!paired()||other()||peerBusy===flag)return;
 clearTimeout(lagPause);peerBusy=flag;
 if(flag){
  if(playing){pause(true);toast('等副驾缓冲好，一起继续。',1900)}
  lagPause=setTimeout(()=>{if(peerBusy&&paired()){peerBusy=false;desired=false;pause();toast('副驾还在缓冲，稍后点播放继续。',2700);report(true)}},11500);
 }else if(desired&&!film.ended)cueAfterSeek(target());
 report(true);
}
// A 60 Hz decoder benefits from a stable playback clock. Measure the
// sustained phase error instead of chasing every noisy currentTime read.
let glideAt=0,glideGap=0,glideRate=1,glideChange=0;
function clearGlide(){
 glideAt=glideChange=0;glideGap=0;glideRate=1;
}
function glide(gap){
 const tick=now();
 const dt=tick-glideAt;
 if(dt>480||!glideAt){
  glideGap=gap;glideAt=tick;glideChange=tick;glideRate=1;
  rate(1);return
 }
 if(dt<26)return;
 glideAt=tick;glideGap+=(1-Math.exp(-dt/145))*(gap-glideGap);
 const a=Math.abs(glideGap),direction=Math.sign(glideGap);
 if(tick-glideChange<168&&a<.065)return;
 let speed=1;
 const correcting=(glideRate-1)*direction>0;
 if(a > (correcting ? .006 : .019)){
  const step=a > .064 ? .058 : a > .034 ? .032 : .016;
  speed=1+step*direction;
 }
 if(speed!==glideRate){glideChange=tick;glideRate=speed;rate(speed)}
}
function correct(t,run,force=false,limit=.134){
 if(!ready||film.error)return;
 const here=target(),aim=clamp(0,duration-.004,t),gap=aim-here;
 if(!run){
  if(!film.paused)pause();
  if(!film.seeking&&Math.abs(gap)>.032||force&&Math.abs(gap)>.014)try{film.currentTime=aim;frameT=aim;progress(aim,true)}catch{}
  clearGlide();rate(1);return;
 }
 // A stalled receiver is waiting for bytes, not falling behind its clock.
 // Seeking the empty buffer here can swallow the waiting event and skip a handoff.
 if(other()&&(loadingRemote||stuck&&!film.paused&&film.readyState<3))return;
 const delta=Math.abs(gap);
 if((force&&delta>.045||delta>limit&&now()-lastSnap>492)&&!film.seeking){
  rate(1);lastSnap=now();clearGlide();frameT=aim;
  try{film.currentTime=aim}catch{}
 }else if(!film.seeking){
  if(mode==='right'&&!clock)glide(gap);
  else {
   const factor=mode==='right'?.073:.026;
   rate(delta<.012?1:1+clamp(-factor,factor,gap*.94));
  }
 }
 if(film.paused&&!remoteBlocked&&aim<duration-.028&&!(film.ended&&aim>duration-.51))play();
}
function alignClock(force=false){
 if(!clock||clock.paused||remoteBlocked)return;
 const clockT=(Date.now()-clock.start+clock.offset)/1000;
 if(clockT<0){
  $('countdown').textContent=Math.ceil(-clockT)+' 秒';
  return;
 }
 if(waiting){waiting=false;$('hold').hidden=true;setStarted(true);refreshUI()}
 if(!ready&&clock.first){film.preload='auto';updateStuck(true);return}
 if(clockT>duration+.111){
  finished=true;if(!film.ended){pause();if(!panel)openTicket(true)}
  clock.paused=true;return;
 }
 correct(clockT,true,force||clock.first,.132);
 clock.first=false;
}
function trim(n){
 if(!clock)return;
 clock.offset=clamp(-3000,3000,clock.offset+n);
 $('offset').textContent=(clock.offset>0?'+':'')+clock.offset+' ms';
 if(clock.offset!==0)toast('副驾'+(clock.offset>0?'提前 ':'延后 ')+Math.abs(clock.offset)+' 毫秒',1000);
 alignClock(true);showChrome();
}
function dataMessage(m){
 if(!paired())return;
 const [k,a,b,c,d,e,f,g,h,i,j,l]=m;
 if(k==='cue'&&other()&&Number.isInteger(a)&&Number.isFinite(b)&&b>=0&&b<=duration&&Number.isInteger(c)&&c>=epoch){
  if(c!==epoch){epoch=c;game.reset()}
  if(panel)closePanel(false);
  placeCue(a,b);return;
 }
 if(cue&&a===cue.id){
  if(k==='cancel'&&other()){cancelCue(false);return}
  if(k==='lock'&&!other()){cue.peer=true;syncCue();return}
  if(k==='roll'&&other()&&Number.isFinite(b)){
   rollAt(clamp(now(),now()+720,b-wire.delta));return;
  }
 }
 if(k==='hit'){
  if(a!==(mode==='left'?1:0)||!Number.isInteger(b)||b<0||b>=8||c!==epoch)return;
  game.receive(a,b);
  if(!other())report();return;
 }
 if(k==='hello'){
  if(a!==(mode==='left'?1:0)||![b,c].every(n=>Number.isInteger(n)&&n>=0&&n<=1000)||d!==epoch||!Number.isFinite(e))return;
  game.wave(a,b/1000,c/1000,wire.age(e)*1000);return;
 }
 if(k==='game'&&(a===0||a===1)){
  setGame(!!a,false);if(!other())report();return;
 }
 if(k==='state'&&other()){
  if(cue)return;
  if(!m.slice(1).every(Number.isFinite)||a<previousReport||b<-.006||b>duration+.1||h<epoch)return;
  previousReport=a;
  if(epoch!==h){epoch=h;game.reset();if(panel==='ticket')closePanel(false)}
  if(!!e!==game.enable)setGame(!!e,false);
  game.setLights(f,g|game.lights[1]);
  if(!!d!==started)setStarted(!!d);
  if(j){
   if(!remoteEnd){
    remoteEnd=true;followAim=null;pause();progress(duration,true);
    if(Math.abs(target()-duration)>.043)try{film.currentTime=duration}catch{}
    if(!finished&&panel!=='ticket')openTicket(true);
   }
   finished=true;return;
  }
  remoteEnd=false;
  if(b<duration-.085)finished=false;
  if(panel&&c)closePanel(false);
  if(!d){progress(b,true);followAim=null;return}
  followAim={time:a,media:b,running:!!c};peerStamp=now();
  if(l&&loadingRemote&&film.readyState>=3){loadingRemote=false;wire.send(['buffer',0])}
  correct(b+(c?wire.age(a):0),!!c,!!i);
  refreshUI();return;
 }
 if(k==='ready'&&!other())report(true);
 if(k==='buffer'&&!other()&&(a===1||a===0))holdPeer(!!a);
 if(other())return;
 if(k==='cmd'&&['pause','play','restart'].includes(a))cmd(a);
 if(k==='jump'&&Number.isFinite(a)&&a>=0&&a<=duration&&(b===0||b===1)){jump(a,!!b);report(true)}
}
function partnerPulse(){
 if(clock)alignClock();
 if(!paired())return;
 if(cue){syncCue();return}
 if(other()){
  if(followAim&&followAim.running&&now()-peerStamp<494&&!film.seeking)correct(followAim.media+wire.age(followAim.time),true);
  if(loadingRemote&&film.readyState>=3){loadingRemote=false;wire.send(['buffer',0])}
 }else if(now()-sentAt>(playing?172:590))report();
}


// Events and controls. Pointer positions are always relative to the optical gate.
function onReady(){
 ready=true;swapping=false;
 duration=Number.isFinite(film.duration)?film.duration:5458/60;
 seek.max=duration;$('total').textContent=mmss(Math.round(duration));
 if(afterLoad!=null&&Math.abs(target()-afterLoad)>.06)try{film.currentTime=afterLoad}catch{}
 afterLoad=null;progress(target(),true);bufferRange();drawMirror();
 if(clock)alignClock(true);
}
film.addEventListener('loadedmetadata',onReady);
film.addEventListener('loadeddata',()=>{drawMirror();bufferRange();if(!playing)updateStuck(false)});
film.addEventListener('progress',bufferRange);
film.addEventListener('playing',()=>{
 if(waiting){film.pause();return}
 stuck=false;playing=true;desired=true;updateStuck(false);setStarted(true);
 refreshUI();playbackControls(game.enable?765:2080);report();stay(true);
 if(loadingRemote&&other()){loadingRemote=false;wire.send(['buffer',0])}
});
film.addEventListener('canplay',()=>{
 updateStuck(false);
 if(loadingRemote&&other()){loadingRemote=false;wire.send(['buffer',0])}
});
film.addEventListener('pause',()=>{
 if(!film.paused||swapping||film.ended)return;
 playing=false;game.clear();showChrome();updateStuck(false);refreshUI();progress(target());stay(false);report();
});
film.addEventListener('waiting',()=>{
 if(!started||waiting||film.paused)return;
 updateStuck(true);report();
 if(other()&&!loadingRemote&&!cue){
  clearTimeout(keepTimer);
  keepTimer=setTimeout(()=>{
   if(other()&&!cue&&!film.paused&&stuck&&film.readyState<3&&!loadingRemote){
    loadingRemote=true;wire.send(['buffer',1]);
   }
  },115);
 }
});
film.addEventListener('seeked',()=>{
 frameT=target();drawMirror();progress(target());bufferRange();
 if(film.readyState>=3||film.paused)updateStuck(false);
 report();
});
film.addEventListener('timeupdate',()=>{if(film.paused||document.hidden)progress(target())});
film.addEventListener('ended',()=>{
 finished=true;playing=false;desired=false;showChrome();rate(1);game.clear();updateStuck(false);progress(duration,true);refreshUI();report(true);stay(false);
 if(clock)clock.paused=true;
 if(!panel)openTicket(true);
});
film.addEventListener('error',()=>{
 if(film.error&&film.error.code!==1&&film.getAttribute('src')){
  if(detail){normalQuality();return}
  const m=film.error.code===2?'加载视频时网络中断。请检查连接后重试。':'浏览器没有读到影片，或当前设备不支持这个视频规格。请重试或用系统播放器打开。';
  failure(m);
 }
});
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(panel){
  if(e.key==='Escape'){e.preventDefault();closePanel();return}
  if(e.key==='Tab'){
   const live=Array.from(sheet.querySelectorAll('button,a[href],input')).filter(n=>n.offsetParent!==null&&!n.disabled);
   if(!live.length)return;
   const first=live[0],last=live[live.length-1];
   if(e.shiftKey&&(document.activeElement===sheet||document.activeElement===first)){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
  return;
 }
 if(e.target===seek&&['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
 const k=e.key.toLowerCase();
 if(k==='escape'){
  if(waiting){leave(true);return}
  if(immersive&&!document.fullscreenElement){forced=false;app.classList.add('windowed');fit();showChrome()}
  return;
 }
 if(k==='enter'&&(e.target.tagName==='BUTTON'||e.target.tagName==='A'))return;
 if(k===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&e.target!==$('start')&&e.target!==$('toggle'))return;
 if(k===' '||k==='k'||k==='enter')toggle();
 else if(k==='f')full();
 else if(k==='m')$('mute').click();
 else if(k==='arrowright'||k==='arrowleft')jump(target()+(k==='arrowright'?5:-5));
 else if(k==='g')setGame(!game.enable);
 else if((k==='a'||k==='l')&&game.enable&&playing){if(!e.repeat)relayInput(0,0,k==='a'?0:1)}
 else return;
 e.preventDefault();
});
$('close').onclick=()=>closePanel();
shade.addEventListener('click',e=>{if(e.target===shade)closePanel()});
$('notes').onclick=$('help').onclick=()=>showPanel('manual','观看和玩法');
$('try').onclick=()=>{closePanel();setGame(!game.enable)};
$('boost').onclick=qualitySwitch;
$('quality').onclick=$('play-picture').onclick=()=>N5Display.openQuality();
window.addEventListener('n5profile',newGrade);
$('chapterButton').onclick=()=>showPanel('chapterView','选择场景');
$('pan').onclick=()=>switchMode('panorama');$('duo').onclick=()=>switchMode('duet');
$('preview').onclick=()=>switchMode(mode==='preview'?'duet':'preview');
$('start').onclick=e=>{e.stopPropagation();cmd('play')};
$('toggle').onclick=toggle;
$('mute').onclick=()=>{
 if(mode==='right')return;muted=!film.muted;film.muted=muted;refreshUI();showChrome();
};
$('game').onclick=()=>{setGame(!game.enable);showChrome(1260)};
$('full').onclick=full;$('souvenir').onclick=()=>openTicket(false);
$('stopWait').onclick=e=>{e.stopPropagation();leave(true)};
$('pair').onclick=()=>{if(!window.N5Display?.pair())pairPanel()};
$('joinPoster').onclick=e=>{e.stopPropagation();if(!window.N5Display?.pair())pairPanel()};
$('join').onclick=join;$('newScreen').onclick=extraScreen;
$('routeLive').onclick=()=>{joinMode='live';leftPin()};$('routeClock').onclick=()=>{joinMode='clock';leftPin()};
$('seatL').onclick=()=>{seat='left';renderPairHint()};$('seatR').onclick=()=>{seat='right';renderPairHint();$('code').focus({preventScroll:true})};
$('refresh').onclick=leftPin;
$('code').oninput=()=>{$('code').value=cleanCode($('code').value);renderPairHint()};
$('code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();join()}};
$('earlier').onclick=()=>trim(-40);$('later').onclick=()=>trim(40);
$('repeat').onclick=replay;
$('missing').onclick=()=>{
 const done=mode==='duet'?game.lights[0]:game.count===8?game.lights[0]&game.lights[1]:game.lights[0]|game.lights[1];
 const i=tracks.findIndex((g,j)=>!(done&(1<<j)));
 closePanel(false);jump(Math.max(0,tracks[Math.max(i,0)].b-.936),true);
};
$('retry').onclick=()=>{closePanel(false);applySource(retryMode,retryAt,true)};
$('take').onclick=e=>{if(!$('take').getAttribute('href'))e.preventDefault()};
$('stage').addEventListener('pointerdown',e=>{if(e.target===$('stage')&&immersive)showChrome()});
glass.addEventListener('pointerdown',e=>{
 if(e.target!==glass||waiting||panel||e.button!==0&&e.pointerType==='mouse')return;
 const box=glass.getBoundingClientRect();
 const x=e.clientX-box.left,y=e.clientY-box.top;
 if(game.enable&&playing&&!stuck){
  relayInput(x,y);
  if(immersive){
   const p=game.current(game.t);
   if(!p||Math.hypot(x-p.x,y-p.y)>p.r*1.61+18)showChrome(1650);
  }
 }else if(immersive&&playing&&app.classList.contains('hiddenUi')&&e.pointerType!=='mouse')showChrome();
 else {if(remoteBlocked)remoteBlocked=false;toggle()}
});
app.addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'&&immersive&&(!game.enable||!playing||e.clientY>innerHeight*.82||e.clientY<innerHeight*.16))showChrome();
},{passive:true});
for(const id of ['bar','console']){
 $(id).addEventListener('pointerdown',()=>showChrome(2950));
 $(id).addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))showChrome(3800)});
}
function sliderHint(v){
 const r=seek.getBoundingClientRect(),val=clamp(0,1,v);
 const h=$('hoverTime');h.hidden=false;h.style.left=clamp(36,r.width-36,val*r.width)+'px';h.textContent=mmss(duration*val);
}
seek.addEventListener('pointerdown',()=>{
 if(clock||waiting)return;
 wasPlaying=playing;scrubbing=true;showChrome();
});
seek.addEventListener('pointermove',e=>{
 let r=seek.getBoundingClientRect();sliderHint((e.clientX-r.left)/Math.max(1,r.width));showChrome()
});
seek.addEventListener('pointerleave',()=>{$('hoverTime').hidden=true});
seek.addEventListener('input',()=>{
 const t=+seek.value;sliderHint(t/duration);
 if(!scrubbing){jump(t,playing);return}
 progress(t,true);
});
function scrubEnd(){
 if(!scrubbing)return;
 const t=+seek.value;scrubbing=false;$('hoverTime').hidden=true;
 jump(t,wasPlaying);showChrome();
}
seek.addEventListener('change',scrubEnd);
seek.addEventListener('pointerup',()=>setTimeout(scrubEnd,0));seek.addEventListener('pointercancel',scrubEnd);
seek.addEventListener('blur',()=>{$('hoverTime').hidden=true});
seek.addEventListener('keydown',e=>{
 if(clock||waiting)return;
 if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
  e.preventDefault();jump(e.key==='Home'?0:e.key==='End'?duration-.04:target()+(e.key==='ArrowRight'?5:-5),playing)
 }
});
let layoutFrame;
function resize(){cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(()=>{fit();showChrome()})}
window.addEventListener('resize',resize);
for(const name of ['fullscreenchange','webkitfullscreenchange']){
 document.addEventListener(name,()=>{
  if(!document.fullscreenElement&&!document.webkitFullscreenElement){forced=false;app.classList.add('windowed')}
  resize();
 });
}
window.addEventListener('pagehide',()=>{if(wire)wire.close();stay(false)});
window.addEventListener('pageshow',e=>{if(e.persisted&&wire)pairError('请在两个页面重新配对。')});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){if(playing)stay(true);if(clock)alignClock(true);if(paired()&&!other())report(true);drawMirror()}
});
document.body.classList.toggle('touch',hasTouch);
awards();
if('requestVideoFrameCallback'in film)film.requestVideoFrameCallback(filmframe);
let requested=config.get('mode')||'';
const defaultWide=!requested&&innerWidth>=innerHeight*2.36;
const initial=requested==='preview'?'preview':(requested==='panorama'||defaultWide)?'panorama':'duet';
muted=config.get('mute')==='1';
const at=clamp(0,duration-.04,Number(config.get('t'))||0);
applySource(initial,at,false);setGame(config.get('game')==='1',false);
requestAnimationFrame(tick);setInterval(partnerPulse,67);
// Only the paired lobby frame can supply a seat. No PIN in the URL.
function fromLounge(){
 if(parent===window||config.get('hall')!=='2')return false;
 try{
  if(parent.location.origin!==location.origin)return false;
  const song=document.body.dataset.song==='steady'?'steady':'duet';
  return parent.Never5andLounge?.register(window,song,ch=>{
   seat=ch.seat?'right':'left';joinMode='live';pairSeek=at;
   pin=ch.code;$('code').value=pin;
   $('pair').onclick=()=>ch.menu();
   $('joinPoster').onclick=e=>{e.stopPropagation();ch.menu()};
   join(ch);
  });
 }catch{return false}
}
if(fromLounge()){ /* Start after the two films are both ready. */ }
else if(requested==='pair')pairPanel(config.get('seat')==='right'?'right':'left',fragment.get('room'));
else if(config.get('help')==='1')showPanel('manual','观看和玩法');
})();
