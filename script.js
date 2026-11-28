(function(){
  const phone='919540234567';
  const menuBtn=document.querySelector('.menu-btn');
  const nav=document.querySelector('header nav.nav');
  if(menuBtn&&nav){
    menuBtn.addEventListener('click',function(){const open=nav.classList.toggle('open');menuBtn.setAttribute('aria-expanded',String(open));menuBtn.setAttribute('aria-label',open?'Close menu':'Open menu');});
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
  function updateFee(){if(!service||!processing||!estimate)return;const p=prices[service.value]||prices.jamabandi;const regular=p.base+p.handling;const total=regular+(processing.value==='fast_track'?p.addon:0);estimate.innerHTML='<strong>Estimated ApnaTehsil service charge: '+money(total)+'</strong><small>Regular: '+money(regular)+' (service '+money(p.base)+' + handling '+money(p.handling)+')'+(processing.value==='fast_track'?' • Fast Track add-on: '+money(p.addon):'')+'. Government / SRO / advocate / courier charges, if any, are extra at actuals.</small>';}
  if(service&&processing){service.addEventListener('change',updateFee);processing.addEventListener('change',updateFee);updateFee();}
  document.querySelectorAll('[data-service]').forEach(a=>a.addEventListener('click',function(){if(service){service.value=a.dataset.service;updateFee();}}));

  // District -> Tehsil dropdowns. District list is sorted alphabetically.
  const districtTehsils={
    'Palwal':['Hathin','Palwal','Hodal'],
    'Gurugram':['Farrukhnagar','Manesar','Pataudi','Gurugram','Sohna'],
    'Panchkula':['Kalka','Panchkula'],
    'Ambala':['Naraingarh','Ambala','Barara'],
    'Yamunanagar':['Jagadhri','Chhachhrauli'],
    'Kurukshetra':['Shahbad','Pehowa','Thanesar'],
    'Kaithal':['Guhla','Kaithal'],
    'Karnal':['Nilokheri','Indri','Karnal','Assandh','Gharaunda'],
    'Sonipat':['Gohana','Ganaur','Sonipat','Kharkhoda'],
    'Jind':['Narwana','Jind','Julana','Safidon'],
    'Panipat':['Panipat','Israna','Samalkha'],
    'Fatehabad':['Ratia','Tohana','Fatehabad'],
    'Sirsa':['Dabwali','Sirsa','Rania','Ellenabad'],
    'Hisar':['Adampur','Hisar','Narnaund','Hansi'],
    'Bhiwani':['Bawani Khera','Bhiwani','Tosham','Siwani','Loharu'],
    'Rohtak':['Maham','Rohtak'],
    'Jhajjar':['Beri','Bahadurgarh','Jhajjar'],
    'Mahendragarh':['Mahendragarh','Narnaul'],
    'Rewari':['Kosli','Rewari','Bawal'],
    'Faridabad':['Faridabad','Ballabgarh'],
    'Charkhi Dadri':['Charkhi Dadri'],
    'Nuh':['Nuh','Taoru','Ferozepur Jhirka','Punahana']
  };
  const districtSelect=document.getElementById('districtSelect');
  const tehsilSelect=document.getElementById('tehsilInput');
  function fillSelect(select,items,placeholder){if(!select)return;select.innerHTML='';const first=document.createElement('option');first.value='';first.textContent=placeholder;select.appendChild(first);items.forEach(item=>{const option=document.createElement('option');option.value=item;option.textContent=item;select.appendChild(option);});}
  if(districtSelect&&tehsilSelect){
    const districts=Object.keys(districtTehsils).sort((a,b)=>a.localeCompare(b,'en',{sensitivity:'base'}));
    fillSelect(districtSelect,districts,'Select District');
    fillSelect(tehsilSelect,[],'Select district first');tehsilSelect.disabled=true;
    districtSelect.addEventListener('change',function(){const list=(districtTehsils[districtSelect.value]||[]).slice().sort((a,b)=>a.localeCompare(b,'en',{sensitivity:'base'}));fillSelect(tehsilSelect,list,list.length?'Select Tehsil':'No tehsils listed');tehsilSelect.disabled=!list.length;});
  }

  // Submit to Firestore only. No WhatsApp redirect or customer message is required.
  if(form){form.addEventListener('submit',async function(ev){
    ev.preventDefault();
    if(!form.reportValidity())return;
    const statusNode=document.getElementById('requestSaveStatus');
    const submitButton=form.querySelector('button[type="submit"]');
    const setStatus=(message,error=false)=>{if(statusNode){statusNode.textContent=message;statusNode.classList.toggle('error',error);}};
    const get=id=>document.getElementById(id)?.value?.trim()||'';
    if(!window.firebase||!window.APNA_FIREBASE_CONFIG||!window.APNA_FIREBASE_CONFIG.projectId){setStatus('Request could not be submitted: Firebase configuration is missing. Please try again later.',true);return;}
    const p=prices[service.value]||prices.jamabandi;
    const regular=p.base+p.handling;
    const isFast=processing.value==='fast_track';
    const total=regular+(isFast?p.addon:0);
    const requestId='AT-'+new Date().getFullYear()+'-'+Date.now().toString().slice(-8)+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
    const payload={
      requestId,service:service.value,serviceName:p.name,processing:processing.value,fee:total,
      district:get('districtSelect'),tehsil:get('tehsilInput'),subTehsil:get('subTehsilInput'),village:get('villageInput'),
      propertyOwnerName:get('ownerInput'),recordNumber:get('recordInput'),customerName:get('customerInput'),mobile:get('mobileInput'),
      purpose:get('purpose'),bankName:get('bankName'),bankBranch:get('bankBranch'),additionalInfo:get('additionalInfo'),
      status:'Submitted',priority:'Normal',assignedTo:null,assignedName:'',progressNote:'',internalNotes:'',paidAmount:0,
      createdAt:firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp()
    };
    if(submitButton){submitButton.disabled=true;submitButton.textContent='Submitting…';}
    setStatus('Submitting your request securely…');
    try{
      if(!firebase.apps.length)firebase.initializeApp(window.APNA_FIREBASE_CONFIG);
      await firebase.firestore().collection('requests').doc(requestId).set(payload);
      setStatus('Request submitted successfully! Your Request ID is '+requestId+'. ApnaTehsil will review it and contact you on the mobile number provided.');
      form.reset();
      if(purpose){purpose.value='Bank Loan';toggleBank();}
      if(districtSelect&&tehsilSelect){fillSelect(tehsilSelect,[],'Select district first');tehsilSelect.disabled=true;}
      updateFee();
    }catch(err){
      console.error('ApnaTehsil Firestore request submission failed:',err);
      setStatus('Submission failed ('+(err.code||'error')+'). Your details have not been submitted. Please try again or contact ApnaTehsil.',true);
    }finally{
      if(submitButton){submitButton.disabled=false;submitButton.textContent='Submit Request';}
    }
  });}

  const transfer=document.getElementById('chainTransferBtn');
  if(transfer){transfer.addEventListener('click',function(){if(service){service.value='property_search';updateFee();}const checks=Array.from(document.querySelectorAll('#chainChecklist input[type="checkbox"]'));const missing=checks.filter(c=>!c.checked).map(c=>c.nextElementSibling.textContent.trim());const info=document.getElementById('additionalInfo');if(info){const line='13-Year checklist items not marked available: '+(missing.length?missing.join('; '):'None (all checklist items marked available).');info.value=(info.value?info.value+'\n\n':'')+line;}document.getElementById('request')?.scrollIntoView({behavior:'smooth',block:'start'});});}

  // English/Hindi switch for navigation, headings, common form labels and actions.
  const langButton=document.getElementById('languageToggle');let language='en';
  const translations=[
    ['header nav.nav a:nth-child(1)','Home','होम'],['header nav.nav a:nth-child(2)','Documents','दस्तावेज़'],['header nav.nav a:nth-child(3)','Fast Track','फास्ट ट्रैक'],['header nav.nav a:nth-child(4)','Pricing','शुल्क'],['header nav.nav a:nth-child(5)','How It Works','कैसे काम करता है'],['header nav.nav a:nth-child(6)','13-Year Checklist','13 साल की चेकलिस्ट'],['header nav.nav a:nth-child(7)','Contact','संपर्क'],['header nav.nav a:nth-child(8)','Start Request','अनुरोध शुरू करें'],['header nav.nav .download-app','Download App ↓','ऐप डाउनलोड करें ↓'],
    ['.hero .eyebrow','PROPERTY DOCUMENT ASSISTANCE','प्रॉपर्टी दस्तावेज़ सहायता'],['.hero h1','Need Property Documents <em>for Your Loan?</em>','लोन के लिए प्रॉपर्टी के <em>दस्तावेज़ चाहिए?</em>'],['.hero h2','जमीन और प्रॉपर्टी के दस्तावेज़ चाहिए? हम आपकी मदद करेंगे।','Need land or property documents? We can help.'],['.hero .actions .primary','Start Document Request →','दस्तावेज़ अनुरोध शुरू करें →'],['.hero .actions .secondary','◉ WhatsApp Us','◉ WhatsApp पर संपर्क करें'],['.hero .actions a[download]','Download App ↓','ऐप डाउनलोड करें ↓'],['.trust','✓ Document Guidance &nbsp;&nbsp; ✓ Advance Pricing &nbsp;&nbsp; ✓ Regular & Fast Track','✓ दस्तावेज़ मार्गदर्शन &nbsp;&nbsp; ✓ पहले से शुल्क जानकारी &nbsp;&nbsp; ✓ सामान्य और फास्ट ट्रैक'],
    ['#services .eyebrow','OUR DOCUMENT SERVICES','हमारी दस्तावेज़ सेवाएँ'],['#services h2','Get the Property Documents You Need','ज़रूरी प्रॉपर्टी दस्तावेज़ प्राप्त करें'],['#fast h2','Need Your Documents Urgently?','क्या दस्तावेज़ तुरंत चाहिए?'],['#request h2','Tell Us What You Need','बताएँ आपको क्या चाहिए'],['#request .intro','Select a service and assistance type. The estimated service fee updates automatically; official charges, if any, are additional.','सेवा और सहायता का प्रकार चुनें। अनुमानित सेवा शुल्क अपने आप अपडेट होगा; सरकारी शुल्क अलग होंगे।'],
    ['#requestForm button[type="submit"]','Submit Request','अनुरोध जमा करें'],['#requestForm .paynote','<b>Payment:</b> This is an estimated ApnaTehsil service charge based on the app\'s price list. Government / SRO copying fees, e-stamp duty, advocate / TSR fees and courier charges are extra at actuals where applicable. We confirm availability and final charges before starting.','<b>भुगतान:</b> यह ऐप की मूल्य सूची के अनुसार अनुमानित ApnaTehsil सेवा शुल्क है। सरकारी/SRO कॉपी शुल्क, ई-स्टाम्प, वकील/TSR और कुरियर शुल्क लागू होने पर अलग से वास्तविक लागत पर होंगे। काम शुरू करने से पहले उपलब्धता और अंतिम शुल्क की पुष्टि की जाएगी।'],
    ['.problem strong','Don\'t have all the documents required by your bank?','क्या बैंक के लिए सभी ज़रूरी दस्तावेज़ नहीं हैं?'],['.problem p','Tell us what you need and we\'ll help with the document-retrieval process.','बताएँ कि आपको क्या चाहिए; हम दस्तावेज़ प्राप्त करने की प्रक्रिया में मदद करेंगे।'],['.problem>a','Check Your Requirement →','अपनी आवश्यकता देखें →'],
    ['.partner-section h2','For Bankers, DSAs & Advocates','बैंकर, DSA और वकीलों के लिए'],['.faq-section h2','Frequently Asked Questions','अक्सर पूछे जाने वाले प्रश्न'],['#contact h2','Talk to ApnaTehsil','ApnaTehsil से बात करें'],['#contact .actions .white','◉ WhatsApp','◉ WhatsApp'],['#contact .actions .outline','☎ Call','☎ कॉल करें']
  ];
  const formLabels=[
    ['#requestForm label:nth-child(1)','Service Required *','आवश्यक सेवा *'],['#requestForm label:nth-child(2)','Processing Option *','प्रक्रिया विकल्प *'],['#requestForm label:nth-child(3)','District *','जिला *'],['#requestForm label:nth-child(4)','Tehsil *','तहसील *'],['#requestForm label:nth-child(5)','Sub-Tehsil / SRO (if applicable)','उप-तहसील / SRO (यदि लागू हो)'],['#requestForm label:nth-child(6)','Village / Location *','गाँव / स्थान *'],['#requestForm label:nth-child(7)','Property Owner Name *','संपत्ति मालिक का नाम *'],['#requestForm label:nth-child(8)','Khewat / Khatauni / Khasra','खेवट / खतौनी / खसरा'],['#requestForm label:nth-child(9)','Customer Name *','आवेदक का नाम *'],['#requestForm label:nth-child(10)','Mobile Number *','मोबाइल नंबर *'],['#requestForm label:nth-child(11)','Purpose *','उद्देश्य *'],['#requestForm .full','Additional Information','अतिरिक्त जानकारी']
  ];
  const serviceCardTexts=[
    ['Certified Deed Copy','प्रमाणित रजिस्ट्री की प्रति'],['Jamabandi / Fard','जमाबंदी / फर्द'],['Mutation / Intkal','म्यूटेशन / इंतकाल'],['Girdawari Record','गिरदावरी रिकॉर्ड'],['13-Year Property Search','13 साल की संपत्ति खोज'],['Other Revenue Services','अन्य राजस्व सेवाएँ']
  ];
  const serviceCardTitles=Array.from(document.querySelectorAll('.service-cards article h3'));
  const serviceCardDescriptions=[
    ['Assistance with obtaining certified copies of registered property deeds.','पंजीकृत संपत्ति रजिस्ट्री की प्रमाणित प्रति प्राप्त करने में सहायता।'],
    ['Assistance with current or available historical Jamabandi / Fard records.','वर्तमान या उपलब्ध पुराने जमाबंदी / फर्द रिकॉर्ड प्राप्त करने में सहायता।'],
    ['Assistance with mutation record retrieval or ownership-transfer record coordination.','म्यूटेशन रिकॉर्ड प्राप्त करने या स्वामित्व हस्तांतरण रिकॉर्ड में समन्वय।'],
    ['Assistance with available crop-season and land cultivation records.','उपलब्ध फसल मौसम और भूमि खेती रिकॉर्ड प्राप्त करने में सहायता।'],
    ['Historical property-record search assistance for loan and due-diligence requirements.','लोन और जांच आवश्यकताओं के लिए पुराने संपत्ति रिकॉर्ड खोजने में सहायता।'],
    ['Custom assistance for Aks Shajra, Sanad Takseem, Fard Badar inquiry, old revenue records and other requests.','अक्स शजरा, सनद तकसीम, फर्द-बदर पूछताछ, पुराने राजस्व रिकॉर्ड और अन्य अनुरोधों में सहायता।']
  ];
  const serviceCardDescriptionNodes=Array.from(document.querySelectorAll('.service-cards article p'));
  const faqHindi=[
    'प्रमाणित रजिस्ट्री या 13 साल की संपत्ति खोज में कितना समय लगता है?',
    'यदि मुझे खेवट या खसरा नंबर नहीं पता तो क्या करें?',
    'क्या ApnaTehsil से प्राप्त दस्तावेज़ बैंक स्वीकार करेंगे?',
    'क्या सरकारी शुल्क ApnaTehsil सेवा शुल्क में शामिल हैं?',
    'यदि पुराना रिकॉर्ड नहीं मिलता तो क्या होगा?',
    'क्या मैं ApnaTehsil के बिना सीधे प्रमाणित भूमि रिकॉर्ड के लिए आवेदन कर सकता हूँ?',
    'क्या NRI या बाहर रहने वाले मालिक दस्तावेज़ मंगवा सकते हैं?'
  ];
  const faqSummaries=Array.from(document.querySelectorAll('.faq-list summary'));
  faqSummaries.forEach(node=>{node.dataset.originalText=node.textContent;});
  const checklistHindi=['जमाबंदी 13 वर्ष','गिरदावरी','म्यूटेशन 13 वर्ष','नवीनतम मूल रजिस्ट्री','पिछली मूल / प्रमाणित रजिस्ट्रियाँ','13 वर्ष का NEC प्रमाणपत्र','संपत्ति का रूट मैप','DTP अनुमति (यदि आवश्यक)'];
  const labelNodes=formLabels.map(([selector,en,hi])=>({node:document.querySelector(selector),en,hi}));
  const originalLabelTexts=labelNodes.map(x=>x.node?Array.from(x.node.childNodes).find(n=>n.nodeType===3):null);
  function setLabelText(lang){labelNodes.forEach((x,i)=>{if(!x.node)return;const textNode=originalLabelTexts[i];if(textNode)textNode.textContent=(lang==='hi'?x.hi:x.en)+' ';});}
  function applyLanguage(lang){language=lang;translations.forEach(([selector,en,hi])=>{const node=document.querySelector(selector);if(node)node.innerHTML=lang==='hi'?hi:en;});setLabelText(lang);
    const placeholders={subTehsilInput:['Enter if known','यदि पता हो तो लिखें'],villageInput:['Village / property location','गाँव / संपत्ति का स्थान'],ownerInput:['Name on property record','संपत्ति रिकॉर्ड में दर्ज नाम'],recordInput:['If available','यदि उपलब्ध हो'],customerInput:['Your name','आपका नाम'],mobileInput:['10-digit mobile number','10 अंकों का मोबाइल नंबर'],bankBranch:['Branch name / location','शाखा का नाम / स्थान'],additionalInfo:['Any document/year/details you already have','दस्तावेज़/वर्ष/अन्य विवरण']};
    Object.entries(placeholders).forEach(([id,vals])=>{const node=document.getElementById(id);if(node)node.placeholder=lang==='hi'?vals[1]:vals[0];});
    if(districtSelect){const first=districtSelect.options[0];if(first)first.textContent=lang==='hi'?'जिला चुनें':'Select District';}
    serviceCardTitles.forEach((node,i)=>{if(serviceCardTexts[i])node.textContent=lang==='hi'?serviceCardTexts[i][1]:serviceCardTexts[i][0];});
    serviceCardDescriptionNodes.forEach((node,i)=>{if(serviceCardDescriptions[i])node.textContent=lang==='hi'?serviceCardDescriptions[i][1]:serviceCardDescriptions[i][0];});
    document.querySelectorAll('#chainChecklist .check-item span').forEach((node,i)=>{if(checklistHindi[i])node.textContent=lang==='hi'?checklistHindi[i]:documents[i];});
    faqSummaries.forEach((node,i)=>{if(faqHindi[i])node.textContent=lang==='hi'?faqHindi[i]:node.dataset.originalText||node.textContent;});
    if(lang==='en')faqSummaries.forEach(node=>{if(node.dataset.originalText)node.textContent=node.dataset.originalText;});
    const selectTranslations={serviceSelect:['Select service','सेवा चुनें'],processingSelect:['Select processing option','प्रक्रिया विकल्प चुनें'],purpose:['Purpose','उद्देश्य'],bankName:['Select Bank','बैंक चुनें'],districtSelect:['Select District','जिला चुनें'],tehsilInput:['Select Tehsil','तहसील चुनें']};
    Object.entries(selectTranslations).forEach(([id,values])=>{const node=document.getElementById(id);if(node&&node.options.length){const first=node.options[0];if(first.value===''||id==='bankName')first.textContent=lang==='hi'?values[1]:values[0];}});
    const optionTranslations={
      serviceSelect:{'Jamabandi / Fard':'जमाबंदी / फर्द','Mutation / Intkal':'म्यूटेशन / इंतकाल','Certified Deed Copy':'प्रमाणित रजिस्ट्री की प्रति','Girdawari Record':'गिरदावरी रिकॉर्ड','13-Year Property Search':'13 साल की संपत्ति खोज','Other Revenue Services':'अन्य राजस्व सेवाएँ'},
      processingSelect:{'Regular Assistance':'सामान्य सहायता','Fast Track':'फास्ट ट्रैक'},
      purpose:{'Bank Loan':'बैंक लोन','Property Purchase / Sale':'संपत्ति खरीद / बिक्री','Legal / TSR Requirement':'कानूनी / TSR आवश्यकता','Personal':'व्यक्तिगत','Other':'अन्य'},
      bankName:{'ICICI Bank':'ICICI बैंक','HDFC Bank':'HDFC बैंक','State Bank of India':'भारतीय स्टेट बैंक','Axis Bank':'Axis बैंक','Punjab National Bank':'पंजाब नेशनल बैंक','Bank of Baroda':'बैंक ऑफ बड़ौदा','Kotak Mahindra Bank':'कोटक महिंद्रा बैंक','Other':'अन्य'}
    };
    Object.entries(optionTranslations).forEach(([id,map])=>{const node=document.getElementById(id);if(node)Array.from(node.options).forEach(option=>{if(!option.dataset.en)option.dataset.en=option.textContent;option.textContent=lang==='hi'?(map[option.dataset.en]||option.dataset.en):option.dataset.en;});});
    if(langButton)langButton.textContent=lang==='hi'?'English':'हिंदी';document.documentElement.lang=lang==='hi'?'hi':'en';
  }
  if(langButton){langButton.addEventListener('click',()=>applyLanguage(language==='en'?'hi':'en'));}

  // 13-year checklist
  const documents=['JAMABANDI 13 YEARS','GIRDAWARI','MUTATIONS 13 YEARS','LATEST ORIGINAL DEED','PREVIOUS ORIGINAL/CERTIFIED DEEDS','13 YEARS NEC CERTIFICATE','ROUTE MAP OF THE PROPERTY','DTP APPROVAL (IF REQUIRED)'];
  const list=document.getElementById('chainChecklist');
  if(list){documents.forEach((name,i)=>{const label=document.createElement('label');label.className='check-item';const input=document.createElement('input');input.type='checkbox';input.id='chain-doc-'+i;const span=document.createElement('span');span.textContent=language==='hi'?checklistHindi[i]:name;label.appendChild(input);label.appendChild(span);list.appendChild(label);input.addEventListener('change',updateProgress);});}
  function updateProgress(){const checks=Array.from(document.querySelectorAll('#chainChecklist input[type="checkbox"]'));const done=checks.filter(c=>c.checked).length;const bar=document.getElementById('chainProgress');const text=document.getElementById('chainProgressText');if(bar)bar.style.width=(done/checks.length*100)+'%';if(text)text.textContent=language==='hi'?done+' में से '+checks.length+' दस्तावेज़ उपलब्ध चिह्नित हैं।':done+' of '+checks.length+' documents marked as available.';}
  const reset=document.getElementById('chainResetBtn');if(reset)reset.addEventListener('click',()=>{document.querySelectorAll('#chainChecklist input[type="checkbox"]').forEach(c=>c.checked=false);updateProgress();});
  const ask=document.getElementById('chainWhatsAppBtn');if(ask)ask.addEventListener('click',()=>{const bankPurpose=document.getElementById('bankLoanPurpose').value;const personalPurpose=document.getElementById('personalPurpose').value;const checks=Array.from(document.querySelectorAll('#chainChecklist input[type="checkbox"]'));const missing=checks.filter(c=>!c.checked).map(c=>c.nextElementSibling.textContent);const msg='Hello ApnaTehsil, I need help with property documents. Bank Loan Purpose: '+(bankPurpose||'Not selected')+'. Personal Purpose: '+(personalPurpose||'Not selected')+'. Documents not yet available: '+(missing.length?missing.join('; '):'I have marked all 8 documents as available.')+'. Please contact me to confirm the requirements and charges.';window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');});
  updateProgress();
})();
