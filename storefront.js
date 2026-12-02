/* Storefront enhancements; opening status follows Europe/Amsterdam, not visitor timezone. */
(() => {
  const cfg=window.BRASCO_CONFIG||{};
  const keys=['sun','mon','tue','wed','thu','fri','sat'];
  const labels={mon:'Maandag',tue:'Dinsdag',wed:'Woensdag',thu:'Donderdag',fri:'Vrijdag',sat:'Zaterdag',sun:'Zondag'};
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Amsterdam',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const valid=s=>typeof s==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s);
  const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
  const iso=d=>d.toISOString().slice(0,10);
  const schedule=d=>{
    const special=cfg.specialHours||{}, date=iso(d);
    const raw=Object.prototype.hasOwnProperty.call(special,date)?special[date]:cfg.openingHours?.[keys[d.getUTCDay()]];
    if(!Array.isArray(raw)||!raw.every(v=>Array.isArray(v)&&v.length===2&&valid(v[0])&&valid(v[1])&&v[0]!==v[1]))return null;
    return raw;
  };
  function status(now=new Date()){
    const p=Object.fromEntries(clock.formatToParts(now).map(x=>[x.type,x.value]));
    const today=new Date(Date.UTC(+p.year,+p.month-1,+p.day)), minute=+p.hour*60 + +p.minute;
    const prev=new Date(+today-86400000), todayHours=schedule(today), previousHours=schedule(prev);
    const active=(todayHours||[]).find(([a,b])=>minute>=minutes(a)&&(minutes(b)<minutes(a)||minute<minutes(b)));
    const overnight=(previousHours||[]).find(([a,b])=>minutes(b)<minutes(a)&&minute<minutes(b));
    if(active||overnight)return {state:'open',text:'Nu open',detail:'Tot '+(active||overnight)[1]};
    if(todayHours===null||previousHours===null)return {state:'unknown',text:'Openingstijden',detail:'Nog niet bevestigd'};
    for(let i=0;i<8;i++){
      const d=new Date(+today+i*86400000), hours=schedule(d);
      if(hours===null)break;
      const next=hours.map(x=>x[0]).sort().find(t=>i>0||minutes(t)>minute);
      if(next)return {state:'closed',text:'Nu gesloten',detail:'Opent '+(i===0?'om ':i===1?'morgen om ':labels[keys[d.getUTCDay()]].toLowerCase()+' om ')+next};
    }
    return {state:'closed',text:'Nu gesloten',detail:''};
  }
  function update(){
    const now=new Date(), state=status(now);
    const p=Object.fromEntries(clock.formatToParts(now).map(x=>[x.type,x.value]));
    const minute=+p.hour*60 + +p.minute;
    document.querySelectorAll('[data-day-progress]').forEach(node=>node.style.width=Math.max(0,Math.min(100,(minute-720)/480*100))+'%');
    document.querySelectorAll('[data-shop-state]').forEach(node=>{
      node.dataset.shopState=state.state;
      const text=node.querySelector('[data-status-text]'), detail=node.querySelector('[data-status-detail]');
      if(text.textContent!==state.text)text.textContent=state.text;
      if(detail.textContent!==state.detail)detail.textContent=state.detail;
    });
  }
  const weekly=document.getElementById('weeklyHours');
  if(weekly){
    const dl=document.createElement('dl');
    ['mon','tue','wed','thu','fri','sat','sun'].forEach(day=>{
      const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=labels[day];
      const h=cfg.openingHours?.[day];
      dd.textContent=Array.isArray(h)&&h.every(v=>Array.isArray(v)&&v.length===2&&valid(v[0])&&valid(v[1]))?(h.length?h.map(v=>v.join(' – ')).join(', '):'Gesloten'):'Nog niet bevestigd';
      row.append(dt,dd);dl.append(row);
    });
    weekly.replaceChildren(dl);
  }
  update();setInterval(update,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
  document.querySelectorAll('[data-jump-category]').forEach(link=>link.addEventListener('click',()=>{
    document.querySelector('#categories [data-cat="'+link.dataset.jumpCategory+'"]')?.click();
  }));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const ribbon=document.querySelector('.brand-ribbon'), motion=ribbon?.querySelector('.ribbon-motion');
  if(motion){
    let paused=reduced.matches;
    const setMotion=()=>{ribbon.classList.toggle('is-paused',paused);motion.setAttribute('aria-pressed',String(paused));motion.setAttribute('aria-label',paused?'Beweging hervatten':'Beweging pauzeren');};
    motion.addEventListener('click',()=>{paused=!paused;setMotion();});
    reduced.addEventListener?.('change',e=>{paused=e.matches;setMotion();});
    setMotion();
  }
  if('IntersectionObserver' in window&&!reduced.matches){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add('arrived');observer.unobserve(entry.target);}
    }),{threshold:.12});
    document.querySelectorAll('.discover-card,.section-heading,.flavour-feature,.story-image,.pickup .steps>div').forEach(node=>observer.observe(node));
  }
})();
