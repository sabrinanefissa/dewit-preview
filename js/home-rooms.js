(function(){
'use strict';
const stage=document.querySelector('.dw-stage');
if(!stage)return;
const $=id=>stage.querySelector('[data-part="'+id+'"]'),slides=[...stage.querySelectorAll('article')],dots=[...stage.querySelectorAll('.dot')],reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let current=0,from=0,elapsed=0,last=performance.now(),shown=false,manual=reduce,over=false,keys=false,travel=0,duration=0,phase=0,oldPhase=0,queued=null;
const {sin,cos,PI,exp,pow}=Math,T=2*PI,mix=(a,b,p)=>a+(b-a)*p,limit=x=>Math.min(1,Math.max(0,x)),ease=x=>x*x*(3-2*x);
const order=['Trust','Avoidance','Fear','Vulnerability','Resentment','Responsibility','Repair'];
const art=slides.map(el=>order.indexOf(el.getAttribute('aria-label')));
const colors=slides.map(()=>[154,110,211]);
slides.forEach((el,i)=>el.style.setProperty('--tone','rgb('+colors[i]+')'));
function controls(){
 stage.classList.toggle('over',over);stage.classList.toggle('keys',keys);stage.classList.toggle('paused',manual);
 $('toggle').setAttribute('aria-label',manual?'Play':'Pause');
 $('toggle').innerHTML='<svg viewBox="0 0 20 20"><path stroke-width="2.5" d="'+(manual?'M5 3L16 10 5 17Z':'M6 3V17 M14 3V17')+'"/></svg>';
}

const g=$('art').getContext('2d'),N=240,L=34,coords=()=>new Float32Array((N+1)*L*2),A=coords(),B=coords();

function sample(d,count){
const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);const len=path.getTotalLength();
return Array.from({length:count+1},(_,i)=>{let m=len*i/count,p=path.getPointAtLength(m),a=path.getPointAtLength(Math.max(0,m-1)),b=path.getPointAtLength(Math.min(len,m+1)),r=Math.atan2(b.y-a.y,b.x-a.x);return [p.x,p.y,-sin(r),cos(r)]})}
const receiver=sample('M-177 -149 Q-169 -181 -123 -184 L-97 -184 Q-83 -184 -78 -166 L-55 -91 Q-50 -76 -64 -64 L-89 -43 Q-51 45 44 89 L68 61 Q78 50 94 55 L167 79 Q184 84 182 104 L179 140 Q171 187 127 184 C-16 174 -174 19 -181 -120 Q-181 -136 -177 -149 Z',N);
const message=sample('M-130 -124 H130 Q206 -124 206 -48 V22 Q206 103 126 103 H-33 Q-83 154 -158 157 Q-117 127 -117 102 Q-206 102 -206 22 V-48 Q-206 -124 -130 -124 Z',N);
const seam='L-9 -92 L10 -60 L-5 -26 L8 3 L-10 40 L6 74 L-6 106 L0 133';
const halves=[sample('M0 -133 '+seam+' H-180 V-133 Z',119),sample('M0 -133 '+seam+' H180 V-133 Z',120)];
function separation(t){return 3+45*(1-ease(limit((t-.44)/1.18)))}
function shape(id,t,out){
let n=0;
for(let j=0;j<L;j++){
let f=j/(L-1),h=f-.5;
for(let i=0;i<=N;i++){
let u=i/N,a=u*T,x,y,r;
switch(id){
case 0:{
let [xx,yy,nx,ny]=receiver[i],turn=.095*sin(19*t)*(.55+.45*cos(5*t)),z=xx+nx*h*29,w=yy+ny*h*29;
x=z*cos(turn)-w*sin(turn);y=z*sin(turn)+w*cos(turn);break}
case 1:
r=172+23*sin(4*a+t)+h*(42+23*cos(3*a+t)) +11*sin(6*a-2*f+t);
x=r*sin(a);y=-r*cos(a);break;
case 2:
x=470*(u-.5);r=exp(-pow(x/132,2));
y=r*(131*sin(13*u+1.9*h+3*t)*cos(7*u-1.1*h)+42*sin(32*u-4*t+2*h))+13*sin(15*u+t)*sin(PI*u);break;
case 3:{
let [xx,yy,nx,ny]=message[i];x=xx+nx*h*31;y=yy+ny*h*31+9*sin(t*3);break}
case 4:{
let mark=Math.min(9,Math.floor(i/24)),m=mark%5,v=(i-mark*24)/23;
v=limit(v)*(.04+.96*ease(limit(t*5.8-mark+1)));
let cx=mark<5?-116:116;
x=cx+(m===4?-95+190*v:(m-1.5)*43+16*(.5-v))+h*(m===4?6:25)+4*sin(v*4+m);
y=m===4?65-130*v+h*24:110-220*v+9*sin(mark*2)+6*h;break}
case 5:{
let tilt=.095*sin(t*1.8),z=u*4,side=z<2?-1:1;
if(z<1||z>3){let m=z<1?z:z-3;x=side*142+(m-.5)*164;y=60+sin(PI*m)*(59+48*h)+tilt*side*142}
else{x=(z-2)*142;y=-108+x*tilt+12*h+6*cos(PI*x/142)}break}
case 6:{
let side=i<120?0:1,[xx,yy,nx,ny]=halves[side][i%120+(i===240?120:0)],dir=side*2-1;
x=xx+dir*separation(t)+nx*h*13;y=yy+ny*h*13+dir*(separation(t)-3)*.45;break}
}
out[n++]=x;out[n++]=y;
}}}
function details(id,t,k){
if(k<=0)return;g.save();g.scale(k,k);g.strokeStyle='#D6CCDB';g.fillStyle='#ECE7EF';g.lineWidth=1.4;
function line(...v){g.beginPath();for(let a=0;a<v.length;a+=2)g.lineTo(v[a],v[a+1]);g.stroke()}
if(id===0){g.lineCap='round';for(let j=0;j<3;j++){let v=(t*1.45+j/3)%1;g.globalAlpha=sin(PI*v);g.lineWidth=6-3*v;g.beginPath();g.arc(-31,31,84+146*v,-1.38,-.19);g.stroke()}}
if(id===3){for(let j=-1;j<=1;j++){g.beginPath();g.arc(j*61,-9+9*sin(t*3)-24*pow((1+cos(t*8-j*1.5))/2,3),15,0,T);g.fill()}}
if(id===1){for(let i=0;i<60;i++){g.rotate(T/60);g.lineWidth=i%5?.8:2;line(0,-232,0,i%5?-226:-215)}
g.lineWidth=4;g.lineCap='round';line(-62,0,0,0,43,54);g.lineWidth=1.6;line(0,0,98*sin(3*t),-98*cos(3*t));g.beginPath();g.arc(0,0,6,0,T);g.fill()}
if(id===5){let tilt=.095*sin(t*1.8);for(let s of [-1,1]){let x=s*142,y=tilt*x;line(x-82,60+y,x,-108+y,x+82,60+y)}line(0,-148,0,154);line(-82,154,82,154);g.beginPath();g.arc(0,-108,9,0,T);g.fill()}
if(id===6){g.textAlign='center';g.font='italic 39px Fraunces,Georgia';for(let dir of [-1,1]){
g.save();g.translate(dir*separation(t),dir*(separation(t)-3)*.45);g.fillText(dir<0?'I’m':'sorry.',dir*90,10);g.lineWidth=1;g.restore()}}
g.restore()}
function paint(){
let v=duration?limit(travel/duration):1,p=ease(v),a=colors[from],b=colors[current],rgb=b.map((c,i)=>Math.round(mix(a[i],c,p)));

let k=limit((v-.3)/.7),out=limit(v/.68);
slides.forEach((el,i)=>{let entering=i===current,leaving=i===from&&!entering,visible=entering||leaving;
el.style.visibility=visible?'visible':'hidden';
if(!visible)return;
let d=entering?1-ease(k):-ease(out);
el.style.clipPath=d===0?'none':d>0?'inset(0 0 '+d*100+'%)':'inset('+(-d*100)+'% 0 0)';
el.style.transform='translateY('+d*100+'%)'});
g.clearRect(-260,-260,520,520);
shape(art[current],phase,B);if(p<1)shape(art[from],oldPhase,A);
g.lineWidth=1.55;let n=0;
for(let j=0;j<L;j++){
let f=j/(L-1),q=duration?ease(limit((v-.14*f)/.86)):1;
g.strokeStyle='rgba('+rgb.map((c,i)=>Math.round(mix(c,[236,231,239][i],f*.95)))+',.83)';
g.beginPath();for(let i=0;i<=N;i++){let x=mix(A[n],B[n],q),y=mix(A[n+1],B[n+1],q);n+=2;
let split=id=>id===5&&(i===60||i===181)||id===4&&i%24===0||id===6&&i===120;
if(split(art[current])&&q>.45||split(art[from])&&q<.55)g.moveTo(x,y);g.lineTo(x+36*sin(PI*q)*cos(i/N*T),y+55*sin(PI*q)*sin(i/N*T+f))}g.stroke()}
if(p<1)details(art[from],oldPhase,1-ease(limit(v*2.5)));details(art[current],phase,ease(limit((v-.58)/.42)));
}
function go(i,auto=false){
 i=(i+7)%7;if(duration){queued=i;return}
 from=current;oldPhase=phase;current=i;travel=elapsed=0;phase=reduce?2.5:0;duration=reduce||from===current?0:auto?650:490;
 slides.forEach((el,n)=>{el.inert=current!==n;el.setAttribute('aria-hidden',String(current!==n));dots[n].setAttribute('aria-current',String(current===n))});paint()
}
function resize(){let w=Math.round($('art').getBoundingClientRect().width*Math.min(devicePixelRatio,2));$('art').width=$('art').height=w;g.setTransform(w/520,0,0,w/520,w/2,w/2);paint()}
function tick(now){
let dt=Math.min(100,now-last);last=now;
if(shown&&!document.hidden){
if(duration){travel+=dt;phase+=dt*.00075;if(travel>=duration)duration=0;paint();if(!duration&&queued!==null){let next=queued;queued=null;go(next)}}
else if(!manual){
 elapsed+=dt;
 if(elapsed>=2500)go(current+1,true);
 else if(!reduce){phase+=dt*.00093;paint()}}

}
requestAnimationFrame(tick)}
stage.onpointerenter=e=>{if(e.pointerType==='mouse'){over=true;controls()}};
stage.onpointerleave=e=>{if(e.pointerType==='mouse'){over=false;controls()}};
stage.onfocusin=e=>{keys=e.target.matches(':focus-visible');if(keys&&e.target!==$('toggle'))manual=true;controls()};
stage.onfocusout=e=>{if(!stage.contains(e.relatedTarget)){keys=false;controls()}};
stage.onpointerdown=()=>{keys=false;controls()};
stage.onkeydown=e=>{keys=true;controls();if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(current+(e.key==='ArrowRight'?1:-1));dots[current].focus({preventScroll:true})}};
dots.forEach((d,i)=>d.onclick=()=>go(i));$('prev').onclick=()=>go(current-1);$('next').onclick=()=>go(current+1);
$('toggle').onclick=()=>{manual=!manual;controls()};
new IntersectionObserver(([e])=>shown=e.isIntersecting).observe(stage);

window.addEventListener('resize',resize);resize();go(0);controls();document.fonts.ready.then(resize);requestAnimationFrame(tick)
})();
