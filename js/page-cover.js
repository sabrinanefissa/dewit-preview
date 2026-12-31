(() => {
  const html = document.documentElement;
  const home=document.currentScript.dataset.section==='Home';
  const key = 'dew-intro-' + document.currentScript.dataset.section + (document.currentScript.dataset.introVersion || '');
  if (location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { if (sessionStorage.getItem(key)) return; } catch {}
  html.classList.add('has-cover');
  const events = ['wheel','touchstart','keydown','pointerdown'];
  let cover, doneTimer, finished=false, skipping=false;
  function finish(){
    if(finished) return;
    finished=true;

    clearTimeout(doneTimer); clearTimeout(safety);

    events.forEach(type=>window.removeEventListener(type,skip));
    html.classList.remove('has-cover');
    window.dispatchEvent(new Event('coverdone'));
  }
  function skip(){
    if(skipping) return;
    skipping=true;
    if(!cover) return finish();
    cover.classList.add('skip','go');
    cover.querySelector('svg').style.transitionDuration='.3s';
    setTimeout(finish,300);
  }
  const safety=setTimeout(finish,8500);
  events.forEach(type=>window.addEventListener(type,skip,{passive:true}));
  document.addEventListener('DOMContentLoaded',async()=>{
    if(finished) return;
    cover=document.getElementById('cover');
    if(!cover) return finish();
    try{sessionStorage.setItem(key,'1')}catch{}
    const word=cover.querySelector('text');
    const fit=()=>{
      word.style.fontSize='';
      const size=parseFloat(getComputedStyle(word).fontSize);
      const width=word.getComputedTextLength();
      if(width>document.documentElement.clientWidth*.80) word.style.fontSize=size*document.documentElement.clientWidth*.80/width+'px';
      if(tint) tint.style.fontSize=word.style.fontSize;
    };
    const tint=home ? null : word.cloneNode(true);
    if(tint){
      tint.setAttribute('fill','#f2d2fc');
      tint.setAttribute('class','cover__word wash');
      cover.querySelector('svg').append(tint);
    }
    fit();
    document.fonts.ready.then(()=>{if(!finished)fit()});
    cover.classList.add('ready');
    const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const loaded=document.readyState==='complete'?Promise.resolve():
      new Promise(resolve=>window.addEventListener('load',resolve,{once:true}));
    const video=document.querySelector('.home-film__video');
    const picture=document.querySelector('.home-film img');
    const media=video ? Promise.race([
      video.readyState>=2?Promise.resolve():new Promise(resolve=>video.addEventListener('loadeddata',resolve,{once:true})),
      delay(2400).then(()=>picture?.decode()).catch(()=>{})
    ]) : Promise.resolve();
    await Promise.all([delay(2000),Promise.race([Promise.all([loaded,media]),delay(4500)])]);
    if(finished || skipping) return;
    cover.classList.add('go');
    doneTimer=setTimeout(finish,2250);
  });
})();
