'use strict';
const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>[...el.querySelectorAll(s)], on=(s,f)=>$$(s).forEach(e=>e.addEventListener('click',f)), pad=n=>String(n).padStart(2,'0'), motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
const menu=$('#menu'),panel=$('#panel'),content=$('#content'),light=$('#lightbox'),book=$('#book')
const scrollUI=()=>{
 $('header').classList.toggle('scrolled',scrollY>36)
 if(book){let box=book.getBoundingClientRect();$('.floatbook').classList.toggle('show',scrollY>260&&(box.top>innerHeight*.78||box.bottom<60))}
}
window.addEventListener('scroll',scrollUI,{passive:true});window.addEventListener('resize',scrollUI);scrollUI()
on('.hamb',()=>menu.showModal())
on('dialog .x',e=>e.currentTarget.closest('dialog').close())
on('#menu a,#menu button[data-contact]',()=>menu.close())
on('dialog',e=>{if(e.target===e.currentTarget && e.target!==light){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}})
function drag(area,go){
 let start,swiped=false
 area.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('a,.circle,.pick'))return;swiped=false;start=[e.clientX,e.clientY];if(area.hasPointerCapture?.(e.pointerId)||e.pointerType!=='mouse')area.setPointerCapture(e.pointerId)})
 area.addEventListener('pointercancel',()=>{start=null})
 area.addEventListener('pointerup',e=>{if(!start)return;let dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(Math.abs(dx)>38&&Math.abs(dx)>1.3*Math.abs(dy)){swiped=true;go(dx<0?1:-1)}})
 area.addEventListener('click',e=>{if(swiped){swiped=false;e.preventDefault();e.stopImmediatePropagation()}},true)
}
function controls(box,go){
 $('.prev',box).onclick=()=>go(-1);$('.next',box).onclick=()=>go(1)
 box.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();go(e.key==='ArrowLeft'?-1:1)}})
}

const modes=$$('.light-mode')
function setLight(n){
 const state=n?'night':'sunset'
 document.documentElement.dataset.hour=state
 modes.forEach(mode=>{
  mode.setAttribute('aria-pressed',n)
  mode.title='Switch to '+(n?'sunset':'night')
  mode.setAttribute('aria-label',mode.title)
 })
 try{sessionStorage.setItem('ag-ocean-light',state)}catch{}
}
let night=false
try{night=sessionStorage.getItem('ag-ocean-light')==='night'}catch{}
setLight(night)
modes.forEach(mode=>{mode.onclick=()=>setLight(document.documentElement.dataset.hour!=='night')})

