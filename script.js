(function(){
  const phone='919540234567';
  const menuBtn=document.querySelector('.menu-btn');
  const nav=document.querySelector('header nav.nav');
  if(menuBtn&&nav){
    menuBtn.addEventListener('click',function(){
      const open=nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded',String(open));
      menuBtn.setAttribute('aria-label',open?'Close menu':'Open menu');
    });
    nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',function(){nav.classList.remove('open');menuBtn.setAttribute('aria-expanded','false');menuBtn.setAttribute('aria-label','Open menu');}));
  }
  const prices={
    jamabandi:{name:'Jamabandi / Fard',base:249,handling:50,addon:150},
    mutation:{name:'Mutation / Intkal',base:399,handling:75,addon:200},
    deed_copy:{name:'Certified Deed Copy',base:449,handling:80,addon:220},
    girdawari:{name:'Girdawari Record',base:279,handling:50,addon:150},
    property_search:{name:'13-Year Property Search',base:3200,handling:0,addon:350},
    other_revenue:{name:'Other Revenue Services',base:349,handling:60,addon:180}
  };
  const money=n=>'₹'+Number(n).toLocaleString('en-IN');
  const form=document.getElementById('requestForm');
  const service=document.getElementById('serviceSelect');
  const processing=document.getElementById('processingSelect');
  const estimate=document.getElementById('feeEstimate');
  const purpose=document.getElementById('purpose');
  const bankBlock=document.getElementById('bank');
  function toggleBank(){if(bankBlock&&purpose)bankBlock.style.display=purpose.value==='Bank Loan'?'grid':'none';}
  if(purpose){purpose.addEventListener('change',toggleBank);toggleBank();}
  function updateFee(){
    if(!service||!processing||!estimate)return;
    const p=prices[service.value]||prices.jamabandi;
    const regular=p.base+p.handling;
    const total=regular+(processing.value==='fast_track'?p.addon:0);
    estimate.innerHTML='<strong>Estimated ApnaTehsil service charge: '+money(total)+'</strong><small>Regular: '+money(regular)+' (service '+money(p.base)+' + handling '+money(p.handling)+')'+(processing.value==='fast_track'?' • Fast Track add-on: '+money(p.addon):'')+'. Government / SRO / advocate / courier charges, if any, are extra at actuals.</small>';
  }
  if(service&&processing){service.addEventListener('change',updateFee);processing.addEventListener('change',updateFee);updateFee();}
  // Selecting a service from a service card fills the request form.
  document.querySelectorAll('[data-service]').forEach(a=>a.addEventListener('click',function(){if(service){service.value=a.dataset.service;updateFee();}}));
  // Form opens WhatsApp with a structured message. It does not silently submit or store data.
  if(form){form.addEventListener('submit',function(ev){
    ev.preventDefault();
    if(!form.reportValidity())return;
    const get=id=>document.getElementById(id)?.value?.trim()||'Not provided';
    const p=prices[service.value]||prices.jamabandi;
    const regular=p.base+p.handling;
    const isFast=processing.value==='fast_track';
    const total=regular+(isFast?p.addon:0);
    const msg=[
      'Hello ApnaTehsil, I would like to submit a document assistance request.',
      'Service: '+p.name,
      'Processing: '+(isFast?'Fast Track':'Regular Assistance'),
      'Estimated ApnaTehsil service fee: '+money(total)+(isFast?' (includes '+money(p.addon)+' Fast Track add-on)':''),
      'District: '+get('districtSelect'),
      'Tehsil: '+get('tehsilInput'),
      'Sub-Tehsil / SRO: '+get('subTehsilInput'),
      'Village / Location: '+get('villageInput'),
      'Owner Name: '+get('ownerInput'),
      'Khewat / Khatauni / Khasra: '+get('recordInput'),
      'Applicant: '+get('customerInput'),
      'Mobile: '+get('mobileInput'),
      'Purpose: '+get('purpose'),
      'Bank: '+get('bankName'),
      'Branch: '+get('bankBranch'),
      'Additional information: '+get('additionalInfo'),
      'Please confirm record availability and any government / official charges before starting.'
    ].join('\n');
    window.location.href='https://wa.me/'+phone+'?text='+encodeURIComponent(msg);
  });}
  // Transfer unchecked 13-year checklist items into the request form.
  const transfer=document.getElementById('chainTransferBtn');
  if(transfer){transfer.addEventListener('click',function(){
    if(service){service.value='property_search';updateFee();}
    const checks=Array.from(document.querySelectorAll('#chainChecklist input[type="checkbox"]'));
    const missing=checks.filter(c=>!c.checked).map(c=>c.nextElementSibling.textContent.trim());
    const info=document.getElementById('additionalInfo');
    if(info){const line='13-Year checklist items not marked available: '+(missing.length?missing.join('; '):'None (all checklist items marked available).');info.value=(info.value?info.value+'\n\n':'')+line;}
    document.getElementById('request')?.scrollIntoView({behavior:'smooth',block:'start'});
  });}
})();
