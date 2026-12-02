/* V44: direct submission via a separately deployed secure endpoint. */
(() => {
  const form = document.getElementById('xcludedEnquiryForm');
  if (!form) return;
  const feedback = document.getElementById('enquiryFeedback');
  const submit = form.querySelector('button[type="submit"]');
  const params = new URLSearchParams(location.search);
  const fields = form.elements;
  const modern=!!fields.removalAddon;
  const structured=!!fields.vehicleCategory;
  let rates={};
  const money=c=>new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',maximumFractionDigits:2}).format(c/100);
  const refreshPrice=()=>{if(!structured)return;const base=rates[fields.vehicleCategory.value],extra=fields.removalAddon.checked?rates.removal:0;form.querySelector('[data-estimate]').textContent=Number.isInteger(base)&&Number.isInteger(extra)?money(base+extra)+' estimated total':'Manual quote / pricing to be confirmed';form.querySelector('[data-removal-price]').textContent=Number.isInteger(rates.removal)?' (+'+money(rates.removal)+')':'';};
  if(structured)fetch(window.XCLUDED_ENQUIRY_ENDPOINT).then(r=>{if(!r.ok)throw Error();return r.json()}).then(r=>{rates=Object.fromEntries(r.pricing.map(x=>[x.code,x.amount_cents]));refreshPrice()}).catch(()=>refreshPrice());
  const types = {singleCab:'single cab ute',hatchback:'hatchback',sedan:'sedan',dualCab:'dual cab ute',suv:'SUV',large4wd:'large 4WD / wagon',other:'other vehicle',unsure:'unsure'};
  const vehicle = [params.get('year'),params.get('make'),params.get('model')].filter(Boolean).join(' ').slice(0,150);
  if (vehicle) fields.vehicle.value = vehicle;
  const shade=params.get('shade'), removal=params.get('removal'), type=params.get('vehicleType');
  if (type && Object.prototype.hasOwnProperty.call(types,type)) fields.service.value=modern?'Window tinting':removal==='Yes'?'Tinting and removal':'Window tinting';
  else if (removal==='Yes') fields.service.value=modern?'Window tinting':'Tinting and removal';
  if(modern)fields.removalAddon.checked=removal==='Yes';
  if(structured){fields.vehicleCategory.value=type==='other'?'unsure':Object.hasOwn(types,type)?type:'';fields.shade.value=['5','15','20','35'].includes(shade)?shade:'unsure';}
  const extra=[];
  if(!structured&&type && Object.prototype.hasOwnProperty.call(types,type))extra.push('Vehicle category: '+types[type]);
  if(!structured&&['5','15','20','35'].includes(shade))extra.push('Preferred shade: '+shade+'%');
  if(!modern&&removal==='Yes')extra.push('Existing tint removal: Yes');
  if(extra.length)fields.message.value=extra.join('\n');
  if(params.get('service')==='decals')fields.service.value='Custom decals';
  const syncDecals=()=>{fields.message.placeholder=fields.service.value==='Custom decals'?'Describe your supplied artwork, colour, dimensions and quantity. Email your finished design to xcluded.au@gmail.com after submitting.':'Anything else you would like us to know?';};
  
  const syncVehicle=()=>{fields.vehicle.required=['Window tinting','Tint removal','Tinting and removal'].includes(fields.service.value);};
  const sync=()=>{syncVehicle();syncDecals();if(modern){const tint=fields.service.value==='Window tinting';for(const el of form.querySelectorAll('[data-tint-only]'))el.hidden=!tint;fields.vehicle.disabled=!tint;fields.registration.disabled=!tint;fields.removalAddon.disabled=!tint;if(structured){fields.vehicleCategory.disabled=!tint;fields.shade.disabled=!tint;refreshPrice();}}};
  form.addEventListener('change',e=>{if(e.target.name==='service')sync();refreshPrice();});sync();
  const value=n=>String(fields[n]?.value||'').trim();
  form.addEventListener('submit', async e => {
    e.preventDefault();
    feedback.textContent='';
    if (!form.reportValidity()) return;
    if(!structured&&modern&&fields.service.value==='Window tinting'&&fields.message.value.trim().length>1440){feedback.textContent='Please shorten your message to 1440 characters.';return;}
    if(value('phone').replace(/\D/g,'').length<8){feedback.textContent='Please enter a valid phone number.';fields.phone.focus();return;}
    const endpoint=String(window.XCLUDED_ENQUIRY_ENDPOINT||'').trim();
    if(!/^https:\/\/[^\s]+$/.test(endpoint)){
      feedback.textContent='Online enquiries are not active yet. Please email xcluded.au@gmail.com directly.';
      return;
    }
    const payload={requestedSlot:value('requestedSlot'),requestedDate:value('requestedDate'),name:value('name'),email:value('email'),phone:value('phone'),vehicle:fields.vehicle.disabled?'':value('vehicle'),registration:fields.registration.disabled?'':value('registration'),service:value('service'),preferred:value('preferred'),message:(!structured&&modern&&fields.service.value==='Window tinting'?'Existing tint removal: '+(fields.removalAddon.checked?'Yes (+$200 estimate)':'No')+'\n':'')+value('message'),...(structured&&fields.service.value==='Window tinting'?{vehicleCategory:value('vehicleCategory'),shade:value('shade'),removalRequired:fields.removalAddon.checked}:{}),consent:fields.consent.checked,website:value('website')};
    submit.disabled=true;submit.textContent='SENDING…';feedback.textContent='Submitting your enquiry…';
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      let result={};try{result=await response.json()}catch{}
      if(response.status===429){feedback.textContent='Too many requests. Please wait 15 minutes or email us directly.';return;}
      if(response.status===400){feedback.textContent=result.error||'Please check your details and try again.';return;}
      if(!response.ok||!result.ok)throw Error('Unable to submit');
      form.reset();sync();
      feedback.textContent='Enquiry received. Reference: '+String(result.reference||'')+'. Thanks for contacting XCLUDED — we’ll be in touch. '+(payload.service==='Custom decals'?'Please email your finished artwork with your reference number.':'Your appointment is not confirmed yet.');
    }catch{
      feedback.textContent='Your enquiry could not be confirmed as received. Please try again, or email xcluded.au@gmail.com. Do not assume it was submitted.';
    }finally{submit.disabled=false;submit.textContent=document.getElementById('publicCalendar')?'REQUEST BOOKING':'SUBMIT ENQUIRY';}
  });

  if(fields.requestedDate&&fields.requestedSlot){
    const date=fields.requestedDate,slot=fields.requestedSlot,status=document.getElementById('availabilityStatus');
    const today=new Date(Date.now()+36000000).toISOString().slice(0,10);
    date.min=today;date.max=new Date(Date.now()+120*86400000+36000000).toISOString().slice(0,10);
    let slots=[],loaded=false,failed=false;
    const root=document.getElementById('publicCalendar');
    let month=new Date(today+'T00:00:00Z');month.setUTCDate(1);
    const key=t=>new Date(Date.parse(t)+36000000).toISOString().slice(0,10);
    const fmt=t=>new Date(t).toLocaleTimeString('en-AU',{timeZone:'Australia/Brisbane',hour:'numeric',minute:'2-digit'});
    const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;b.style.cssText='background:#181818;color:white;border:1px solid #555;border-radius:5px;padding:10px;cursor:pointer';return b;};
    const render=()=>{const previous=slot.value;slot.replaceChildren(new Option('Request this date / flexible time',''));const times=slots.filter(x=>key(x.starts_at)===date.value);for(const x of times)slot.add(new Option(fmt(x.starts_at)+' – '+fmt(x.ends_at),x.id));if(times.some(x=>x.id===previous))slot.value=previous;
    status.textContent=failed?'Live availability could not load. Please refresh or request a date.':!loaded?'Loading live availability…':!date.value?(slots.length?'Choose an outlined date to see appointment times.':'No appointments currently released. Request a preferred date below.'):times.length?'Choose an available appointment time.':'No open times for this date. You can request this date instead.';
    if(!root)return;root.replaceChildren();const nav=document.createElement('div');nav.style.cssText='display:flex;align-items:center;justify-content:space-between;margin:12px 0';const title=document.createElement('strong');title.textContent=month.toLocaleDateString('en-AU',{month:'long',year:'numeric',timeZone:'UTC'});const prev=button('‹',()=>{month.setUTCMonth(month.getUTCMonth()-1);render()});prev.setAttribute('aria-label','Previous month');prev.disabled=month.toISOString().slice(0,7)<=today.slice(0,7);const next=button('›',()=>{month.setUTCMonth(month.getUTCMonth()+1);render()});next.setAttribute('aria-label','Next month');next.disabled=month.toISOString().slice(0,7)>=date.max.slice(0,7);nav.append(prev,title,next);root.append(nav);
    const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center';for(const d of ['M','T','W','T','F','S','S']){const h=document.createElement('small');h.textContent=d;grid.append(h);}for(let i=0;i<(month.getUTCDay()+6)%7;i++)grid.append(document.createElement('span'));const y=month.getUTCFullYear(),m=month.getUTCMonth();for(let d=1;d<=new Date(Date.UTC(y,m+1,0)).getUTCDate();d++){const k=new Date(Date.UTC(y,m,d)).toISOString().slice(0,10),available=slots.some(x=>key(x.starts_at)===k),b=button(String(d),()=>{date.value=k;slot.value='';render()});b.style.padding='10px 0';b.disabled=!available||k<today||k>date.max;b.setAttribute('aria-label',k+(available?' available':' unavailable'));b.setAttribute('aria-pressed',String(date.value===k));if(available)b.style.borderColor='#a5d6b3';if(b.disabled)b.style.opacity='.35';if(date.value===k){b.style.background='white';b.style.color='#111';}grid.append(b);}root.append(grid);const legend=document.createElement('p');legend.textContent='Outlined dates are available. Grey dates are unavailable.';legend.style.fontSize='.85rem';root.append(legend);const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0';for(const x of times){const b=button(fmt(x.starts_at)+' – '+fmt(x.ends_at),()=>{slot.value=x.id;render()});b.setAttribute('aria-pressed',String(slot.value===x.id));if(slot.value===x.id){b.style.background='white';b.style.color='#111';}row.append(b);}root.append(row);};
    date.addEventListener('change',()=>{slot.value='';if(date.value){month=new Date(date.value+'T00:00:00Z');month.setUTCDate(1);}render()});slot.addEventListener('change',render);form.addEventListener('reset',()=>queueMicrotask(render));
    render();fetch(window.XCLUDED_ENQUIRY_ENDPOINT+'?availability=1').then(r=>{if(!r.ok)throw Error();return r.json();}).then(r=>{if(!Array.isArray(r.slots))throw Error();slots=r.slots;loaded=true;render();}).catch(()=>{failed=true;render();});
  }
  submit.disabled=false;
})();
