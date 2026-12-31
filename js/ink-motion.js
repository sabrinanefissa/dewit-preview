(() => {
  const base = new URL('../assets/ink/', document.currentScript.src);
  const plate = document.querySelector('.repair-cover,.friction-cover,.hm-care__cover,.unsaid__photo');
  if (!plate) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const find = selector => plate.querySelector(selector);
  const art = find('img');
  const clamp = x => Math.max(0, Math.min(1,x));
  const ramp = (a,b,x) => {const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  const saved = new Map();
  function style(el,props){
    if(!saved.has(el))saved.set(el,el.getAttribute('style'));
    Object.assign(el.style,props);
  }
  function pose(el,transform,opacity=1){
    style(el,{transform,opacity:String(opacity)});
  }
  const json = name => fetch(new URL(name,base)).then(r=>r.json());
  let lastPaint=-1,canvas,ctx,stage,observer,paint,frame=0,last=-1,serial=0,previousWidth=0;
  const isReel = document.currentScript.hasAttribute('data-reel') && window.frameElement;
  const landscape = plate.matches('.friction-cover');
  const height = landscape ? 940 : 1000;
  function surface(){
    canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1';
    plate.prepend(canvas);
    ctx=canvas.getContext('2d');
  }

  // Project each piece of the bentwood frame onto the floor from two changing light angles.
  async function room(){
    const seats=new Image();
    seats.src=new URL('bentwood.svg',base);
    const [parts]=await Promise.all([json('projection.json'), seats.decode()]);
    const line=find('h2 b'),fragile=find('h2 em');
    return t=>{
      const light=ramp(.04,.88,t), reveal=ramp(.49,.85,t);
      ctx.fillStyle='white';ctx.fillRect(0,0,1600,1000);
      ctx.lineCap=ctx.lineJoin='round';
      ctx.strokeStyle='#242424';
      for(let side=0;side<2;side++){
        const swing=ramp(side*.16,.76+side*.14,t);
        const xSlope=.09+1.095*swing;
        const ySlope=.67-.374*swing;
        ctx.save();
        if(side){ctx.translate(1600,0);ctx.scale(-1,1)}
        for(const [width,points] of parts){
          ctx.lineWidth=width;ctx.beginPath();
          for(const [x,y,z] of points)ctx.lineTo(x+z*xSlope,y+z*ySlope);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.strokeStyle='#fff';ctx.lineWidth=1;
      ctx.beginPath();
      for(let x=-200;x<1850;x+=4.75){ctx.moveTo(x,650);ctx.lineTo(x-220,1002)}
      ctx.stroke();
      ctx.globalCompositeOperation='multiply';
      ctx.drawImage(seats,0,0,1600,1000);
      ctx.globalCompositeOperation='source-over';
      const beam=ctx.createLinearGradient(0,0,1600,350);
      const edge=.2+.65*light;
      beam.addColorStop(0,'#101010');beam.addColorStop(edge-.16,'#444');
      beam.addColorStop(edge,'#fff');beam.addColorStop(edge+.13,'#333');beam.addColorStop(1,'#111');
      ctx.globalAlpha=.68*(1-light);ctx.fillStyle=beam;ctx.fillRect(0,0,1600,1000);ctx.globalAlpha=1;
      pose(line,'none',ramp(.14,.5,t));
      pose(fragile,'none',reveal);

    };
  }

  // A travelling wave displaces each engraved contour by a different amount.
  async function sea(){
    const lines=await json('swell.json'), drops=lines.pop();
    const below=find('em'),word=find('strong');
    return t=>{
      const calm=ramp(.55,.94,t), rise=1-ramp(.02,.68,t);
      const front=2200*t-300;
      const delta=(x,d)=>{
        const k=(x-front-3*d)/268;
        // Let the crest curl up at the margins while keeping the live type clear.
        const edge=ramp(310,540,Math.abs(x-800));
        return (1-calm)*(1-d/90)*(-(42+130*edge)*Math.exp(-k*k)+(12+21*edge)*Math.sin(x*.012-t*12+d*.065))+150*rise;
      };
      ctx.fillStyle='white';ctx.fillRect(0,0,1600,1000);
      ctx.fillStyle='#111';ctx.strokeStyle='#fff';
      for(let i=0;i<lines.length;i++){
        const [w,ys]=lines[i];
        ctx.beginPath();
        for(let j=0;j<ys.length;j++){
          const x=j*8-20;
          ctx.lineTo(x,ys[j]+delta(x,i));
        }
        if(!i){ctx.lineTo(1620,1150);ctx.lineTo(-20,1150);ctx.fill()}
        ctx.lineWidth=w;ctx.stroke();
      }
      ctx.beginPath();
      for(const [x,y,r] of drops){
        const yy=y+delta(x,0);
        ctx.moveTo(x+r,yy);ctx.arc(x,yy,r,0,Math.PI*2);
      }
      ctx.fill();
      const lift=ramp(.43,.85,t);
      pose(below,'translateY('+(1-lift)*53+'%)',lift);
      pose(word,'translateY('+(-22*Math.exp(-(((t-.49)*6)**2)))+'%)');
    };
  }

  // Each profile consists of 72 separate engraved paths. Resolve them from opposite ends.
  async function profiles(){
    const xml=await fetch(art.src).then(r=>r.text());
    const groups=[...new DOMParser().parseFromString(xml,'image/svg+xml').querySelectorAll('g')];
    const faces=groups.map(group=>[...group.querySelectorAll('path')].map(el=>new Path2D(el.getAttribute('d'))));
    if(faces.length!==2)throw Error('Missing profile contours');
    const title=find('h2 span'),accent=find('h2 em'),copy=find('.ch__premise');
    return t=>{
      ctx.fillStyle='#111';
      faces.forEach((paths,side)=>{
        ctx.save();
        if(side){ctx.translate(1600,0);ctx.scale(-1,1)}
        paths.forEach((path,i)=>{
          const f=i/paths.length, sweep=ramp(.04+.33*f+.08*side,.55+.31*f+.06*side,t);
          const shift=(1-sweep)*(130*Math.sin(f*11+t*6+side*2)-74);
          ctx.save();ctx.translate(shift,0);
          ctx.globalAlpha=.2+.8*sweep;
          ctx.beginPath();
          const amount=940*(.13+.87*sweep);
          ctx.rect(-300,side?940-amount:0,1000,amount);
          ctx.clip();ctx.fill(path);ctx.restore();
        });
        ctx.restore();
      });
      const lock=ramp(.15,.69,t);
      pose(title,'translateX('+(-9*(1-lock))+'%)',.3+.7*lock);
      pose(accent,'translateX('+(9*(1-lock))+'%)',.3+.7*lock);
      pose(copy,'none',ramp(.58,.88,t));
    };
  }

  // Begin close enough to see the engraving. Pull back from the space between the fingers.
  function hands(){
    const first=find('h2 span'),second=find('h2 span+span'),release=find('h2 em');
    style(art,{transformOrigin:'48.8% 73%'});
    style(release,{animation:'none'});
    return t=>{
      const focus=ramp(.03,.78,t), free=ramp(.7,.95,t);
      const zoom=1+1.85*(1-focus);
      pose(art,'translateY('+(-16*(1-focus))+'%) scale('+zoom+')');
      pose(first,'translateY('+(-18*(1-focus))+'%)',ramp(.41,.63,t));
      pose(second,'none',ramp(.65,.8,t));
      pose(release,'translateY('+(1-free)*35+'%)',free);

    };
  }
  function draw(){
    frame=0;
    if(!paint)return;
    const box=plate.getBoundingClientRect();
    if(!box.width)return;
    let t;
    if(isReel){
      const bounds=isReel.closest('section').getBoundingClientRect();
      t=clamp(.1-.99*bounds.top/(bounds.height-parent.innerHeight));
    }else{
      const rect=stage.getBoundingClientRect();
      const travel=rect.height-box.height;
      const top=Math.min(94,innerHeight*.13);
      const approach=Math.min(innerHeight*.72,box.height*1.45);
      const shift=Math.min(travel,Math.max(0,top-rect.top));
      style(plate,{translate:'0 '+shift+'px'});
      t=clamp((top+approach-rect.top)/(approach+travel*.85));
    }
    if(t===last && previousWidth===box.width)return;
    previousWidth=box.width;last=t;
    if(canvas){
      const width=Math.min(2300,Math.round(box.width*devicePixelRatio));
      if(width!==canvas.width){
        canvas.width=width;canvas.height=Math.round(width*height/1600);
      }
      ctx.setTransform(width/1600,0,0,canvas.height/height,0,0);
      ctx.clearRect(0,0,1600,height);
      const dissolve=ramp(.88,.975,t);
      canvas.style.opacity=1-dissolve;
      style(art,{opacity:String(dissolve)});
      if(landscape){
        canvas.style.width=art.offsetWidth+'px';
        canvas.style.left=art.offsetLeft+'px';
      }
    }
    if(!canvas || t<.975 || lastPaint<.975)paint(t);
    lastPaint=t;
  }
  function queue(){if(!frame)frame=requestAnimationFrame(draw)}
  const scroller=isReel?parent:window;
  async function reset(){
    const id=++serial;
    observer?.disconnect();
    scroller.removeEventListener('scroll',queue);
    removeEventListener('resize',queue);
    canvas?.remove();canvas=null;paint=null;last=lastPaint=-1;
    if(stage){stage.replaceWith(plate);stage=null}
    saved.forEach((v,el)=>v===null?el.removeAttribute('style'):el.setAttribute('style',v));
    saved.clear();
    if(reduce.matches)return;
    const home=plate.matches('.hm-care__cover');
    if(!isReel){
      stage=document.createElement('div');
      stage.style.paddingBottom='clamp(0px,calc(100vw - 80svh),48svh)';
      plate.before(stage);stage.append(plate);
    }
    try{
      const painter=await (home?hands():landscape?profiles():plate.matches('.repair-cover')?room():sea());
      if(id!==serial)return;
      paint=painter;
      style(plate,{isolation:'isolate',overflow:'hidden'});
      if(!home)surface();
      observer=new IntersectionObserver(([entry])=>{
        if(entry.isIntersecting){scroller.addEventListener('scroll',queue,{passive:true});queue()}
        else scroller.removeEventListener('scroll',queue);
      },{rootMargin:'250px'});
      observer.observe(stage||plate);
      addEventListener('resize',queue);
      draw();
    }catch(error){
      if(id!==serial)return;
      if(stage){stage.replaceWith(plate);stage=null}
      console.warn('Keeping the original illustration',error);
    }
  }
  reduce.addEventListener('change',reset);
  reset();
})();
