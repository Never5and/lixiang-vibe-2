/* Film-coordinate interaction, independent of device pixels, browser chrome and pillarboxing. */
(function(){
'use strict';
const tracks=window.VIBE_TRACKS;
const $=s=>document.getElementById(s);
const sat=v=>Math.min(1,Math.max(0,v));
const tau=Math.PI*2;
const lerp=(a,b,x)=>a+(b-a)*x;
const ease=x=>x*x*(3-2*x);
const bitcount=a=>a.toString(2).replaceAll('0','').length;
const colors=['#ffc744','#fff1ac','#5fe5d0','#fd6756'];
const heart=[[1,0,2],[4,0,2],[0,1,7],[0,2,7],[0,3,7],[1,4,5],[2,5,3],[3,6,1]];
const star=[[4,0,1],[3,1,3],[3,2,3],[0,3,9],[0,4,9],[1,5,7],[2,6,5],[2,7,2],[5,7,2],[1,8,2],[6,8,2]];
function stamp(c,x,y,size,col,heart0=false){
 const n=heart0?7:9,d=size/n;
 c.fillStyle=col;
 const mask=heart0?heart:star;
 for(let b of mask)c.fillRect(x+(b[0]-n*.5)*d,y+(b[1]-n*.5)*d,b[2]*d+.25,d+.25);
}
function chips(c,x,y,s,col,face) {
 c.fillStyle=col;c.fillRect(x-s*.15,y-s*.5,s*.3,s);c.fillRect(x-s*.5,y-s*.15,s,s*.3);
 if(face){c.fillStyle='#fff3d3';c.fillRect(x-s*.18,y-s*.18,s*.36,s*.36)}
}
class StarRelay {
 constructor(change,notify){
  this.box=$('aperture');this.el=$('ink');this.ctx=this.el.getContext('2d');
  this.change=change;this.notify=notify;this.enable=false;this.layout='panorama';this.stack=false;
  this.lights=[0,0];this.effects=[];this.t=0;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.w=0;this.h=0;this.since=0;this.allow=0;this.dirty=false;this.lasthint=-1;
 }
 set(on){
  this.enable=!!on;
  $('game').setAttribute('aria-pressed',String(this.enable));
  if(!this.enable)this.clear();
  this.refresh();
 }
 refresh(){
  const main=this.layout==='duet';
  this.count=bitcount(main?this.lights[0]:this.lights[0]|this.lights[1]);
  this.duets=main?0:bitcount(this.lights[0]&this.lights[1]);
  $('scoreText').textContent=this.count+' / 8';
  this.change(this.count,this.duets);
 }
 setLights(a,b){
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>255||b<0||b>255)return;
  if(this.lights[0]!==a||this.lights[1]!==b){this.lights=[a,b];this.refresh()}
 }
 clear(){
  this.effects=[];this.lasthint=-1;clearTimeout(this.delay);$('hint').hidden=true;
  this.ctx.clearRect(0,0,this.w,this.h);this.dirty=false;
 }
 reset(){this.clear();this.setLights(0,0)}
 fit(mode,stack){
  const changed=this.layout!==mode;
  this.layout=mode;this.stack=stack;
  const b=this.box.getBoundingClientRect();
  this.w=b.width;this.h=b.height;this.hp=this.stack?this.h*.5:this.h;
  const screen=window.N5Display,d=screen?screen.density(undefined,true):Math.min(window.devicePixelRatio||1,2,2900/Math.max(1,b.width),1750/Math.max(1,b.height));
  this.el.width=Math.max(1,Math.round(b.width*d));this.el.height=Math.max(1,Math.round(b.height*d));
  this.ctx.setTransform(this.el.width/Math.max(1,b.width),0,0,this.el.height/Math.max(1,b.height),0,0);
  this.who=mode==='left'||mode==='duet'?0:mode==='right'?1:-1;this.dirty=false;
  if(changed)this.refresh();
 }
 point(x,y,side){
  if(this.who!==-1)return [(2*x-this.who)*this.w,y*this.hp];
  if(this.stack)return [(2*x-side)*this.w,(y+side)*this.hp];
  return [x*this.w,y*this.hp];
 }
 current(t){
  const i=tracks.findIndex(s=>s.b+.055<t&&s.e-.045>t);
  if(i<0)return null;
  const g=tracks[i],side=Number(t>=g.c);
  if(this.layout==='duet'&&side===1)return null;
  const f=Math.min(g.s.length/3-1.001,Math.max(0,(t-g.b)*60));
  const k=Math.floor(f),m=3*k;
  const unit=p=>lerp(g.s[m+p],g.s[m+p+3],f-k)/10000;
  const [x,y]=this.point(unit(0),unit(1),side);
  const r=this.hp*unit(2)*.705;
  return {x,y,r,i,side,g,got:!!(this.lights[side]&1<<i)};
 }
 hint(label,delay=1450){
  if(!this.enable)return;
  const h=$('hint');h.textContent=label;h.hidden=false;clearTimeout(this.delay);
  this.delay=setTimeout(()=>h.hidden=true,delay);
 }
 apply(side,i,p,remote=false){
  if((side!==0&&side!==1)||!Number.isInteger(i)||i<0||i>=8)return;
  const bit=1<<i;
  if(this.lights[side]&bit)return;
  this.lights[side]|=bit;this.refresh();
  const both=this.layout!=='duet'&&!!(this.lights[1-side]&bit);
  if(this.enable){
   if(p)this.burst(p.x,p.y,tracks[i].dye,both);
   if(this.layout==='duet')this.hint('已点亮  ·  '+tracks[i].key,900);
   else if(remote){
    if(both)this.hint('接力成功  ·  '+tracks[i].key,1200);
    else this.hint(side?'副驾接住了':'星星正飞向你',1050);
   }else{
    if(both)this.hint('接力成功  ·  '+tracks[i].key,1200);
    else this.hint(side?'接住啦  ·  '+tracks[i].key:this.stack?'向下送出啦':'送出啦  ·  '+tracks[i].key,800);
   }
  }
  if(!remote)this.notify(['hit',side,i]);
 }
 receive(side,i){
  let x=(this.who?0.105:.895)*this.w,y=.33*this.h;
  this.apply(side,i,{x,y},true);
 }
 touch(x,y,keyboard=-1){
  if(!this.enable||this.w<1)return;
  const p=this.current(this.t);
  const manual=keyboard>=0;
  if(p&&(this.who===-1||this.who===p.side)){
   const d=Math.hypot(x-p.x,y-p.y);
   const allowed=Math.max(38,Math.min(this.hp*.215,1.62*p.r+12));
   if(manual?keyboard===p.side:d<=allowed){
    if(!p.got)this.apply(p.side,p.i,p);
    else this.burst(p.x,p.y,'#ffcd50',false);
    return;
   }
  }
  if(manual){this.hint(this.layout==='duet'?'星星出现时按 A 点亮':keyboard?'等星星飞到副驾再接住':'星星出现时按 A 送出',1200);return}
  const now=performance.now();if(now-this.allow<365)return;
  this.allow=now;
  let side=this.who===-1?(this.stack?Number(y>=this.hp):Number(x>=this.w*.5)):this.who;
  let nx=this.stack||this.who>=0?x/this.w:(2*x/this.w-side),ny=this.stack?y/this.hp-side:y/this.hp;
  nx=sat(nx);ny=sat(ny);
  this.wave(side,nx,ny);this.notify(['hello',side,Math.round(nx*1000),Math.round(ny*1000)]);
 }
 wave(side,x,y,age=0){
  if(!this.enable)return;
  this.effects.push({kind:1,born:performance.now()-age,length:1370,side,x,y});
  if(this.effects.length>20)this.effects.splice(0,1);
 }
 burst(x,y,col,both){
  this.effects.push({kind:0,born:performance.now(),length:both?862:633,x,y,col,both});
  if(this.effects.length>20)this.effects.splice(0,1);
 }
 draw(t,run){
  this.t=t;
  if(!this.enable||this.hp<1)return;
  const ctx=this.ctx,now=performance.now(),p=this.current(t);
  if(this.dirty)ctx.clearRect(0,0,this.w,this.h);
  this.dirty=false;
  if(!run)return;
  if(p&&(p.side===this.who||this.who<0)&&!p.got&&p.r>4){
   const {x,y,r,g,side}=p;
   this.dirty=true;
   const u=this.reduced?.5:.5+.5*Math.sin(now*.008);
   const radius=Math.max(Math.min(this.hp*.224,32),r*(1.26+.107*u));
   ctx.save();ctx.translate(x,y);
   ctx.lineCap='square';ctx.shadowColor='#402025c0';ctx.shadowBlur=4;ctx.lineWidth=Math.max(2,Math.min(4,this.hp*.0058));
   ctx.strokeStyle=side?'#85ffed':'#fff6b5';
   for(let i=0;i<4;i++){
    let a=i*Math.PI*.5+.21+(this.reduced?0:t*1.166);
    ctx.beginPath();ctx.arc(0,0,radius,a,a+.53);ctx.stroke();
   }
   ctx.restore();
   const event=p.i*2+side;
   if(event!==this.lasthint){
    this.lasthint=event;
    if(p.i===0||!this.count||this.who===side&&p.i===1)this.hint(this.layout==='duet'?'点亮飞星':side?'点飞星接住':'点飞星送出',1060);
   }
  }
  const live=[];
  for(let fx of this.effects){
   const a=(now-fx.born)/fx.length;
   if(a<0||a>1)continue;
   this.dirty=true;live.push(fx);
   if(fx.kind===1){
    const s=fx.side;
    const start=(fx.x+s)*.5,dst=((s?.34:.66)+1-s)*.5,arriveY=.18+.526*(1-fx.y);
    const n=this.reduced?1:12;
    for(let j=n-1;j>=0;--j){
     const q=sat(a-j*.014),b=j/n;
     let dx=lerp(start,dst,ease(q)),dy=Math.max(.07,lerp(fx.y,arriveY,ease(q))-.181*Math.sin(q*Math.PI));
     let [x,y]=this.point(dx,dy,dx<.5?0:1);
     if(this.stack){
      
      x=this.w*lerp(fx.x,s?.34:.66,ease(q));
      y=this.hp*lerp(s+fx.y,1-s+arriveY,ease(q));
     }
     if(x<-70||x>this.w+70)continue;
     const len=Math.max(23,Math.min(67,this.hp*.095))*(1-b)*Math.min(1,(1-a)*5);
     if(j){ctx.globalAlpha=.974-b*.71;chips(ctx,x,y,len*.373,colors[j%4],false)}
     else {ctx.globalAlpha=1;stamp(ctx,x,y+2,len*1.13,'#80344b',true);stamp(ctx,x,y,len,s?'#70e7d1':'#ff566f',true);chips(ctx,x-len*.22,y-len*.24,len*.21,'#fff',true)}
    }
   }else {
    const n=this.reduced?5:fx.both?24:16;
    for(let i=0;i<n;i++){
     const angle=tau*i/n+1.42*Math.cos(i*3.24);
     const d=(.125+.031*(i%5))*(fx.both?1.53:1.08)*this.hp*(1-Math.pow(1-a,2.72));
     const x=fx.x+Math.cos(angle)*d,y=fx.y+Math.sin(angle)*d+(a*a-.34*a)*this.hp*.18;
     const size=Math.min(28,Math.max(12,this.hp*.046))*(.71+.318*Math.cos(i*7.21))*(1-.51*a);
     ctx.globalAlpha=1-a**2;
     const col=i%5===0?fx.col:colors[i%4];
     if(i%3===0)stamp(ctx,x,y,size,col,fx.both&&i%2===0);else chips(ctx,x,y,size,col,true);
    }
   }
   ctx.globalAlpha=1;
  }
  this.effects=live;
 }
 async ticket(where,independent){
  const out=document.createElement('canvas'),w=1500,h=928;
  out.width=w;out.height=h;
  const ctx=out.getContext('2d');
  try {await document.fonts.load('48px VibePixel')}catch{}
  ctx.fillStyle='#12182a';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#ffcb60';ctx.fillRect(0,0,w,14);
  const font=(str,x,y,sz,col='#241c32',align='left',pixel=true,bold=false)=>{
   ctx.textAlign=align;ctx.textBaseline='middle';
   ctx.font=(bold?'bold ':'')+sz+'px '+(pixel?'VibePixel,':'')+'"Microsoft YaHei","PingFang SC",sans-serif';ctx.fillStyle=col;ctx.fillText(str,x,y);
  };
  if(window.VIBE_CARD){
   const a=new Image();a.src=window.VIBE_CARD;
   try{await a.decode();ctx.drawImage(a,0,14,w,422)}catch{}
  }
  ctx.fillStyle='#ffeeca';ctx.fillRect(0,435,w,h-435);
  ctx.fillStyle='#df6740';ctx.fillRect(0,435,w,11);
  for(let edge of [0,w]){ctx.beginPath();ctx.arc(edge,681,25,0,tau);ctx.fillStyle='#141a29';ctx.fill()}
  ctx.fillStyle='#19263c';ctx.fillRect(0,h-23,w,23);
  const band='#14374b',o='#bc482d';
  font('星光车票',68,531,72,band);
  font(where,68,620,42,band);
  font('理想 Vibe-2   /   词曲：不系   MV:拉少年下水',w-68,522,41,band,'right');
  const both=independent?'本屏点亮 '+this.count+' 颗星':this.count+' 颗星    '+this.duets+' 次双人接力';
  font(!this.enable&&!this.count?'一镜到底   /   03:07':both,w-68,620,40,o,'right');
  ctx.strokeStyle='#856048';ctx.lineWidth=2;ctx.setLineDash([9,12]);ctx.beginPath();ctx.moveTo(40,682);ctx.lineTo(w-40,682);ctx.stroke();ctx.setLineDash([]);
  for(let i=0;i<8;i++){
   const cx=(i+.5)*173+58,a=this.lights[0]&1<<i,b=this.layout==='duet'?0:this.lights[1]&1<<i;
   const on=a||b||(!this.count&&!this.enable);
   stamp(ctx,cx,760,88,on?band:'#d0b484');
   stamp(ctx,cx,757,68,on?(a&&b?'#ff8e37':b?'#43bfad':'#ffce47'):'#ffe8ba');
   if(on){ctx.fillStyle=band;ctx.fillRect(cx-13,752,6,11);ctx.fillRect(cx+8,752,6,11)}
   font(tracks[i].key,cx,849,39,on?band:'#977f68','center');
  }
  return out.toDataURL('image/png');
 }
}
window.StarRelay=StarRelay;
})();