/* Header "Call now": green dot only during business hours (Miami time). Change hours here. */
const CALL_HOURS={start:9,end:21,timeZone:'America/New_York'}
function updateCallDot(){
 let hour
 try{hour=Number(new Intl.DateTimeFormat('en-US',{timeZone:CALL_HOURS.timeZone,hour:'numeric',hourCycle:'h23'}).formatToParts(new Date()).find(p=>p.type==='hour').value)%24}catch{hour=new Date().getHours()}
 const open=hour>=CALL_HOURS.start&&hour<CALL_HOURS.end
 $$('.header-call').forEach(a=>a.classList.toggle('is-open',open))
}
updateCallDot()
setInterval(updateCallDot,60000)
const ocean=$('.ocean')
if(ocean){
 const keys=$$('.key'),carsOnStage=$$('.rig'),deck=$('.garage'),tip=$('.swipe-tip')
 const digits=$('.digits'),qualifier=$('#qualifier'),dates=$('#dateslink')
 let current=0,dragging=null,skipClickUntil=0,amount=Number(keys[0].dataset.amount)
 const ease='cubic-bezier(.18,.75,.16,1)',count=keys.length
 function roll(value){
  const from=amount.toLocaleString('en-US'),to=value.toLocaleString('en-US')
  amount=value
  if(!motion){digits.textContent=to;return}
  if(from===to){$('.ratebox').animate([{opacity:.68},{opacity:1}],{duration:290});return}
  const old=from.padStart(to.length,' '),diff=old.length-to.length
  digits.replaceChildren()
  Array.from(to).forEach((ch,k)=>{
   const prev=old[k+diff]
   if(ch===','||ch===prev){digits.append(document.createTextNode(ch));return}
   const reel=document.createElement('span')
   reel.className='reel'
   const chain=document.createElement('span')
   const steps=5+k,delta=+ch>+prev?1:-1
   for(let n=0;n<=steps;n++){
    const part=document.createElement('span')
    part.textContent=n===steps?ch:n===0?prev:(+prev+delta*n+20)%10
    chain.append(part)
   }
   reel.append(chain);digits.append(reel)
   const end='translateY(-'+steps+'em)'
   chain.style.transform=end
   const spin=chain.animate([{transform:'translateY(0)'},{transform:end}],{duration:480+40*k,delay:k*25,easing:ease,fill:'backwards'})
   spin.onfinish=()=>{if(reel.isConnected)reel.textContent=ch}
  })
 }
 function reset(el){el.getAnimations().forEach(a=>a.cancel());el.style.removeProperty('translate');el.style.removeProperty('opacity')}
 function select(index,way=0,pull=0){
  const target=(index+count)%count
  if(current===target)return
  const dir=way || (target>current?-1:1)
  const out=carsOnStage[current],incoming=carsOnStage[target],key=keys[target]
  const startX=pull||parseFloat(getComputedStyle(out).translate)||0
  const alpha=getComputedStyle(out).opacity
  const width=Math.min(innerWidth,out.offsetWidth)
  current=target
  carsOnStage.forEach((el,k)=>{reset(el);el.inert=k!==target;keys[k].setAttribute('aria-pressed',k===target)})
  if(motion){
   out.animate([{translate:startX+'px 0',opacity:alpha},{translate:(startX+dir*width*.48)+'px 0',opacity:0}],{duration:390,easing:'cubic-bezier(.39,.04,.46,1)'})
   const blur=innerWidth>2400?3:5
   incoming.animate([{translate:(-dir*width*.16)+'px 0',opacity:0,filter:'blur('+blur+'px)'},{offset:.58,opacity:.97,filter:'blur(0px)'},{translate:'0px 0',opacity:1,filter:'blur(0px)'}],{duration:600,delay:92,easing:ease,fill:'backwards'})
   qualifier.animate([{opacity:.25},{opacity:1}],{duration:360})
  }
  const tier=key.dataset.tier==='true'
  roll(Number(key.dataset.amount))
  qualifier.textContent=tier?'7+ days · $349 for 1 day':'1-day rental'
  dates.href=key.dataset.href+'#book'
  dates.setAttribute('aria-label','Check dates for '+key.dataset.name)
  $('#change-status').textContent=key.dataset.name+' · $'+amount.toLocaleString('en-US')+' per day · '+qualifier.textContent
 }
 keys.forEach((b,k)=>{
  b.onclick=()=>select(k)
  b.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
   e.preventDefault()
   const d=e.key==='ArrowLeft'?-1:1
   select(e.key==='Home'?0:e.key==='End'?count-1:current+d,-d)
   keys[current].focus({preventScroll:true})
  })
 })
 tip.onclick=()=>select(current+1,-1)
 deck.addEventListener('dragstart',e=>e.preventDefault())
 deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||dragging)return
  const car=carsOnStage[current]
  const holder=e.target.closest('.rig')||deck
  dragging={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,car,active:false,dx:0,holder}
  holder.setPointerCapture(e.pointerId)
  skipClickUntil=0
 })
 deck.addEventListener('pointermove',e=>{
  const d=dragging
  if(!d||e.pointerId!==d.id)return
  const dx=e.clientX-d.x
  if(!d.active){
   if(Math.abs(dx)<5||Math.abs(dx)<Math.abs(e.clientY-d.y))return
   d.active=true
   reset(d.car)
   ocean.classList.add('steering')
  }
  const limit=Math.min(innerWidth,d.car.offsetWidth)*.45
  d.dx=dx/(1+Math.abs(dx)/(limit*2))
  d.car.style.translate=d.dx+'px 0'
  d.car.style.opacity=Math.max(.47,1-Math.abs(d.dx)/limit*.55)
 })
 function finish(e){
  const d=dragging
  if(!d||e.pointerId!==d.id)return
  dragging=null
  ocean.classList.remove('steering')
  if(!d.active)return
  skipClickUntil=performance.now()+360
  const dx=e.clientX-d.x
  const threshold=Math.min(78,innerWidth*.095)
  if(e.type==='pointerup'&&(Math.abs(dx)>threshold||Math.abs(dx)>21&&Math.abs(dx)/Math.max(1,e.timeStamp-d.t)>.36)){
    select(current+(dx<0?1:-1),Math.sign(dx),d.dx)
  }else{
   const first={translate:d.dx+'px 0',opacity:d.car.style.opacity}
   reset(d.car)
   if(motion)d.car.animate([first,{translate:'0px 0',opacity:1}],{duration:360,easing:ease})
  }
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])deck.addEventListener(type,finish)
 deck.addEventListener('click',e=>{if(e.detail&&performance.now()<skipClickUntil){e.preventDefault();e.stopPropagation()}},true)
 if(motion&&matchMedia('(pointer:fine)').matches)ocean.addEventListener('pointermove',e=>{if(!dragging)ocean.style.setProperty('--drift',((e.clientX/innerWidth-.5)*12)+'px')})
 const info=$('.promise')
 if(info){
  const view=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){info.classList.add('seen');view.disconnect()}},{threshold:.15})
  view.observe(info)
 }
}
let saved=new Set()
try{saved=new Set(JSON.parse(localStorage.getItem('ag-ocean-saved')||'[]'))}catch{}
function daily(rate,tiers,count){return tiers?(count>=7?249:count>=4?274:count>=2?299:349):Math.round(rate*(count>=7?.80:count>=5?.85:count>=3?.90:1))}
function showCompare(){
 if(!$('.comparestart'))return
 $('.comparestart').hidden=saved.size<2||!['All cars','Saved'].includes(active)
 $('[data-filter="Saved"]').lastChild.textContent='Saved'+(saved.size?' ('+saved.size+')':'')
}
on('#compare',()=>{
 const chosen=cards.filter(c=>saved.has(c.dataset.id)),dialog=$('#match'),duration=$('#duration')
 $('.compareitems').innerHTML=chosen.map(c=>'<article><img src="'+$('.cover img',c).src+'" alt=""><small>'+$('.vmain small',c).textContent+'</small><h3>'+$('h3',c).textContent+'</h3><div class="sum"></div><div>Power <b>'+c.dataset.hp+'</b></div><div>0–100 km/h <b>'+c.dataset.acc+'</b></div><div>Top speed <b>'+c.dataset.mph+'</b></div><div>Daily miles <b>'+c.dataset.miles+'</b></div><a class="btn ink" href="'+$('.cover',c).href+'#book">Check dates ↗</a></article>').join('')
 function recalc(){let n=+duration.value;$('#len').textContent=n+' day'+(n===1?'':'s')
 $$('.compareitems article').forEach((a,k)=>{const c=chosen[k],total=n*daily(+c.dataset.rate,c.dataset.tiers,n)
 $('.sum',a).textContent=total.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:total%1===0?0:2,maximumFractionDigits:2})
 $('a',a).href=$('.cover',c).href.split('?')[0]+'?days='+n+'#book'
 })}
 duration.oninput=recalc;recalc();dialog.showModal();$('.comparewrap').scrollLeft=0
})
const cards=$$('.vehicle');let active='All cars'
function filter(){showCompare();$('.vehicles')?.classList.toggle('filtered',active!=='All cars')
 let count=0;cards.forEach(card=>{let yes=saved.has(card.dataset.id)
 let show=active==='All cars'||active===card.dataset.type||active==='Saved'&&yes
 card.hidden=!show;$('.save',card).setAttribute('aria-pressed',yes)
 if(show){count++;if(motion&&$('.filter')){card.getAnimations().forEach(a=>a.cancel());card.animate([{opacity:.1,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:320,delay:Math.min(count,4)*35,fill:'backwards'})}}
 })
 if($('.filter')){$('.empty').hidden=!!count;$$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===active));$('#fleet sup').textContent=pad(count);updateMinimum()}
}
on('.save',e=>{let b=e.currentTarget,id=b.closest('article').dataset.id;saved.has(id)?saved.delete(id):saved.add(id);try{localStorage.setItem('ag-ocean-saved',JSON.stringify([...saved]))}catch{};b.setAttribute('aria-pressed',saved.has(id));showCompare();if(active==='Saved')filter()})
on('[data-filter]',e=>{active=e.currentTarget.dataset.filter;filter()});filter()
$$('.track').forEach(track=>{
 let drag=null
 const limit=()=>Math.max(0,track.scrollWidth-track.clientWidth)
 function measure(){
  track.classList.toggle('movable',limit()>1)
  track.tabIndex=limit()>1?0:-1
 }
 new ResizeObserver(measure).observe(track)
 measure()
 const step=()=>track.children[1]?.offsetLeft-track.children[0].offsetLeft||track.clientWidth
 const jump=x=>track.scrollTo({left:Math.min(limit(),Math.max(0,x)),behavior:motion?'smooth':'instant'})
 track.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  e.preventDefault()
  jump(e.key==='Home'?0:e.key==='End'?limit():track.scrollLeft+(e.key==='ArrowLeft'?-step():step()))
 })
 track.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||!e.isPrimary||e.button!==0||limit()<=1)return
  track.classList.add('dragging')
  track.scrollTo({left:track.scrollLeft,behavior:'instant'})
  drag={id:e.pointerId,start:e.clientX,offset:track.scrollLeft}
  track.setPointerCapture(e.pointerId)
 })
 track.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return
  track.scrollLeft=drag.offset+drag.start-e.clientX
 })
 function settle(e){
  if(drag?.id!==e.pointerId)return
  const dx=drag.start-e.clientX,base=drag.offset
  drag=null
  let target=track.scrollLeft
  if(e.type==='pointerup'&&Math.abs(dx)>25){
   const width=step(),delta=Math.max(1,Math.round(Math.abs(dx)/width))*Math.sign(dx)
   target=base+delta*width
  }
  track.classList.remove('dragging')
  jump(target)
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])track.addEventListener(type,settle)
})
let requestText='',validDates=false,chooseDates
if(book){
 const photos=$$('.thumbs button'),zoom=$('#zoom');let photo=0
 function display(n){
 photo=(n+photos.length)%photos.length
 photos.forEach((el,k)=>el.setAttribute('aria-pressed',k===photo))
 let url=photos[photo].dataset.photo
 const img=new Image();img.alt=book.dataset.car+' · '+(photo+1);img.src=url;img.draggable=false;zoom.replaceChildren(img)
 $('img',light).src=url;$('img',light).alt=img.alt
 $('span',light).textContent=$('#counter').textContent=pad(photo+1)+' / '+pad(photos.length)
 }
 photos.forEach((el,k)=>el.onclick=()=>display(k))
 controls($('.gallery'),d=>display(photo+d));controls(light,d=>display(photo+d))
 drag(zoom,d=>display(photo+d));drag(light,d=>display(photo+d));zoom.onclick=()=>{display(photo);light.showModal()}
 const rate=+book.dataset.rate,tiers=book.dataset.tiers,minimum=book.dataset.min,place=$('#place'),days=$('#days'),summary=$('#summary')
 const todayParts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date())
 const part=name=>+todayParts.find(p=>p.type===name).value
 const day=86400000,date=(y,m,d)=>Date.UTC(y,m,d)/day,asDate=t=>new Date(t*day)
 const today=date(part('year'),part('month')-1,part('day')),first=t=>date(asDate(t).getUTCFullYear(),asDate(t).getUTCMonth(),1)
 const initial=first(today),fmt=(n,options={day:'numeric',month:'short',year:'numeric'})=>asDate(n).toLocaleDateString('en-US',{...options,timeZone:'UTC'})
 const dollars=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%1===0?0:2,maximumFractionDigits:2})
 let month=initial,start=null,end=null,quick=0,error='';let length=Number(new URLSearchParams(location.search).get('days'));if(length>=1&&length<=14&&Number.isInteger(length))quick=length
 function render(focus){
 let m=asDate(month),year=m.getUTCFullYear(),mo=m.getUTCMonth()
 $('.calhead strong').textContent=fmt(month,{month:'long',year:'numeric'})
 $('.prior').disabled=month===initial
 let html='<i></i>'.repeat(m.getUTCDay())
 for(let n=month;n<date(year,mo+1,1);n++){
 let edge=n===start||n===end,inside=start&&end&&n>start&&n<end
 html+='<button aria-pressed="'+!!(edge||inside)+'" aria-label="'+fmt(n,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'" data-day="'+n+'" class="'+(edge?'edge':inside?'between':'')+'" '+(n<today?'disabled':'')+'>'+(n-month+1)+'</button>'
 }
 days.innerHTML=html;if(focus)$('[data-day="'+focus+'"]')?.focus({preventScroll:true})
 const count=end-start
 place.dataset.rentalDays=end?count:0
 $$('.deals button').forEach((b,i,all)=>{let next=all[i+1];b.classList.toggle('active',quick===+b.dataset.n||!!end&&count>=+b.dataset.n&&(!next||count<+next.dataset.n))})
 $('.hint').textContent=error||(!start?quick?'Choose pickup for '+quick+(quick===1?' day':' days'):'Select pickup and return dates':!end?fmt(start)+' · Select return date':fmt(start)+' – '+fmt(end))
 $('.hint').classList.toggle('warn',!!error)
 validDates=!!end;requestText="Hi, I found you on the website ("+book.dataset.car+"). I'd like to check dates for the "+book.dataset.car+"."
 syncCarLink()
 if(!end){summary.innerHTML=error?'<p>'+error+'</p>':'';return}
 let per=daily(rate,tiers,count)
 const rental=Math.round(per*count*100)/100,delivery=deliveryFee(place.value,count)
 let total=dollars(Math.round((rental+delivery)*100)/100),charge=delivery===null?'By arrangement':dollars(delivery)
 summary.innerHTML='<div><span>'+count+' × '+dollars(per)+'</span><b>'+dollars(rental)+'</b></div><div><span>Delivery</span><b>'+charge+'</b></div><div><span>'+(delivery===null?'Rental only':'Est. subtotal')+'</span><b>'+total+'</b></div>'
 requestText+='\n'+fmt(start)+' – '+fmt(end)+' ('+count+' day'+(count===1?'':'s')+')\n'+place.selectedOptions[0].text+' · '+charge+'\n'+(delivery===null?'Rental only':'Estimated subtotal')+' '+total+' before insurance.\nRefundable deposit $1,000 separate.'
 syncCarLink()
 }
 function setRange(a,b){start=a;end=b;error=''
 if(minimum&&end&&end-start===1&&[0,6].includes(asDate(start).getUTCDay())){end=null;error='Weekend minimum · Choose '+fmt(start+2)+' or later.'}
 quick=0}
 days.onclick=e=>{let n=+e.target.dataset.day;if(!n)return
 if(quick)setRange(n,n+quick)
 else if(!start||end||n<start)setRange(n,null)
 else if(n===start)setRange(null,null)
 else setRange(start,n)
 render(n)}
 on('.calhead button',e=>{let m=asDate(month);month=date(m.getUTCFullYear(),m.getUTCMonth()+(e.currentTarget.classList.contains('later')?1:-1),1);render()})
 on('.deals button',e=>{const n=+e.currentTarget.dataset.n;error='';if(!start)quick=quick===n?0:n;else setRange(start,start+n);render()})
 place.onchange=()=>render()
 chooseDates=()=>{if(!validDates){$('.hint').textContent=error||(start?'Choose a return date':'Choose a pickup date');$('.hint').classList.add('warn');$('.calhead').scrollIntoView({block:'center'});return}
 availability()
 }
 $('#reserve').onclick=chooseDates
 on('.js-book-cta',()=>{book.scrollIntoView();if(validDates)chooseDates()})
 render()
}
function waLink(message){return 'https://wa.me/19543108470?text='+encodeURIComponent(message)}
function syncCarLink(){const u=waLink(requestText);const w=$('#book .wa');if(w)w.href=u;const hw=$('.hero-wa');if(hw)hw.href=u}
const callNumber='tel:+19543108470',emailTo='mailto:Info@agmotorsmiami.com'
const hello="Hi, I found you on the website homepage. I'd like to enquire about a rental with AG Motors Miami."
const iconPath={
 chat:'M21 11.6a9 9 0 0 1-13.2 8L3 21l1.3-4.7A9 9 0 1 1 21 11.6ZM8 10h8m-8 4h5',
 phone:'M8 3H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-4l-5-2-2 2a16 16 0 0 1-6-6l2-2Z',
 email:'M3 5h18v14H3zM3 6l9 7 9-7',
 arrow:'M5 19 19 5M6 5h13v13',tick:'M4 12l5 5L20 6'
}
function glyph(k){return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><path d="'+iconPath[k]+'"/></svg>'}
function showDesk(title,html){
 menu.close()
 panel.classList.toggle('contact-desk',title==='Get in touch')
 content.innerHTML='<img class="desk-brand" width="401" height="218" src="'+$('.topbar .logo img').getAttribute('src').replace('.svg','-ink.svg')+'" alt="AG Motors Miami"><h2 id="panel-title">'+title+'</h2>'+html
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
function contact(){
 const line=(kind,label,value,url)=>'<a class="desk-link" href="'+url+'" '+(kind==='chat'?'target="_blank" rel="noopener noreferrer"':'')+'><i>'+glyph(kind)+'</i><div><small>'+label+'</small><strong>'+value+'</strong></div>'+glyph('arrow')+'</a>'
 showDesk('Get in touch',
 line('chat','WhatsApp','Message us',waLink(requestText||hello))+
 line('phone','Call us','(954) 310-8470',callNumber)+
 line('email','Email','Info@agmotorsmiami.com',emailTo)+
 (book?'<button class="btn accent" data-dates>Check availability '+glyph('arrow')+'</button>':'<a class="btn accent" href="'+$('.topbar nav a').getAttribute('href')+'">Explore the fleet '+glyph('arrow')+'</a>'))
 const dates=$('[data-dates]',content)
 if(dates)dates.onclick=()=>{panel.close();if(validDates)chooseDates();else book.scrollIntoView({block:'start'})}
 else $('.btn',content).onclick=()=>panel.close()
}
on('[data-contact]',contact)
function availability(){
 showDesk('Check availability',
 '<p id="quote"></p><form id="availability"><label class="field">Full name<input name="name" autocomplete="name" required maxlength="90"></label>'+
 '<label class="field">Phone, WhatsApp or Email<input name="contact" type="text" autocomplete="tel email" required maxlength="160" placeholder="e.g. (305) 555-0100 or you@email.com"></label>'+
 '<input type="checkbox" name="botcheck" tabindex="-1" hidden aria-hidden="true">'+
 '<div class="send-status" role="status" hidden></div><button type="submit" class="btn accent">Send request '+glyph('arrow')+'</button>'+
 '<a class="desk-chat" rel="noopener noreferrer" target="_blank" href="'+waLink(requestText)+'">'+glyph('chat')+' Ask on WhatsApp</a>'+
 '<small class="desk-note">AG Motors Miami will confirm availability and final pricing. <a href="../privacy-policy.html" target="_blank" rel="noopener">Privacy policy</a></small></form>')
 $('#quote').textContent=requestText
 wireForm($('#availability'),false)
}
// No customer contact fields go to the data layer.
function leadEvent(driver,event,extra={}){
 if(!window.AG_PROD)return
 try{
  const details=driver?{form_type:'chauffeur',form_location:'chauffeur_page',vehicle:document.querySelector('#chauffeur-form [name=vehicle]')?.value||'not sure yet'}:
   {form_type:'car_rental',form_location:'car_page',car_name:book?.dataset.car,daily_rate:Number(book?.dataset.rate)}
  window.dataLayer.push({event,...details,lead_source:window.AGAttribution?.get()?.channel,...extra})
  if(event==='ag_booking_success'&&typeof window.fbq==='function')window.fbq('track','Lead')
 }catch{}
}
document.addEventListener('click',e=>{
 const tel=e.target.closest('a[href^="tel:"]')
 if(tel){
  const loc=book?'car_page':(location.pathname==='/'||location.pathname==='/index.html'?'home_page':location.pathname)
  leadEvent(false,'booking_phone_click',{form_location:loc,click_text:tel.textContent.trim()})
 }
 const wa=e.target.closest('a[href^="https://wa.me/"]')
 if(wa&&window.AG_PROD){
  try{window.dataLayer.push({car_name:book?.dataset.car||''})}catch{}
 }
},true)

function wireForm(form,driver){
 const log=(event,extra)=>leadEvent(driver,event,extra)
 if(!driver)log("booking_form_open")
 form.addEventListener("input",()=>log(driver?"chauffeur_form_start":"booking_form_start"),{once:true})
 const field=k=>form.elements.namedItem(k),value=k=>field(k).value.trim()
 const status=$('.send-status',form),button=$('[type=submit]',form)
 const invalid=(key,text)=>{field(key).setCustomValidity(text);field(key).reportValidity()}
 form.addEventListener('input',e=>{
  e.target.setCustomValidity?.('')
  if(driver)for(const k of ['date_from','date_to'])field(k).setCustomValidity('')
  status.hidden=true
 })
 if(driver)for(const k of ['date_from','date_to'])field(k).addEventListener('input',e=>{
  if(e.inputType?.startsWith('delete'))return
  const digits=e.target.value.replace(/\D/g,'').slice(0,8)
  e.target.value=[digits.slice(0,2),digits.slice(2,4),digits.slice(4)].filter(Boolean).join('/')
 })
 function parseDate(v){
  if(!/^\d{2}\/\d{2}\/\d{4}$/.test(v))return ''
  const [m,d,y]=v.split('/'),dt=new Date(Date.UTC(+y,m-1,+d)),s=y+'-'+m+'-'+d
  return dt.toISOString().slice(0,10)===s?s:''
 }
 if(!driver){
  const chatLink=$('.desk-chat',form)
  const syncChat=()=>{
   if(!chatLink)return
   const n=value('name'),c=value('contact')
   const extra=[n&&'Name: '+n,c&&'Contact: '+c].filter(Boolean).join('\n')
   chatLink.href=waLink(extra?requestText+'\n\n'+extra:requestText)
  }
  form.addEventListener('input',syncChat)
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(button.disabled||field('botcheck').checked)return
  const name=value('name')
  if(!name)return invalid('name','Enter your name.')
  let phone='',email=''
  if(driver){
   phone=value('phone');email=value('email')
   if(!/^\+?[\d\s().-]+$/.test(phone)||!(/^\d{7,15}$/.test(phone.replace(/\D/g,''))))return invalid('phone','Enter a valid phone number with area code.')
  }else{
   const contact=value('contact')
   const isEmail=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact)
   const isPhone=/^\+?[\d\s().-]+$/.test(contact)&&/^\d{7,15}$/.test(contact.replace(/\D/g,''))
   if(!isEmail&&!isPhone)return invalid('contact','Enter a valid phone number or email address.')
   if(isEmail){email=contact;phone='—'}else{phone=contact}
  }
  let message=requestText
  if(driver){
   const from=value('date_from'),to=value('date_to')
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date())
   if(from&&parseDate(from)<today)return invalid('date_from','Enter a valid date from today onwards (MM/DD/YYYY).')
   if(to&&parseDate(to)<(parseDate(from)||today))return invalid('date_to','Check the end date (MM/DD/YYYY).')
   message=['Private driver request',value('vehicle')||'Vehicle to be confirmed',from&&'From: '+from,to&&'To: '+to,value('details')].filter(Boolean).join('\n')
  }
  const subject=driver?'Private Driver Request':'Rental request - '+book.dataset.car
  message+='\n\nName: '+name+'\nPhone: '+phone+(email?'\nEmail: '+email:'')
  const payload=new FormData()
  const fields={access_key:driver?'8aeb3671-54be-4636-bfac-c7ed5ee15fe0':'8aeb3671-54be-4636-bfac-c7ed5ee15fe0',subject,from_name:'AG Motors Miami Website',name,message,botcheck:''}
  if(email)fields.email=email
  try{fields.message+='\n'+window.AGAttribution.emailLines().join('\n')}catch{}
  log(driver?'chauffeur_submit_attempt':'booking_submit_attempt')
  for(const [key,val] of Object.entries(fields))payload.append(key,val)
  const original=button.innerHTML
  button.disabled=true;button.textContent='Sending…';status.hidden=true
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),15000)
  try{
   const res=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{Accept:'application/json'},body:payload,signal:abort.signal})
   if(!res.ok||(await res.json()).success!==true)throw Error('Request not confirmed')
   log(driver?'ag_chauffeur_success':'ag_booking_success')
   if(driver)form.reset()
   if(!driver&&!form.isConnected)return
   showDesk('Request sent','<p>Thank you. AG Motors Miami will contact you to confirm availability and pricing. Your reservation is pending confirmation.</p><button class="btn accent" data-done>Done '+glyph('tick')+'</button>')
   $('[data-done]',content).onclick=()=>panel.close()
   $('[data-done]',content).focus()
  }catch{
   log(driver?'chauffeur_form_error':'booking_form_error',{error_type:'submit'})
   log(driver?'ag_chauffeur_error':'ag_booking_error',{reason:'unconfirmed'})
   status.innerHTML='We couldn’t confirm delivery. Send your details via <a target="_blank" rel="noopener noreferrer">WhatsApp</a> or <a>email</a>.'
   const [wa,mail]=$$('a',status)
   wa.href=waLink(message);mail.href=emailTo+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(message)
   status.hidden=false
   status.scrollIntoView({block:'nearest'})
  }finally{
   clearTimeout(timer);button.innerHTML=original;button.disabled=false
  }
 }
}
const driverForm=$('#chauffeur-form')
if(driverForm)wireForm(driverForm,true)

