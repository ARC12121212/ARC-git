/* Codes and session tokens never go into browser storage. */
function openArcSupportConversation(title,load,send,asAdmin=false){
 showDialog(title,`<div class="arc-support-messages" role="log" aria-live="polite"></div><form class="arc-device-support-form"><label>${asAdmin?'Your reply':'Your message'}<textarea name="message" maxlength="1200" rows="3" required></textarea></label><p role="status"></p><button class="btn" type="submit">${asAdmin?'Send reply':'Send message'}</button><button class="btn secondary" type="button" data-support-refresh>Check for replies</button></form>`,[{label:'Close',secondary:true}]);
 const box=document.querySelector('#dialog .arc-support-messages'),form=document.querySelector('#dialog .arc-device-support-form');
 if(!box||!form)return;
 const info=form.querySelector('[role=status]'),button=form.querySelector('[type=submit]');
 function paint(messages){
  box.replaceChildren();
  if(!messages.length){box.textContent='No messages yet.';return;}
  for(const msg of messages){
   const line=document.createElement('div'),label=document.createElement('strong'),body=document.createElement('p');
   label.textContent=asAdmin?(msg.sender==='admin'?'You':'Reviewee'):(msg.sender==='admin'?'ARC administrator':'You');
   body.textContent=msg.message;line.append(label,body);box.append(line);
  }
  box.scrollTop=box.scrollHeight;
 }
 async function refresh(){info.textContent='Checking…';try{paint((await load()).messages||[]);info.textContent='';}catch(e){info.textContent=e.message;}}
 form.querySelector('[data-support-refresh]').onclick=refresh;
 form.onsubmit=async e=>{e.preventDefault();const field=form.elements.message,message=field.value.trim();if(!message||button.disabled)return;button.disabled=true;info.textContent='Sending…';try{paint((await send(message)).messages||[]);field.value='';info.textContent=asAdmin?'Reply sent.':'Message sent.';}catch(err){info.textContent=err.message;}finally{button.disabled=false;}};
 void refresh();
}

