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
    }finally{submit.disabled=false;submit.textContent='SUBMIT ENQUIRY';}
  });

  if(fields.requestedDate&&fields.requestedSlot){
    const date=fields.requestedDate,slot=fields.requestedSlot,status=document.getElementById('availabilityStatus');
    const today=new Date(Date.now()+36000000).toISOString().slice(0,10);
    date.min=today;date.max=new Date(Date.now()+120*86400000+36000000).toISOString().slice(0,10);
    let slots=[],loaded=false;
    const render=()=>{slot.replaceChildren(new Option('Request this date / flexible time',''));for(const x of slots.filter(x=>new Date(Date.parse(x.starts_at)+36000000).toISOString().slice(0,10)===date.value)){const fmt=t=>new Date(t).toLocaleTimeString('en-AU',{timeZone:'Australia/Brisbane',hour:'numeric',minute:'2-digit'});slot.add(new Option(fmt(x.starts_at)+' – '+fmt(x.ends_at),x.id));}status.textContent=!loaded?'Live times unavailable. You can still request a date.':!date.value?'Choose your preferred date.':slot.options.length>1?'Choose an available time or request a flexible appointment.':'No open times for this date. Submit your interest and we will contact you.';};
    date.addEventListener('change',render);form.addEventListener('reset',()=>queueMicrotask(render));
    fetch(window.XCLUDED_ENQUIRY_ENDPOINT+'?availability=1').then(r=>{if(!r.ok)throw Error();return r.json();}).then(r=>{slots=r.slots;loaded=true;render();}).catch(render);
  }
  submit.disabled=false;
})();