const navigation=$('.topbar nav')
const links=$$('a',navigation)
let hovered=null
function glint(link){
 if(!link){navigation.classList.remove('lit');return}
 if(!navigation.classList.contains('lit')){
  navigation.classList.add('entering')
  requestAnimationFrame(()=>requestAnimationFrame(()=>navigation.classList.remove('entering')))
 }
 const center=link.offsetLeft+link.offsetWidth/2
 navigation.style.setProperty('--glass-x',center+'px')
 navigation.style.setProperty('--glass-w',(link.offsetWidth+Math.min(32,parseFloat(getComputedStyle(navigation).columnGap)-3))/100)
 navigation.classList.add('lit')
}
function keyTarget(){return navigation.querySelector('a:focus-visible')}
for(const link of links){
 link.addEventListener('pointerenter',()=>{hovered=link;glint(link)})
 link.addEventListener('focus',()=>glint(link))
}
navigation.addEventListener('pointerleave',()=>{hovered=null;glint(keyTarget())})
navigation.addEventListener('focusout',e=>{if(!navigation.contains(e.relatedTarget))glint(hovered)})
new ResizeObserver(()=>glint(hovered||keyTarget())).observe(navigation)

function money(v){return v.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2})}
function updateMinimum(){
 const box=$('#lowest')
 if(!box)return
 const n=Number($('#durationAll').value)
 const available=cards.filter(c=>!c.hidden)
 const prices=available.map(c=>Math.round(n*daily(+c.dataset.rate,c.dataset.tiers,n)*100)/100)
 const lowest=available[prices.indexOf(Math.min(...prices))]
 box.innerHTML=prices.length?'<span>From</span> <b>'+money(Math.min(...prices))+'</b> <span>for '+n+(n===1?' day':' days')+'</span>':'No cars selected'
 if(lowest){
  const model=document.createElement('small')
  model.textContent=$('.vmain small',lowest).textContent+' '+$('h3',lowest).textContent
  box.append(model)
 }
}
const durationAll=$('#durationAll')
if(durationAll){
 function updateLength(animate=true){
 const n=+durationAll.value,other=$('.other'),span=$('span',other)
 let preset=false
 $$('[data-days]').forEach(b=>{const yes=n===+b.dataset.days;b.setAttribute('aria-pressed',yes);if(yes)preset=true})
 other.classList.toggle('custom',!preset)
 span.textContent=preset?'Other':n+' days'
 $('#duration').value=n
 const change=el=>{if(motion&&animate)el.animate([{opacity:.36,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:330,easing:'cubic-bezier(.19,.7,.12,1)'})}
 cards.forEach(c=>{
 const per=daily(+c.dataset.rate,c.dataset.tiers,n),total=Math.round(n*per*100)/100
 const estimate=$('.rental-total',c)
 const detail=$('.car-card__price-main',c)
 estimate.innerHTML='<strong>'+money(total)+'</strong><span> for '+n+' day'+(n===1?'':'s')+'</span>'
 detail.textContent=n+' × '+money(per)+'/day'
 if(!c.hidden)change(estimate)
 const route=$('.cover',c).getAttribute('href').split('?')[0]
 $$('.cover,.vmain a,.booklink',c).forEach(a=>a.href=route+'?days='+n+(a.classList.contains('booklink')?'#book':''))
 })
 updateMinimum();change($('#lowest'))
 }
 durationAll.addEventListener('change',()=>updateLength())
 on('[data-days]',e=>{durationAll.value=e.currentTarget.dataset.days;durationAll.dispatchEvent(new Event('change',{bubbles:true}))})
 updateLength(false)
}

// Keep the original options and form fields as the source of truth.
function deliveryFee(id,n){
 if(id==='mia'||id==='city') return n>=3?0:100
 if(id==='fll')return 100
 return id==='ask'?null:Number(id)
}
function oceanPicker(field){
 const kind=field===durationAll?'length':field.id==='place'?'pickup':'vehicle'
 const title={length:'How many days?',pickup:'Pickup & delivery',vehicle:'Choose a vehicle'}[kind]
 const icon=path=>'<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="'+path+'"/></svg>'
 const pin='M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
 const plane='M10 9 2 14v2l8-2v4l-3 2v1l5-1 5 1v-1l-3-2v-4l8 2v-2l-8-5V5a2 3 0 0 0-4 0Z'
 const car='M4 10l2-5h12l2 5M3 10h18v8H3ZM5 18v2h2v-2m10 0v2h2v-2M6 14h2m8 0h2'
 const symbols={0:'M15 13a5.5 5.5 0 1 0-4-4L2 18v4h4v-3h3v-3h3Zm2-7h.1',mia:plane,fll:plane,city:'M2 21h20M4 21V8h6v13M10 21V3h9v18M14 7h1m-1 4h1m-1 4h1M7 12v1m0 3v1',100:'M2 13A10 10 0 0 1 21 7L2 13ZM11 10l3 9M3 21q3-3 6-1t6 0 6 0'}
 const photos=['','corvette','cadillac','s580','gls600','g63','lambourus','lamboperformante','huracan','rolls','porsche-911-turbo-s','cayenne','ferrari']
 const control=document.createElement('button'),box=document.createElement('dialog')
 const arrow=icon('m6 9 6 6 6-6')
 control.type='button'
 control.className=kind==='length'?'other':'pick-field'
 box.className='ocean-options pick-'+kind
 box.id=kind+'-options'
 box.setAttribute('aria-label',title)
 box.innerHTML='<div class="pick-head"><strong>'+title+'</strong><button type="button" aria-label="Close">'+icon('M6 6l12 12M18 6 6 18')+'</button></div><div class="pick-list" role="listbox" aria-label="'+title+'"></div>'
 const list=$('.pick-list',box)
 document.body.append(box)
 control.setAttribute('aria-haspopup','dialog')
 control.setAttribute('aria-controls',box.id)
 control.setAttribute('aria-expanded','false')
 const parent=field.parentElement
 if(kind==='length'){
  control.append($('span',parent),$('svg',parent))
  parent.replaceWith(control,field)
 }else{
  if(kind==='pickup')parent.firstChild.textContent='Pickup & delivery'
  field.before(control)
 }
 field.hidden=true
 const symbol=opt=>kind==='vehicle'?car:symbols[opt.value]||pin
 const sync=()=>{
  const opt=field.selectedOptions[0]
  if(!opt)return
  control.setAttribute('aria-label',title+' · '+opt.text)
  if(kind==='length')return
  control.innerHTML=icon(symbol(opt))+'<span></span>'+arrow
  $('span',control).textContent=opt.text
 }
 field.addEventListener('change',sync)
 field.form?.addEventListener('reset',()=>requestAnimationFrame(sync))
 sync()
 function locationCost(value){
  const n=Number(field.dataset.rentalDays)
  if(!n&&['mia','city'].includes(value))return '$100\nFree for 3+ day rentals'
  const fee=deliveryFee(value,n)
  return fee===null?'On request':fee===0?'Free':money(fee)
 }
 function item(opt,i){
  const row=document.createElement('button')
  row.type='button';row.setAttribute('role','option')
  row.setAttribute('aria-selected',opt.selected)
  row.tabIndex=opt.selected?0:-1
  if(kind==='length'){
   row.textContent=opt.value
   row.setAttribute('aria-label',opt.text)
  }else{
   if(kind==='vehicle'&&photos[i]){
    const image=document.createElement('img')
    image.alt='';image.src='../assets/cars/'+photos[i]+'/photo-1-240.webp'
    row.append(image)
   }else row.innerHTML=icon(symbol(opt))
   const name=document.createElement('span')
   name.textContent=opt.text
   row.append(name)
   if(kind==='pickup'){
    const cost=document.createElement('b')
    cost.textContent=locationCost(opt.value)
    row.append(cost)
   }
   row.insertAdjacentHTML('beforeend',icon('m5 12 4 4L19 6'))
  }
  row.onclick=()=>{
   field.selectedIndex=i
   field.dispatchEvent(new Event('input',{bubbles:true}))
   field.dispatchEvent(new Event('change',{bubbles:true}))
   box.close()
  }
  return row
 }
 function position(){
  if(!box.open)return
  const r=control.getBoundingClientRect(),w=document.documentElement.clientWidth,h=innerHeight
  const gap=10,roomBelow=h-r.bottom-gap-14,roomAbove=r.top-gap-14
  const sheet=w<=680||h<=520
  box.classList.toggle('sheet',sheet)
  box.style.removeProperty('max-height')
  box.style.removeProperty('width')
  if(sheet){box.style.removeProperty('top');box.style.removeProperty('left');return}
  const width=Math.min(w-28,Math.max(r.width,box.offsetWidth))
  box.style.width=width+'px'
  const above=roomBelow<box.offsetHeight&&roomAbove>roomBelow
  box.style.maxHeight=Math.max(235,above?roomAbove:roomBelow)+'px'
  box.style.left=Math.max(14,Math.min(w-14-width,r.right-width))+'px'
  box.style.top=Math.max(12,Math.min(h-box.offsetHeight-12,above?r.top-gap-box.offsetHeight:r.bottom+gap))+'px'
  box.style.transformOrigin=above?'85% bottom':'85% top'
 }
 const focusRow=i=>{
  const rows=list.children
  if(!rows[i])return
  for(const row of rows)row.tabIndex=row===rows[i]?0:-1
  rows[i].focus({preventScroll:true})
  const r=rows[i].getBoundingClientRect(),bounds=list.getBoundingClientRect()
  if(r.top<bounds.top+4)list.scrollTop-=bounds.top-r.top+5
  else if(r.bottom>bounds.bottom-4)list.scrollTop+=r.bottom-bounds.bottom+5
 }
 function open(){
  if(box.open)return
  prefix=''
  list.replaceChildren(...Array.from(field.options,item))
  list.scrollTop=0
  box.showModal()
  control.setAttribute('aria-expanded','true')
  position()
  window.addEventListener('resize',position)
  focusRow(field.selectedIndex)
  if(motion)box.animate([{opacity:0,translate:box.classList.contains('sheet')?'0 32px':'0 5px',scale:box.classList.contains('sheet')?1:.975},{opacity:1,translate:'0 0',scale:1}],{duration:220,easing:'cubic-bezier(.21,.74,.2,1)'})
 }
 control.onclick=open
 control.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open()}}
 let prefix='',lastKey=0
 list.onkeydown=e=>{
  const i=Array.from(list.children).indexOf(e.target),step=kind==='length'?7:1
  const move={ArrowDown:i+step,ArrowUp:i-step,ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:list.children.length-1}
  if(Object.hasOwn(move,e.key)){e.preventDefault();focusRow(move[e.key]);return}
  if(e.key.length!==1||e.key===' '||e.ctrlKey||e.metaKey||e.altKey)return
  const now=performance.now()
  prefix=(now-lastKey<600?prefix:'')+e.key.toLowerCase()
  lastKey=now
  focusRow(Array.from(field.options).findIndex(o=>o.text.toLowerCase().startsWith(prefix)))
 }
 $('.pick-head button',box).onclick=()=>box.close()
 box.onclick=e=>{if(e.target!==box)return
  const r=box.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()
 }
 box.onclose=()=>{
  window.removeEventListener('resize',position)
  control.setAttribute('aria-expanded','false')
  control.focus({preventScroll:true})
 }
}
$$('select').forEach(oceanPicker)
const comparisonRange=$('#duration')
if(comparisonRange){
 const paint=()=>comparisonRange.style.setProperty('--filled',(comparisonRange.value-comparisonRange.min)/(comparisonRange.max-comparisonRange.min)*100+'%')
 comparisonRange.addEventListener('input',paint)
 $('#compare')?.addEventListener('click',paint)
 paint()
}