const ARCAccess=(()=>{
 let access={status:'checking',allowed:false},error='',busy=false,refreshing=false,mode='signin',epoch=0,contentError='',featureRequests=[],resetEmail='';
 const request=async(path,body)=>{const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});let d;try{d=await r.json();}catch{throw Error('Access service is temporarily unavailable.');}if(!r.ok)throw Object.assign(Error(d.error||'Please try again.'),{status:r.status,code:d.code});return d;};
 const memberEntry=()=>new URLSearchParams(location.search).get('arc-member')==='1';
 const authRoute=route=>location.hash.startsWith('#admin/')&&route!=='register'?'admin/'+route:route;
 function field(label,name,type='text',required=false,extra='',hideLabel=false){return `<label class="arc-auth-field${hideLabel?' arc-auth-field-with-icon':''}">${hideLabel?`<span class="arc-signin-label">${label}</span>${icon(type==='password'?'key':'user','arc-signin-field-icon')}`:`${label}${required?' <em>*</em>':''}`}<input name="${name}" type="${type}" ${required?'required':''} ${extra}></label>`;}
 function setupHTML(){return `<h2>Set up the ARC admin</h2><p class="arc-auth-intro">Choose a password for your ARC admin account.</p><form id="access-initial-admin">${field('One-time setup code','code','password',true,'maxlength="64" autocomplete="off"')}${field('New password','password','password',true,'minlength="16" maxlength="128" autocomplete="new-password"')}${field('Confirm password','confirmPassword','password',true,'minlength="16" maxlength="128" autocomplete="new-password"')}<button class="arc-auth-submit">Set password</button><p class="error" role="alert"></p></form><p class="arc-auth-switch"><a href="#signin">Back to sign in</a></p>`;}
 async function submitSetup(form){
  if(busy)return;
  busy=true;
  const button=form.querySelector('button'),errorNode=form.querySelector('[role=alert]');
  button.disabled=true;
  errorNode.textContent='';
  try{
   const values=Object.fromEntries(new FormData(form));
   values.code=values.code.trim();
   await request('/api/access/initial-admin',values);
   form.reset();
   location.hash='signin';
   toast('Admin password set. Sign in with your ARC account.');
  }catch(e){errorNode.textContent=e.message;}
  finally{busy=false;button.disabled=false;}
 }
 function forgotHTML(){const reset=mode==='reset';return `<div class="arc-auth-label">ACCOUNT RECOVERY</div><h2>${reset?'Set a new password.':'Forgot your password?'}</h2><p class="arc-auth-intro">${reset?'Enter the six-digit code emailed to you within 15 minutes, then choose a new password. Check Gmail Spam if you do not see it.':'Enter your ARC account email. If the account is active, we will send a one-time code valid for 15 minutes.'}</p><form id="${reset?'access-reset-confirm':'access-reset-request'}"><div class="arc-auth-group">${field('Email address','email','email',true,`maxlength="254" autocomplete="email" value="${esc(resetEmail)}"`)}${reset?`${field('Verification code','code','text',true,'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6"')}${field('New password','password','password',true,'minlength="8" maxlength="128" autocomplete="new-password"')}${field('Confirm new password','confirmPassword','password',true,'minlength="8" maxlength="128" autocomplete="new-password"')}`:''}</div><button class="arc-auth-submit" ${busy?'disabled':''}>${reset?'Change password':'Email reset code'} →</button></form><p class="arc-auth-switch"><button type="button" data-action="access-signin">Back to sign in</button>${reset?' · <button type="button" data-action="access-forgot">Request a new code</button>':''}</p><p class="error" role="alert">${esc(error)}</p>`;}
 function securityNote(){return `<p class="arc-auth-security">${icon('shield')} Private progress. Your own pace.</p>`;}
 function html(compact=false){

 if(mode==='setup-admin')return setupHTML();if(access.status==='anonymous'&&['forgot','reset'].includes(mode))return forgotHTML();const status=mode==='signin'&&location.hash==='#admin/signin/secret'?'anonymous':access.status,register=mode==='register',verifyEmail=mode==='verify-email';let content='';if(status==='checking')content='<p>Checking your access…</p>';else if(status==='anonymous')content=`<p class="arc-auth-intro">${register?'Fill in your details to request an ARC account. We will email you a verification code. After you verify, the admin will review your account.':verifyEmail?'Enter the ARC email and password you registered with to continue to the verification code.':'Welcome back. Enter your ARC email and password. You can save two browsers, but only one can be signed in at a time.'}</p><form id="access-request">${register?`<div class="arc-auth-group"><h3>Basic information</h3><div class="arc-auth-grid three">${field('First name','firstName','text',true,'maxlength="60" autocomplete="given-name"')}${field('Middle name','middleName','text',false,'maxlength="60" autocomplete="additional-name"')}${field('Last name','surname','text',true,'maxlength="60" autocomplete="family-name"')}${field('Birthday','birthday','date')}${field('Gender','gender','text',false,'maxlength="30" placeholder="Optional"')}${field('Nationality','nationality','text',false,'maxlength="80"')}${field('Province','province','text',false,'maxlength="100"')}${field('City','city','text',false,'maxlength="100"')}</div></div><div class="arc-auth-group"><h3>Academic</h3><div class="arc-auth-grid">${field('School / university','school','text',false,'maxlength="150"')}${field('Degree','degree','text',false,'maxlength="100"')}</div></div><div class="arc-auth-group"><h3>Account</h3><div class="arc-auth-grid">${field('Email address','email','email',true,'maxlength="254" autocomplete="email"')}${field('Mobile number','mobile','tel',false,'maxlength="25" autocomplete="tel"')}${field('Password','password','password',true,'minlength="8" maxlength="128" autocomplete="new-password"')}${field('Confirm password','confirmPassword','password',true,'minlength="8" maxlength="128" autocomplete="new-password"')}</div></div>`:`<div class="arc-auth-group">${field('Email address','email','email',true,`maxlength="254" autocomplete="email" placeholder="${compact?'Email address':'you@example.com'}"`,compact)}${field('Password','password','password',true,`minlength="8" maxlength="128" autocomplete="current-password" placeholder="${compact?'Password':'Your password'}"`,compact)}</div>`}${register?'':`<div class="arc-auth-links"><button type="button" data-action="access-register">Create an Account</button><button type="button" data-action="access-forgot">Forgot Password</button></div>`}<button class="arc-auth-submit" ${busy?'disabled':''}>${compact?'SIGN IN':register?'Create Account →':'Sign in →'}</button></form>${register?'<p class="arc-auth-switch">Already have an account? <button type="button" data-action="access-signin">Sign in</button></p>':''}`;else if(status==='verify')content=`<p class="arc-auth-intro">Enter the six-digit code sent to <strong>${esc(access.email)}</strong> within 15 minutes. Your account will remain pending until admin approval. If the message is not in your Gmail inbox, check Spam.</p>${access.mailState==='sent'?'':'<p class="error">Email delivery could not be confirmed. Check your Gmail Spam folder or request another code.</p>'}<form id="access-verify">${field('Verification code','code','text',true,'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" placeholder="000000"')}<button class="arc-auth-submit" ${busy?'disabled':''}>Verify email →</button></form><button class="arc-auth-text" data-action="access-resend" ${busy?'disabled':''}>Request a new code</button>`;else if(status==='pending')content=`<p class="arc-auth-intro">Your email <strong>${esc(access.email)}</strong> is verified. Your account is awaiting admin approval. We will email you when it is active.</p><button class="arc-auth-text" data-action="access-refresh">Check approval status</button>`;else content=`<p class="arc-auth-intro">Contact the ARC admin about access for ${esc(access.email||'your email')}.</p>`;return `${compact?'':`<div class="arc-auth-label">YOUR NEXT CHAPTER STARTS HERE</div><h2>${status==='verify'?'Check your email.':status==='pending'?'Awaiting approval.':register?'Create your account.':'Sign in to ARC.'}</h2>`}${content}<p class="error" id="access-error" role="alert">${esc(error)}</p>${status==='anonymous'&&!register&&!location.hash.startsWith('#admin/')?'<p data-device-support-link hidden><button class="arc-auth-text" type="button" data-action="access-device-support">Message the administrator</button></p>':''}${!['anonymous','checking'].includes(status)?'<div class="arc-auth-other"><button data-action="access-refresh">Check status</button><button data-action="access-logout">Use another email</button></div>':''}${compact?'':securityNote()}`;}
 function page(){
  const simpleSignin=['signin','verify-email'].includes(mode)&&['anonymous','checking'].includes(access.status)&&!location.hash.startsWith('#admin/');
  if(simpleSignin)return `<div class="arc-auth-page arc-signin-page arc-signin-screen"><main id="main" class="arc-signin-form"><header class="arc-signin-brand"><a href="#home-top" aria-label="ARC home"><img src="assets/arc-wordmark-vector.svg" alt="ARC" width="176" height="96"></a><p class="arc-signin-motto">Everything is <strong>EARNED, NOT GIVEN.</strong></p></header><div class="arc-auth-content">${html(true)}</div></main><footer class="arc-signin-footer">${securityNote()}</footer></div>`;
  return `<div class="arc-auth-page"><a class="arc-auth-back" href="#home-top">← Back to ARC</a><main id="main" class="arc-auth-frame"><section class="arc-auth-story" aria-label="ARC Review Companion"><div class="arc-auth-story-inner"><img src="assets/arc-wordmark-vector.svg" alt="ARC Review Companion" width="126" height="126"><div class="arc-auth-label">CRIMINOLOGY LICENSURE REVIEW</div><h1>YOUR REVIEW.<br><span>YOUR PACE.</span><br>YOUR PROGRESS.</h1><p>Everything is EARNED, NOT GIVEN.</p><div class="arc-auth-story-points"><span>06 REVIEW AREAS</span><span>37 TOS SUBJECTS</span><span>ONE ACCOUNT</span></div></div></section><section class="arc-auth-panel"><div class="arc-auth-mark"><img src="assets/arc-wordmark-vector.svg" alt="" width="60" height="60"><span><small>REVIEW COMPANION</small></span></div><div class="arc-auth-content">${html()}</div></section></main><footer class="arc-auth-footer">ARC Review Companion · Your criminology study space</footer></div>`;}

 function clearContent(){ARCHighYield.clear();ARCHighYieldExam.clear();if(typeof ARCPreboard!=='undefined')ARCPreboard.clear();ARCAddon.clear();DB=null;areas={};subjects={};questions={};sources={};lectures={};sourcePages={};loadedLectures.clear();}
 async function refresh(paint=true){if(refreshing||busy)return;refreshing=true;const stamp=epoch,previous=access;try{const next=await request('/api/access/me');if(stamp!==epoch)return;
 if(next.idleExpired||(!next.allowed&&previous.allowed&&ARCIdle.due())){
  await idleHome(previous.email,true);return;
 }
 access=next;error='';if(typeof ownerRevieweeMode==='function'&&ownerRevieweeMode()){render();return;}if(access.membershipBrowse===true){if(previous.allowed){ARCCloud.clear();clearContent();}render();return;}if(access.allowed){ARCIdle.sync(access);if(previous.allowed&&previous.email===access.email&&ARCCloud.ready()){const changed=['isAdmin','examLayoutPreview','membershipTier','allFeaturesUnlocked','preboardUnlocked','highYieldUnlocked','lectureVideosUnlocked','finalCoachingUnlocked','contentAccess'].some(k=>JSON.stringify(previous[k])!==JSON.stringify(access[k]));if(changed)render();return;}await activate(access);return;}if((previous.allowed||previous.membershipBrowse)&&next.status==='anonymous'){await purge(previous.email);mode='signin';location.hash=authRoute('signin');toast('Your ARC session ended. If you signed in on another saved browser, that browser is now active. Sign in here to continue.');}else if(previous.allowed)await purge(previous.email);}catch(e){if(stamp!==epoch)return;error=e.message;access=previous;toast('Connection interrupted. Your session was not signed out.');}finally{refreshing=false;}if(paint||previous.allowed||previous.status!==access.status)render();}
 async function activate(a){ARCIdle.sync(a);if(!await ARCCloud.activate(a)){render();return false;}try{const unlocked=true;await ensureReviewData();contentError='';if(!await ARCCloud.progress(100,'your review space is ready'))return false;if(unlocked)queueProgressSync(p().id,0);loadFeatureRequests().then(()=>{if(document.querySelector('.access-feature-request'))render();});}catch(e){ARCCloud.stopLoading();contentError=e.message;}render();return !contentError;}
 function contentScreen(){return `<main class="reading panel" style="margin:60px auto"><h1>Review content is unavailable</h1><p>You are still signed in. Your saved account data is separate from this content-loading error.</p><p class="error">${esc(contentError||'Loading review content…')}</p><button class="btn" data-action="access-refresh">Retry content</button><button class="btn secondary" data-action="access-logout">Sign out</button></main>`;}
 async function submit(form,endpoint){
  const button=form.querySelector('.arc-auth-submit');
  if(busy||!button)return;
  const route=location.hash,returnToBundle=route==='#admin/lec-bundles';
  const notice=()=>form.closest('.arc-auth-content')?.querySelector('#access-error');
  busy=true;epoch++;button.disabled=true;error='';
  if(notice())notice().textContent='';
  try{const b=Object.fromEntries(new FormData(form));if(b.firstName)b.firstName=Core.formatName(b.firstName);if(b.surname)b.surname=Core.formatName(b.surname);if(b.confirmPassword!==undefined&&b.password!==b.confirmPassword)throw Error('Passwords do not match.');delete b.confirmPassword;const result=await request(endpoint,b);if(result.membershipBrowse===true||result.paymentPreview===true&&['/api/access/admin-signin','/api/access/membership-signin'].includes(endpoint)){const confirmed=await request('/api/access/me');if(confirmed.membershipBrowse!==true)throw Error('ARC did not retain this sign-in. Allow ARC cookies and try again.');access=confirmed;error='';location.hash='dashboard';render();return;}if(result.allowed){const confirmed=await request('/api/access/me');if(!confirmed.allowed)throw Error('Your browser did not keep the sign-in session. Open ARC directly in your browser, allow this site’s cookies, and sign in again.');access=confirmed;error='';if(typeof ownerRevieweeMode==='function'&&ownerRevieweeMode()){location.hash='areas';render();return;}if(location.hash==='#admin/signin/secret'&&ARCAccess.isAdmin()){location.hash='admin/asset-transfer';return;}await activate(access);if(!returnToBundle||location.hash!=='#admin/lec-bundles')location.hash=ARCAccess.isAdmin()||ARCAccess.membershipTier()?'dashboard':'materials';}else{access=result;error='';render();}}
  catch(e){
   if(location.hash===route){
    error=e.message;
    if(e.code==='device_limit'){
     const support=document.querySelector('[data-device-support-link]');
     if(support)support.hidden=false;
    }
    const active=document.getElementById(form.id);
    const alert=active?.closest('.arc-auth-content')?.querySelector('#access-error');
    if(alert){
     alert.textContent=error;
     const password=active.elements.namedItem('password');
     if(e.status===401&&password){password.value='';password.focus();}
    }else{busy=false;render();}
   }
  }finally{
   busy=false;
   button.disabled=false;
   const active=document.getElementById(form.id);
   const submitButton=active?.querySelector('.arc-auth-submit');
   if(submitButton)submitButton.disabled=false;
   const resend=active?.closest('.arc-auth-content')?.querySelector('[data-action="access-resend"]');
   if(resend)resend.disabled=false;
  }
 }
 async function purge(email){epoch++;access={status:'anonymous',allowed:false};ARCCloud.clear();clearContent();try{const old=JSON.parse(localStorage.getItem(KEY)||'null');if(old?.profiles){old.profiles=old.profiles.filter(x=>x.email?.toLowerCase()!==email?.toLowerCase());if(old.profiles.length){old.active=null;localStorage.setItem(KEY,JSON.stringify(old));}else localStorage.removeItem(KEY);}localStorage.removeItem('arc-engagement-v1');sessionStorage.clear();if(typeof caches!=='undefined')for(const k of await caches.keys())await caches.delete(k);}catch{}render();}
 function requestAccessHTML(feature){const label=({'preboard':'Pre-board Exam','high-yield':'High Yield Topics','lecture-videos':'Lecture Videos','final-coaching':'Final Coaching'})[feature]||feature;const pending=featureRequests.find(x=>x.feature===feature&&x.status==='pending');return `<div class="access-feature-request"><h3>Request ${esc(label)} access</h3>${pending?'<p>Your request is pending admin review.</p>':`<p>Tell the admin about your class before requesting access.</p><form class="access-feature-form" data-feature-request="${esc(feature)}"><label>Full name<input name="fullName" required minlength="3" maxlength="100" autocomplete="name" value="${esc(access.name||'')}"></label><label>School graduated<input name="school" required minlength="2" maxlength="150" value="${esc(access.profile?.school||'')}"></label><label>Class batch name<input name="batchName" required minlength="2" maxlength="100"></label><button class="btn" type="submit">Send request →</button><p role="alert" class="error"></p></form>`}</div>`;}
 async function loadFeatureRequests(){if(!access.allowed)return;try{featureRequests=(await request('/api/access/feature-requests')).items||[];}catch{}}
 async function submitFeatureRequest(form){const button=form.querySelector('button'),errorNode=form.querySelector('[role=alert]');button.disabled=true;errorNode.textContent='';try{await request('/api/access/feature-requests',{feature:form.dataset.featureRequest,...Object.fromEntries(new FormData(form))});await loadFeatureRequests();render();toast('Access request sent to the admin.');}catch(e){errorNode.textContent=e.message;button.disabled=false;}}
 function deleteAccount(){showDialog('Delete your ARC account?',`<p>This permanently deletes your account, exam answers, progress, flashcards and feedback. To continue, enter your password and request a one-time code sent to <strong>${esc(access.email)}</strong>.</p><label class="arc-field">Password<input id="delete-account-password" type="password" autocomplete="current-password"></label><p id="delete-account-status" role="status"></p>`,[{label:'Cancel',secondary:true},{label:'Send deletion code',action:async()=>{const password=document.querySelector('#delete-account-password')?.value;try{const result=await request('/api/access/delete-code',{password});showDialog('Enter the deletion code',`<p>We sent a six-digit code to <strong>${esc(result.email)}</strong>. It expires in 15 minutes. This deletion cannot be undone.</p><label class="arc-field">Verification code<input id="delete-account-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></label><p id="delete-account-status" role="alert"></p>`,[{label:'Cancel',secondary:true},{label:'Delete my account permanently',action:async()=>{const code=document.querySelector('#delete-account-code')?.value;try{const email=access.email;await request('/api/access/delete',{password,code,confirmation:'DELETE'});await purge(email);toast('Your account and saved data were deleted.');}catch(e){toast(e.message);}}}]);}catch(e){toast(e.message);}}}]);}

 async function resetSubmit(form,confirm){if(busy)return;busy=true;error='';form.querySelector('button').disabled=true;try{const b=Object.fromEntries(new FormData(form));if(confirm){if(b.password!==b.confirmPassword)throw Error('Passwords do not match.');delete b.confirmPassword;await request('/api/access/password-reset/confirm',b);resetEmail='';mode='signin';location.hash=authRoute('signin');toast('Password changed. Sign in with your new password.');}else{await request('/api/access/password-reset/request',b);resetEmail=b.email.trim().toLowerCase();mode='reset';location.hash=authRoute('reset-password');toast('If the account is active, a reset code was sent. Check your inbox and Spam folder.');}render();}catch(e){error=e.message;render();}finally{busy=false;const button=document.querySelector('#access-reset-request button, #access-reset-confirm button');if(button)button.disabled=false;}}
 function bind(){
 const support=document.querySelector('[data-device-support-link]');
 if(support)void request('/api/access/device-support').then(()=>{if(support.isConnected)support.hidden=false;}).catch(()=>{});
 const setup=document.getElementById('access-initial-admin');if(setup)setup.onsubmit=e=>{e.preventDefault();submitSetup(setup);};for(const [id,confirm] of [['access-reset-request',false],['access-reset-confirm',true]]){const f=document.getElementById(id);if(f)f.onsubmit=e=>{e.preventDefault();resetSubmit(f,confirm);};}for(const [id,path]of [['access-request','request'],['access-verify','verify']]){const f=document.getElementById(id);if(f)f.onsubmit=e=>{e.preventDefault();submit(f,'/api/access/'+(path==='request'&&location.hash==='#admin/signin/secret'?'admin-signin':path==='request'&&memberEntry()?'membership-signin':path));};}}
 async function action(action){try{if(action==='access-device-support'){openArcSupportConversation('Message the ARC administrator',()=>request('/api/access/device-support'),message=>request('/api/access/device-support',{message}));return;}if(action==='access-delete'){deleteAccount();return;}if(action==='access-forgot'){mode='forgot';error='';location.hash=authRoute('forgot-password');render();return;}if(action==='access-register'||action==='access-signin'){mode=action==='access-register'?'register':'signin';error='';location.hash=authRoute(mode);if(location.hash==='#'+authRoute(mode))render();return;}if(action==='access-refresh')await refresh();if(action==='access-logout'){if(ARCCloud.ready()&&!await ARCCloud.flush()){toast('Your changes have not been saved online. Reconnect and retry before signing out.');return;}const farewell=window.ARCCompanion?.farewell?.();await request('/api/access/logout',{});await purge(access.email);location.hash='signin';if(farewell)toast(farewell,15000);return true;}if(action==='access-resend'){const d=await request('/api/access/resend',{});toast(d.message);await refresh();}}catch(e){error=e.message;render();}}
 async function idleHome(email=access.email,notify=false){
  if(notify)ARCIdle.broadcastExpired();
  mode='signin';error='';contentError='';
  history.replaceState(null,'','#home-top');
  await purge(email);
  toast('Signed out after two hours of inactivity. Sign in to continue.');
 }
 async function begin(){await refresh();}
 async function saveProfile(values){access=await request('/api/access/profile',values);p().name=access.name;save();render();toast('Profile updated.');}
 return {begin,examLayoutPreview:()=>(access.allowed===true||access.membershipBrowse===true)&&access.examLayoutPreview===true,membershipTier:()=>access.membershipTier||null,membershipBrowse:()=>access.membershipBrowse===true,membershipName:()=>access.membershipBrowse===true?access.name||'ARC reviewee':'',idleHome,saveProfile,html,page,bind,refresh,action,requestAccessHTML,loadFeatureRequests,submitFeatureRequest,contentScreen,purge,setMode:(value)=>{mode=value==='register'?'register':value==='forgot-password'?'forgot':value==='reset-password'?'reset':value==='setup-admin'?'setup-admin':value==='verify-email'?'verify-email':'signin';},profile:()=>access.profile||{},registeredAt:()=>access.registeredAt,sessionStarted:()=>access.sessionExpiresAt?Math.max(0,access.sessionExpiresAt-604800)*1000:0,checking:()=>access.status==='checking',checkingScreen:()=>ARCLoader.signInPage(error||'checking your saved sign-in…'),allowed:()=>access.allowed,email:()=>access.email,allFeaturesUnlocked:()=>access.allowed&&(access.allFeaturesUnlocked===true||typeof ARCControls!=='undefined'&&ARCControls.config().globalUnlock===true),featureDenied:(feature)=>access.contentAccess?.features?.[feature]===false&&!access.isAdmin&&!access.allFeaturesUnlocked&&!ARCControls.config().globalUnlock&&!(feature==='high-yield'?access.highYieldUnlocked||ARCControls.config().highYieldGlobalUnlock:access.preboardUnlocked||ARCControls.config().preboardGlobalUnlock),featureUnlocked:(feature)=>access.allowed&&(feature==='preboard'?(access.preboardUnlocked===true||ARCControls.config().preboardGlobalUnlock===true):feature==='high-yield'&&(access.highYieldUnlocked===true||ARCControls.config().highYieldGlobalUnlock===true)),videoUnlocked:()=>access.allowed,isAdmin:()=>access.allowed===true&&access.isAdmin===true};
})();
const ARCApprovals=(()=>{
 let request,paint,items=[],progressBatches=[],page=1,more=false,error='',loading=false,loaded=false,email=null,mail={configured:false,sender:''},setup=null,progressOpen=false,signupOrder='desc',attentionSnapshot=null,expandedAccount='',checkingPresence=false,accountsRequested=false;
 function initialize(r,p){request=r;paint=p;}
 function onlineExpiry(lastSeen,observedAt){return lastSeen&&observedAt?Date.now()+Math.max(0,Math.min(90,lastSeen+90-observedAt))*1000:0;}
 async function load(next=page){if(loading)return;const onAccounts=location.hash==='#admin/access';if(onAccounts)accountsRequested=true;loading=true;error='';paint();try{const [d,m,b]=await Promise.all([request('/api/admin/access?page='+next+'&order='+signupOrder+(onAccounts?'&view=accounts':'')),request('/api/admin/access/mail'),request('/api/admin/progress-import/batches')]);mail=m;items=d.items.map(a=>({...a,onlineUntil:onlineExpiry(a.last_seen,d.observedAt)}));attentionSnapshot=d.attentionSnapshot||null;progressBatches=b.items||[];page=d.page;more=d.hasMore;loaded=true;}catch(e){error=e.message;loaded=true;}finally{loading=false;paint();}}
 function emailActions(){return `<a class="btn" href="mailto:${encodeURIComponent(email.to)}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.text)}">Open email app</a><button class="btn secondary" data-action="approval-copy">Copy formatted email</button><button class="btn secondary" data-action="approval-download">Download email draft</button>`+`<button class="textbtn" data-action="approval-close">Close preview</button>`;}
 function reminderHTML(){return `<details class="panel gmail-setup"><summary><strong>ARC review reminder</strong></summary><form id="arc-reminder-mail" class="gmail-private"><label>ARC account email<input name="to" type="email" autocomplete="email" required></label><div class="actions"><button class="btn secondary" type="submit" value="preview">Preview reminder</button><button class="btn" type="submit" value="send">Send reminder</button></div><p role="status"></p><iframe hidden title="ARC reminder preview" sandbox="" style="border:0;width:100%;height:580px"></iframe></form></details>`;}
 function mailHTML(){return `<details class="panel gmail-setup"><summary><strong>Gmail sending · ${mail.configured?'Connected':'Setup required'}</strong><span>${esc(mail.sender)}</span></summary><p>Once connected, admin approval and new-code requests send verification emails using the connected Gmail sender.</p><ol><li>Sign into that Google account and open <a href="https://script.google.com/" target="_blank" rel="noopener">Google Apps Script</a>. Create a new project.</li><li>Prepare the setup below. Copy the relay script into the project. In Project Settings → Script properties, add <strong>ARC_RELAY_SECRET</strong> with your private setup key.</li><li>Deploy → New deployment → Web app. Choose <strong>Execute as: Me</strong> and <strong>Who has access: Anyone</strong>. Authorize Google’s email permission using the selected sender account. The private signature controls which requests can send.</li><li>Paste the deployment URL ending in <strong>/exec</strong> below and connect. ARC checks the sender account before enabling automatic sending.</li></ol><button class="btn secondary" data-action="approval-mail-prepare">${setup?'Refresh setup instructions':'Prepare Gmail setup'}</button>${setup?`<div class="gmail-private"><p class="fine">Private setup key. Copy only into your Google project’s script properties.</p><input id="gmail-secret" aria-label="Private Gmail relay setup key" type="password" readonly value="${esc(setup.secret)}" autocomplete="off"><div class="actions"><button class="btn secondary" data-action="approval-mail-key">Copy setup key</button><button class="btn secondary" data-action="approval-mail-script">Copy relay script</button></div></div>`:''}<form id="gmail-configure"><div class="field"><label for="gmail-url">Google web app deployment URL</label><input id="gmail-url" name="url" type="url" required placeholder="https://script.google.com/macros/s/…/exec" value="${esc(mail.url||'')}"></div><button class="btn" type="submit">Check account & connect Gmail</button><p id="gmail-message" role="status"></p></form><p class="fine">No email is sent during this connection check.</p><p><strong>Announcement email:</strong> Save the current relay script in the same Apps Script project, then run <code>enableArcAnnouncementEmail</code> once as the selected sender account and approve Google’s permissions. Keep the existing setup key. This turns on email for new announcements; it does not resend past announcements.</p></details>`;}
 function approvalRowDot(account){
  const needsAccount=account.status==='pending'&&Boolean(account.activated_at);
  const needsSection=account.status==='approved'&&Array.isArray(account.requests)&&account.requests.some(r=>r.status==='pending');
  const label=needsAccount?'Awaiting account approval':needsSection?'Awaiting section access approval':'';
  return label?`<span class="admin-account-approval" role="img" aria-label="${label}" title="${label}"></span>`:'';
 }
 function combinedHTML(){if(!loading&&(!loaded||location.hash==='#admin/access'&&!accountsRequested))queueMicrotask(()=>load());return `<main id="main" class="admin-main"><div class="title-row"><div><div class="eyebrow">ACCESS MANAGEMENT</div><h1>Accounts. Email. Access.</h1><p>New accounts receive a 15-minute email verification code. Verified accounts remain pending until you approve them, then an activation email is sent. Deleting an account permanently removes its profile, sessions, exam records and feedback.</p></div><div class="actions"><button class="btn secondary" data-action="approval-device-inbox">Device support inbox</button><button class="btn secondary" data-action="approval-refresh">Refresh</button></div></div><p class="error" role="alert">${esc(error)}</p><details class="panel access-collapsible" id="account-data-import" ${progressOpen?'open':''}><summary><span class="eyebrow">ACCOUNT DATA IMPORT</span><strong>Import completed exams and progress</strong></summary><p>Upload a JSON file containing your already answered questions, selected choices and answer keys. This adds completed attempts to a verified ARC account without overwriting current work.</p><p><a class="textbtn" href="/api/admin/progress-import/sample" download="arc-progress-sample.json">Download sample JSON ↓</a></p><form id="progress-import-form"><label class="arc-field">Completed-exams JSON<input type="file" name="file" accept=".json,application/json" required></label><button class="btn secondary" type="submit">Preview import</button><p id="progress-import-message" role="status"></p></form><button class="btn dark" id="progress-import-confirm" type="button" hidden>Import to verified account</button><h3>Uploaded progress</h3><div class="list">${progressBatches.map(b=>`<div class="list-item"><div><strong>${esc(b.name)}</strong><br><small>${esc(b.email)} · ${b.exams} exam(s), ${b.questions} questions · ${esc(b.batchId)}</small></div><button class="textbtn danger" data-action="approval-progress-delete" data-batch="${esc(b.batchId)}" data-email="${esc(b.email)}">Delete upload</button></div>`).join('')||'<p class="small muted">No uploaded progress yet.</p>'}</div></details>${ARCControls.adminHTML()}${ARCBundles.html()}${reminderHTML()}${mailHTML()}${email?`<section class="panel approval-email"><div class="eyebrow">${email.delivery==='draft'?'EMAIL DRAFT · NOT SENT':'EMAIL DELIVERY NOT CONFIRMED'}</div><h2>Approval email.</h2><p><strong>To:</strong> ${esc(email.to)}<br><strong>Subject:</strong> ${esc(email.subject)}</p><p class="small">${esc(email.mailMessage||'')} ${email.expiresAt?`Code expires at ${esc(new Date(email.expiresAt*1000).toLocaleTimeString())}. Generating another code invalidates this one.`:'The account is active. The reviewee can now sign in.'}</p><div class="actions">${emailActions()}</div><iframe id="approval-preview" title="Approval email preview" sandbox="" referrerpolicy="no-referrer"></iframe></section>`:''}<section class="panel"><div class="access-sort"><label for="access-signup-order">Sign-up time</label><select id="access-signup-order" aria-label="Sort accounts by sign-up time"><option value="desc" ${signupOrder==='desc'?'selected':''}>Newest first</option><option value="asc" ${signupOrder==='asc'?'selected':''}>Oldest first</option></select></div><div class="table-wrap admin-card-list"><table class="admin-progress-table admin-cards admin-account-list" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Name / email</th><th role="columnheader" scope="col">Signed up (PH time)</th><th role="columnheader" scope="col">Status</th><th role="columnheader" scope="col">Action</th></tr></thead><tbody role="rowgroup">${items.map(a=>`<tr role="row" data-account-row="${esc(a.id)}"${expandedAccount===a.id?' class="account-expanded"':''}><td role="cell" class="admin-account-name-cell"><span class="admin-account-desktop-ident"><strong>${esc(a.name)}</strong>${approvalRowDot(a)}<br>${esc(a.email)}</span><button class="admin-account-toggle" type="button" aria-expanded="${expandedAccount===a.id}" aria-controls="account-email-${esc(a.id)} account-registered-${esc(a.id)} account-status-${esc(a.id)} account-actions-${esc(a.id)}"><span>${esc(a.name)}</span>${approvalRowDot(a)}<span class="admin-account-online" data-account-presence="${esc(a.id)}" role="img" aria-label="Online" title="Active in the last 90 seconds"${a.onlineUntil>Date.now()?'':' hidden'}></span><span class="admin-account-chevron" aria-hidden="true"></span></button><small id="account-email-${esc(a.id)}" class="admin-account-mobile-email">${esc(a.email)}</small></td><td role="cell" id="account-registered-${esc(a.id)}" class="nowrap" data-label="Signed up · PH time">${a.requested_at?esc(new Date(a.requested_at*1000).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})):'—'}</td><td role="cell" id="account-status-${esc(a.id)}" data-label="Status"><span class="tag">${esc(a.status)}</span>${!a.activated_at?'<small>Email verification pending</small>':'<small>Email verified</small>'}${a.browser_controls&&a.activated_at&&a.status==='approved'?`<small>Approved browsers (${a.browser_count??0}/2): ${esc(a.browser_label||'Not registered yet')}${a.browser_registered_at?' · '+esc(new Date(a.browser_registered_at*1000).toLocaleDateString('en-PH',{timeZone:'Asia/Manila'})):''}</small>`:''}${a.status==='pending'?`<small>Verification email: ${esc(a.mail_state||'not sent')}</small>`:''}</td><td role="cell" id="account-actions-${esc(a.id)}"><div class="actions account-actions">${a.browser_controls&&a.activated_at&&a.status==='approved'?`<button class="btn secondary" data-action="approval-browser-control" data-command="logout-sessions" data-id="${esc(a.id)}">Log out now</button>${a.browser_registered_at?`<button class="btn secondary" data-action="approval-browser-control" data-command="reset-browser" data-id="${esc(a.id)}">Reset approved browsers</button>`:''}`:''}${a.status!=='approved'?`<button class="btn" aria-label="Approve account and send activation email" data-action="approval-approve" data-id="${a.id}" ${!a.activated_at?'disabled title="Email verification required"':''}>Approve</button>`:'<span class="tag">Active</span>'}<button class="btn secondary" data-content-account="${a.id}">Section access</button>${(a.requests||[]).length?`<div class="account-feature-requests"><strong>Access requests</strong>${a.requests.map(q=>`<div><span class="access-triangle locked" aria-hidden="true"></span><b>${esc(({'preboard':'Pre-board Exam','high-yield':'High Yield Topics','lecture-videos':'Lecture Videos','final-coaching':'Final Coaching'})[q.feature]||q.feature)}</b><small>${esc(q.full_name)} · ${esc(q.school)} · ${esc(q.batch_name)}</small><button class="textbtn" data-action="approval-feature-request" data-command="grant" data-id="${a.id}" data-request="${q.id}">Grant request</button><button class="textbtn danger" data-action="approval-feature-request" data-command="reject" data-id="${a.id}" data-request="${q.id}">Reject</button></div>`).join('')}</div>`:''}<button class="textbtn danger" data-action="approval-delete" data-id="${a.id}">Delete</button>${a.status!=='rejected'?`<button class="textbtn" data-action="approval-${a.status==='approved'?'revoke':'reject'}" data-id="${a.id}">${a.status==='approved'?'Revoke':'Reject'}</button>`:''}</div></td></tr>`).join('')||'<tr role="row"><td role="cell" colspan="4">'+(loading?'Loading…':'No access requests yet.')+'</td></tr>'}</tbody></table></div></section><div class="admin-pagination"><button class="btn secondary" data-action="approval-prev" ${page<=1?'disabled':''}>Previous</button><span>Page ${page}</span><button class="btn secondary" data-action="approval-next" ${!more?'disabled':''}>Next</button></div></main>`;}
 function html(){
  const template=document.createElement('template');
  template.innerHTML=combinedHTML();
  const main=template.content.querySelector('main');
  const sections={
   imports:['Progress imports','#account-data-import'],
   settings:['Site settings','.site-controls-admin'],
   materials:['PDF materials','.pdf-admin'],
   content:['Content uploads','#content-management'],
   reminders:['Review reminders','.gmail-setup:has(#arc-reminder-mail)'],
   email:['Gmail relay','.gmail-setup:not(:has(#arc-reminder-mail))']
  };
  const section=sections[location.hash.split('/')[1]];
  if(section){
   const selected=main.querySelector(section[1]);
   main.replaceChildren();
   const title=document.createElement('h1');title.textContent=section[0];main.append(title);
   if(selected)main.append(selected);
  }else{
   Object.values(sections).forEach(([,selector])=>main.querySelector(selector)?.remove());
  }
  if(location.hash==='#admin/access'){
   const host=document.createElement('div');host.setAttribute('data-owner-login-once','');
   main.querySelector('.title-row')?.after(host);
  }
  // Render administrative groups as visible sections so forms never nest in disclosures.
  for(const detail of [...main.querySelectorAll('details')].reverse()){
   const block=document.createElement('section');
   for(const attr of detail.attributes)if(attr.name!=='open')block.setAttribute(attr.name,attr.value);
   const summary=detail.querySelector(':scope > summary');
   if(summary){const heading=document.createElement('h2');heading.append(...summary.childNodes);summary.replaceWith(heading);}
   block.append(...detail.childNodes);detail.replaceWith(block);
  }
  return main.outerHTML;
 }
 function bindAccountList(){
  const list=document.querySelector('.admin-account-list');
  if(!list)return;
  list.onclick=e=>{
   const trigger=e.target.closest('.admin-account-toggle');
   if(!trigger||!list.contains(trigger))return;
   const row=trigger.closest('[data-account-row]'),key=row.dataset.accountRow;
   expandedAccount=expandedAccount===key?'':key;
   for(const entry of list.querySelectorAll('[data-account-row]')){
    const open=entry.dataset.accountRow===expandedAccount;
    entry.classList.toggle('account-expanded',open);
    entry.querySelector('.admin-account-toggle').setAttribute('aria-expanded',String(open));
   }
  };
 }
 async function refreshAccountPresence(){
  if(checkingPresence||document.hidden||location.hash!=='#admin/access'||!ARCAccess.isAdmin()||
     !matchMedia('(max-width: 767px)').matches)return;
  const ids=new Set([...document.querySelectorAll('[data-account-presence]')].map(dot=>dot.dataset.accountPresence));
  if(!ids.size)return;
  checkingPresence=true;
  try{
   const data=await request('/api/admin/access/presence?ids='+encodeURIComponent([...ids].join(',')));
   if(location.hash!=='#admin/access'||!ARCAccess.isAdmin())return;
   const online=new Map((data.online||[]).map(x=>[x.id,onlineExpiry(x.last_seen,data.observedAt)]));
   for(const account of items)if(ids.has(account.id))account.onlineUntil=online.get(account.id)||0;
   paintAccountPresence();
  }catch{}finally{checkingPresence=false;}
 }
 function paintAccountPresence(){
  if(location.hash!=='#admin/access'||document.hidden)return;
  const current=new Map(items.map(a=>[a.id,a.onlineUntil]));
  for(const dot of document.querySelectorAll('[data-account-presence]'))dot.hidden=!(current.get(dot.dataset.accountPresence)>Date.now());
 }
 setInterval(paintAccountPresence,5_000);
 setInterval(refreshAccountPresence,8_000);
 window.addEventListener('arc-presence-confirmed',refreshAccountPresence);
 window.addEventListener('focus',refreshAccountPresence);
 function reviewAccountsSnapshot(){
  if(location.hash==='#admin/access'&&!loading&&loaded&&attentionSnapshot&&
     (attentionSnapshot.length===0||ARCAttention.markAccountsSeen(attentionSnapshot)))attentionSnapshot=null;
 }
 window.addEventListener('hashchange',()=>{
  if(location.hash!=='#admin/access'){accountsRequested=false;return;}
  if(loaded&&ARCAccess.isAdmin()&&!accountsRequested)void load(1);
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){reviewAccountsSnapshot();void refreshAccountPresence();}});
 async function bindOwnerLoginOnce(){
  const host=document.querySelector('[data-owner-login-once]');
  if(!host||host.dataset.bound)return;
  host.dataset.bound='1';
  const path='/api/admin/access/owner-login-once';
  try{
   const result=await request(path);
   if(!host.isConnected||!result.available)return;
   host.innerHTML='<details class="panel gmail-setup"><summary><strong>Change admin sign-in (one time)</strong></summary>'+
    '<p>Change your sign-in email and password here. Your verified recovery email stays the same. Saving signs you out everywhere and removes this form.</p>'+
    '<form class="gmail-private"><fieldset><label>New sign-in email<input name="username" type="email" autocomplete="username" maxlength="254" required></label>'+
    '<label>Current password<input name="currentPassword" type="password" autocomplete="current-password" maxlength="128" required></label>'+
    '<label>New password<input name="newPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label>'+
    '<label>Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label>'+
    '<button class="btn" type="submit">Save and sign out</button></fieldset><p role="status"></p></form></details>';
   const form=host.querySelector('form'),fields=form.querySelector('fieldset'),status=form.querySelector('[role="status"]');
   form.onsubmit=async e=>{
    e.preventDefault();if(fields.disabled)return;
    const values=Object.fromEntries(new FormData(form));
    if(values.newPassword!==values.confirmPassword){status.textContent='Passwords do not match.';return;}
    fields.disabled=true;status.textContent='Saving…';
    try{
     if(typeof ARCCloud!=='undefined'&&ARCCloud.ready()&&!await ARCCloud.flush())throw Error('Unsaved progress could not sync. Reconnect and try again.');
     const saved=await request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
     if(!saved.changed)throw Error('The change could not be confirmed. Reload Admin before trying again.');
     form.reset();host.replaceChildren();
     location.hash='admin/signin/secret';location.reload();
    }catch(error){fields.disabled=false;status.textContent=error.message;if(error.status===410)host.replaceChildren();}
   };
  }catch(error){
   if(host.isConnected&&error.status!==401)host.textContent='The one-time sign-in form could not load. Reload Admin to retry.';
  }
 }
 function bind(){ARCControls.bindAdmin();ARCMaterials.bindAdmin();ARCBundles.bind();
  if(location.hash==='#admin/access'){reviewAccountsSnapshot();bindAccountList();void bindOwnerLoginOnce();}

  const reminder=document.getElementById('arc-reminder-mail');
  if(reminder)reminder.onsubmit=async event=>{
   event.preventDefault();
   const preview=event.submitter?.value!=='send',to=reminder.elements.to.value.trim();
   const status=reminder.querySelector('[role=status]'),frame=reminder.querySelector('iframe'),buttons=reminder.querySelectorAll('button');
   buttons.forEach(button=>button.disabled=true);
   status.textContent=preview?'Loading preview…':'Sending reminder…';
   try{
    const result=await request('/api/admin/access/mail/reminder',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,preview})});
    if(preview){frame.srcdoc=result.html;frame.hidden=false;status.textContent='';}
    else{status.textContent='Reminder sent to '+result.to+'.';}
   }catch(error){status.textContent=error.message;}
   finally{buttons.forEach(button=>button.disabled=false);}
  };
 const progress=document.getElementById('account-data-import');if(progress)progress.ontoggle=()=>{progressOpen=progress.open;};const order=document.getElementById('access-signup-order');if(order)order.onchange=()=>{signupOrder=order.value;load(1);};const importer=document.getElementById('progress-import-form');if(importer){const status=importer.querySelector('#progress-import-message'),confirm=document.getElementById('progress-import-confirm');let source='';importer.onsubmit=async e=>{e.preventDefault();confirm.hidden=true;const file=importer.elements.file.files[0];if(!file)return;if(file.size>1024*1024){status.textContent='JSON file exceeds 1 MB.';return;}try{source=await file.text();const payload=JSON.parse(source);if(payload.version!==1||!payload.batchId||!payload.name||!payload.email||!Array.isArray(payload.exams)||!payload.exams.length)throw Error('The JSON needs version 1, batchId, name, email and an exams list.');let count=0;for(const exam of payload.exams){if(!exam.subjectId||!Array.isArray(exam.questions)||!exam.questions.length||exam.questions.length>100)throw Error('Each exam needs a subjectId and 1 to 100 questions.');for(const q of exam.questions){if(!q.prompt||!Array.isArray(q.choices)||q.choices.length!==4||!['A','B','C','D'].includes(String(q.selected).toUpperCase())||!['A','B','C','D'].includes(String(q.correct).toUpperCase()))throw Error('Each question needs a prompt, four choices, and selected/correct letters A–D.');count++;}}if(count>500)throw Error('Use batches of up to 500 questions.');status.textContent=`File ready for ${payload.email}: ${payload.exams.length} completed exam(s), ${count} answered questions. The server will check the account and match exact questions when you import.`;confirm.hidden=false;}catch(err){status.textContent=err.message;}};confirm.onclick=async()=>{confirm.disabled=true;try{const payload=JSON.parse(source);delete payload.preview;const r=await request('/api/admin/progress-import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});status.textContent=`Imported ${r.exams} completed exams and ${r.questions} answers to ${r.account}.`;confirm.hidden=true;load();}catch(err){status.textContent=err.message;confirm.disabled=false;}};}const configure=document.getElementById('gmail-configure');if(configure)configure.onsubmit=async e=>{e.preventDefault();const button=configure.querySelector('button'),status=document.getElementById('gmail-message');button.disabled=true;status.textContent='Checking the Gmail sender…';try{mail=await request('/api/admin/access/mail/configure',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:configure.elements.url.value.trim()})});toast('Gmail connected. Verification emails will send automatically.');paint();}catch(e){status.textContent=e.message;button.disabled=false;}};const f=document.getElementById('approval-preview');if(f&&email)f.srcdoc=email.html;}
 async function openDeviceInbox(){
  const path='/api/admin/access/device-support';
  const {threads=[]}=await request(path);
  showDialog('Device support inbox',`<div class="arc-support-messages" data-device-inbox>${threads.length?threads.map(t=>`<p><button type="button" class="btn secondary" data-device-thread="${esc(t.id)}">${esc(t.name)} · ${esc(t.email)}${t.last_sender==='reviewee'?' · Awaiting reply':''}</button></p>`).join(''):'<p>No messages yet.</p>'}</div>`,[{label:'Close',secondary:true}]);
  for(const btn of document.querySelectorAll('[data-device-thread]'))btn.onclick=()=>{
   document.getElementById('dialog').close();
   const t=threads.find(x=>x.id===btn.dataset.deviceThread);if(!t)return;
   const thread=path+'/'+encodeURIComponent(t.id);
   openArcSupportConversation(t.name,()=>request(thread),message=>request(thread,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})}),true);
  };
 }
 async function action(a,el){try{
  if(a==='approval-device-inbox'){await openDeviceInbox();return;}
  if(a==='approval-browser-control'){
   const row=items.find(x=>x.id===el?.dataset.id),command=el?.dataset.command;
   if(!row||!['logout-sessions','reset-browser'].includes(command))return;
   const reset=command==='reset-browser';
   showDialog(reset?'Reset approved browsers?':'Log out this reviewee?',`<p><strong>${esc(row.name)}</strong> will be signed out. ${reset?'Their next two valid browser sign-ins can register again.':'They can sign in again from either approved browser.'} This does not change membership or saved progress.</p>`,[{label:'Cancel',secondary:true},{label:reset?'Reset browsers':'Log out now',action:async()=>{try{
    await request('/api/admin/access/'+encodeURIComponent(row.id)+'/'+command,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    toast(reset?'Browsers reset and reviewee signed out.':'Reviewee signed out.');await load();
   }catch(e){toast(e.message);}}}]);return;
  }
  if(a==='approval-feature-request'){const row=items.find(x=>x.id===el?.dataset.id),q=row?.requests?.find(x=>x.id===el.dataset.request),command=el?.dataset.command;if(!q||!['grant','reject'].includes(command))return;await request('/api/admin/access/'+row.id+'/feature-request/'+q.id+'/'+command,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});await load();return;}if(a==='approval-feature-unlock'){const row=items.find(x=>x.id===el?.dataset.id),feature=el?.dataset.feature;if(!row||!['preboard','high-yield'].includes(feature))return;const flag=feature==='preboard'?'preboard_unlocked':'high_yield_unlocked';await request('/api/admin/access/'+row.id+'/feature-unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:row.revision,feature,unlocked:!row[flag]})});await load();return;}if(a==='approval-video-unlock'){const row=items.find(x=>x.id===el?.dataset.id),feature=el?.dataset.feature;if(!row||!['lecture-videos','final-coaching'].includes(feature))return;const flag=feature==='lecture-videos'?'lecture_videos_unlocked':'final_coaching_unlocked';await request('/api/admin/access/'+row.id+'/video-unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:row.revision,feature,unlocked:!row[flag]})});await load();return;}if(a==='approval-unlock'){const row=items.find(x=>x.id===el?.dataset.id);if(!row)return;await request('/api/admin/access/'+row.id+'/unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:row.revision,unlocked:!row.all_features_unlocked})});await load();return;}if(a==='approval-progress-delete'){const batch=progressBatches.find(x=>x.batchId===el?.dataset.batch&&x.email===el?.dataset.email);if(!batch)return;showDialog('Delete this progress upload?',`<p>${esc(batch.name)} · ${esc(batch.email)}</p><p>${esc(batch.batchId)} · ${batch.exams} completed exams and ${batch.questions} questions. This removes this upload and its missed-question reinforcement records. Other account progress stays saved.</p>`,[{label:'Cancel',secondary:true},{label:'Delete upload',action:async()=>{try{await request('/api/admin/progress-import/'+encodeURIComponent(batch.batchId)+'?email='+encodeURIComponent(batch.email),{method:'DELETE'});toast('Progress upload deleted.');await load();}catch(e){error=e.message;paint();}}}]);return;}if(a==='approval-mail-prepare'){setup=await request('/api/admin/access/mail/prepare',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});paint();document.querySelector('.gmail-setup').open=true;return;}if(a==='approval-mail-key'){await navigator.clipboard.writeText(setup.secret);toast('Private setup key copied.');return;}if(a==='approval-mail-script'){await navigator.clipboard.writeText(setup.script);toast('Google relay script copied.');return;}if(a==='approval-refresh')return load();if(a==='approval-prev')return load(page-1);if(a==='approval-next')return load(page+1);if(a==='approval-close'){email=null;paint();return;}if(a==='approval-copy'){await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([email.html],{type:'text/html'}),'text/plain':new Blob([email.text],{type:'text/plain'})})]);toast('Email copied. Paste it into your email app and send.');return;}if(a==='approval-download'){const url=URL.createObjectURL(new Blob([email.eml],{type:'message/rfc822'}));const link=document.createElement('a');link.href=url;link.download='ARC-approval.eml';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}const row=items.find(x=>x.id===el?.dataset.id);if(!row)return;const command=a.slice(9);const perform=async()=>{el.disabled=true;try{const d=await request('/api/admin/access/'+row.id+'/'+command,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:row.revision})});email=d.delivery&&d.delivery!=='sent'?d:null;await load();}catch(e){error=e.message;paint();}};if(command==='delete'||command==='revoke'||command==='reject'){showDialog(command==='delete'?'Permanently delete account?':command==='revoke'?'Revoke access?':'Reject request?',`<p>${esc(row.name)}<br>${esc(row.email)}</p><p>${command==='delete'?'Permanently delete this account and all its saved answers, progress, sessions and feedback. This cannot be undone.':'Access will remain locked until a new approval and code verification.'}</p>`,[{label:'Cancel',secondary:true},{label:command==='delete'?'Delete request':command==='revoke'?'Revoke':'Reject',action:perform}]);}else await perform();}catch(e){error=e.message||'Unable to complete this action.';paint();}}
 return {setup:initialize,html,bind,action,clear:()=>{items=[];email=null;setup=null;loaded=false;error='';attentionSnapshot=null;expandedAccount='';accountsRequested=false;}};
})();
