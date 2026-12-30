import { auth, db, firebaseConfigured } from "./firebase.js";\nimport { lockBodyScroll, unlockBodyScroll } from "./overlay.js";
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, writeBatch, query, where, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const groups = ["A+","A-","B+","B-","AB+","AB-","O+","O-"];
const JAMALPUR_UPAZILAS = ["জামালপুর সদর","মেলান্দহ","মাদারগঞ্জ","সরিষাবাড়ী","ইসলামপুর","দেওয়ানগঞ্জ","বকশীগঞ্জ"];
let currentUser=null, profile=null, language=localStorage.getItem("roktojp-language")==="en"?"en":"bn", currentSiteContent=null;
const toast = msg => { const t=$("#toast"); t.textContent=msg; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),3200); };
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl = (value, allowRelative=true) => { const v=String(value??"").trim(); if(/^https?:\/\//i.test(v)) return v; if(allowRelative && /^\/(?!\/)/.test(v)) return v; return ""; };
const modal = html => { $("#modalContent").innerHTML=html; $("#modalBackdrop").classList.remove("hidden"); };
const closeModal=()=>$("#modalBackdrop").classList.add("hidden");
if($("#modalClose")) $("#modalClose").onclick=closeModal;
if ($("#modalBackdrop")) {
  $("#modalBackdrop").addEventListener("click", event => {
    if (event.target.id === "modalBackdrop") closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("#modalBackdrop").classList.contains("hidden")) {
      closeModal();
    }
  });
}
if ($("#menuToggle")) {
  $("#menuToggle").onclick = () => {
    const nav = $("#mainNav");
    const opening = !nav?.classList.contains("open");
    nav?.classList.toggle("open", opening);
    if (opening) lockBodyScroll("mobile-navigation");
    else unlockBodyScroll("mobile-navigation");
  };
  $("#mainNav")?.addEventListener("click", event => {
    if (event.target.closest("a, button")) {
      $("#mainNav").classList.remove("open");
      unlockBodyScroll("mobile-navigation");
    }
  });
}
if(window.lucide) lucide.createIcons();
if($("#bloodGroups")) {
  $("#bloodGroups").innerHTML=groups.map(g=>`<button class="blood-type" data-group="${g}">${g}</button>`).join("");
  $("#bloodGroups").addEventListener("click",e=>{const b=e.target.closest("[data-group]");if(b)openDonors(b.dataset.group)});
}
if($("#heroFind")) $("#heroFind").onclick=()=>openDonors();
if($("#heroJoin")) $("#heroJoin").onclick=showRegister;
if($("#requestBtn")) $("#requestBtn").onclick=showRequest;
if($("#openDonorSearch")) $("#openDonorSearch").onclick=()=>openDonors();
if($("#loginNav")) $("#loginNav").onclick=showLogin;
if($("#registerNav")) $("#registerNav").onclick=showRegister;
if($("#dashboardNav")) $("#dashboardNav").onclick=()=>location.href="index.html#dashboard";
if($("#logoutNav")) $("#logoutNav").onclick=async()=>{await signOut(auth);toast("লগআউট সম্পন্ন হয়েছে");};
if($("#languageToggle")) {
  $("#languageToggle").textContent=language==="bn"?"EN":"বাংলা";
  $("#languageToggle").onclick=()=>{language=language==="bn"?"en":"bn";localStorage.setItem("roktojp-language",language);$("#languageToggle").textContent=language==="bn"?"EN":"বাংলা";if(currentSiteContent)applySiteContent(currentSiteContent);toast(language==="en"?"English content shown where provided.":"বাংলা কনটেন্ট দেখানো হচ্ছে।");};
}
if($("#contactForm")) $("#contactForm").onsubmit=async e=>{e.preventDefault();if(!ready())return;const f=new FormData(e.target);try{await addDoc(collection(db,"contactMessages"),{name:f.get("name"),email:f.get("email"),message:f.get("message"),createdAt:serverTimestamp(),status:"new"});e.target.reset();if($("#contactMessage"))$("#contactMessage").textContent="বার্তা পাঠানো হয়েছে।";}catch(err){toast(errorText(err));}};
function ready(){if(!firebaseConfigured){toast("প্রথমে js/firebase.js ফাইলে Firebase config যোগ করুন।");return false;}return true;}
function errorText(e){
  const messages={
    "auth/email-already-in-use":"এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করুন।",
    "auth/invalid-credential":"ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
    "auth/invalid-email":"সঠিক ইমেইল ঠিকানা লিখুন।",
    "auth/weak-password":"কমপক্ষে ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/user-disabled":"এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।",
    "auth/too-many-requests":"অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "auth/network-request-failed":"ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।",
    "auth/unauthorized-domain":"Firebase Authentication-এর Authorized domains-এ এই Vercel domain যোগ করুন।",
    "permission-denied":"Firestore permission denied। Firebase Console-এ Firestore Rules প্রকাশ করুন।",
    "unavailable":"Firebase সার্ভার এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।"
  };
  return messages[e?.code] || e?.message || "কিছু সমস্যা হয়েছে। Browser Console দেখুন।";
}
function showLogin(){modal(`<h2>সদস্য লগইন</h2><form id="loginForm"><label>ইমেইল<input name="email" type="email" required></label><label>পাসওয়ার্ড<input name="password" type="password" required></label><button type="submit" class="btn btn-primary">লগইন</button><button type="button" class="btn btn-light" id="forgot">পাসওয়ার্ড ভুলে গেছেন?</button></form><p>নতুন সদস্য? <a href="#" id="toRegister">নিবন্ধন করুন</a></p>`);$("#loginForm").onsubmit=async e=>{e.preventDefault();if(!ready())return;const f=new FormData(e.target), submit=e.target.querySelector('button[type="submit"],button:not([type])');
if(submit){submit.disabled=true;submit.textContent="লগইন হচ্ছে…";}
try{await signInWithEmailAndPassword(auth,f.get("email"),f.get("password"));closeModal();}
catch(x){console.error("[RoktoJP] Login failed:",x);toast(errorText(x));}
finally{if(submit){submit.disabled=false;submit.textContent="লগইন";}}};$("#forgot").onclick=async()=>{const email=$("#loginForm [name=email]").value;if(!email)return toast("আগে ইমেইল লিখুন");try{await sendPasswordResetEmail(auth,email);toast("পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে");}catch(e){toast(errorText(e));}};$("#toRegister").onclick=e=>{e.preventDefault();showRegister();};}
function showRegister(){modal(`<h2>সদস্য নিবন্ধন</h2><p class="muted">নিবন্ধনের পর অ্যাডমিন অনুমোদন দিলে ব্যক্তিগত সদস্য সুবিধা চালু হবে।</p><form id="registerForm"><div class="form-grid">
<label>পূর্ণ নাম<input name="fullName" required maxlength="100"></label><label>মোবাইল নম্বর<input name="phone" required pattern="01[0-9]{9}" placeholder="01XXXXXXXXX"></label>
<label>ইমেইল<input name="email" type="email" required></label><label>পাসওয়ার্ড<input name="password" type="password" minlength="8" required></label>
<label>লিঙ্গ<select name="gender"><option value="">নির্বাচন</option><option>পুরুষ</option><option>নারী</option><option>অন্যান্য</option></select></label><label>জন্মতারিখ<input name="dob" type="date"></label>
<label>রক্তের গ্রুপ<select name="bloodGroup" required>${groups.map(g=>`<option>${g}</option>`).join("")}</select></label><label>উপজেলা<select name="upazila" required>${JAMALPUR_UPAZILAS.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join("")}</select></label>
<label>ইউনিয়ন<input name="union"></label><label>গ্রাম/ঠিকানা<input name="village"></label>
<label>সর্বশেষ রক্তদানের তারিখ<input name="lastDonationDate" type="date"></label><label>রক্তদানে আগ্রহ<select name="availability"><option value="available">রক্তদানে আগ্রহী</option><option value="unavailable">এই মুহূর্তে অনুপলব্ধ</option></select></label>
<label class="full">প্রোফাইল ছবির URL (ঐচ্ছিক)<input name="profilePicture" type="url"></label><label class="full">Facebook URL (ঐচ্ছিক)<input name="facebookUrl" type="url"></label>
<label class="full"><span><input name="consent" type="checkbox" required style="width:auto"> নীতিমালা পড়েছি এবং সম্মত।</span></label><label class="full"><span><input name="directoryConsent" type="checkbox" style="width:auto"> অনুমোদিত সদস্যদের কাছে আমার রক্তদাতার যোগাযোগের তথ্য দেখাতে সম্মত। (ঐচ্ছিক)</span></label>
</div><button type="submit" class="btn btn-primary">নিবন্ধন সম্পন্ন করুন</button></form>`);$("#registerForm").onsubmit=async e=>{e.preventDefault();if(!ready())return;const f=new FormData(e.target);try{const cred=await createUserWithEmailAndPassword(auth,f.get("email"),f.get("password"));const data={uid:cred.user.uid,fullName:f.get("fullName"),phone:f.get("phone"),email:f.get("email"),gender:f.get("gender"),dob:f.get("dob"),bloodGroup:f.get("bloodGroup"),district:"জামালপুর",upazila:f.get("upazila"),union:f.get("union"),village:f.get("village"),lastDonationDate:f.get("lastDonationDate")||null,availability:f.get("availability"),profilePicture:f.get("profilePicture"),facebookUrl:f.get("facebookUrl"),role:"member",accountStatus:"pending",consentToDirectory:false,consentToDirectoryRequested:f.get("directoryConsent")==="on",createdAt:serverTimestamp(),updatedAt:serverTimestamp()};await setDoc(doc(db,"users",cred.user.uid),data);await setDoc(doc(db,"donors",cred.user.uid),{userId:cred.user.uid,fullName:data.fullName,bloodGroup:data.bloodGroup,phone:data.phone,district:data.district,upazila:data.upazila,union:data.union,village:data.village,lastDonationDate:data.lastDonationDate,availability:data.availability,verificationStatus:"pending",accountStatus:"pending",consentToDirectory:false,consentToDirectoryRequested:f.get("directoryConsent")==="on",createdAt:serverTimestamp()});closeModal();toast("নিবন্ধন সফল। অ্যাডমিন অনুমোদনের জন্য অপেক্ষা করুন।");}catch(x){console.error("[RoktoJP] Registration failed:",x);toast(errorText(x));}};}
function showRequest(){if(!requireApproved())return;modal(`<h2>রক্তের অনুরোধ</h2><form id="requestForm"><div class="form-grid">
<label>রোগীর নাম<input name="patientName" required></label><label>রোগীর বয়স<input name="patientAge" type="number" min="0" max="120"></label>
<label>প্রয়োজনীয় রক্তের গ্রুপ<select name="bloodGroup">${groups.map(g=>`<option>${g}</option>`).join("")}</select></label><label>ব্যাগ সংখ্যা<input name="bagsRequired" type="number" min="1" max="10" value="1" required></label>
<label>হাসপাতাল<input name="hospital" required></label><label>জেলা<input name="district" value="জামালপুর" required></label><label>উপজেলা<input name="upazila" required></label><label>প্রয়োজনের তারিখ<input name="requiredDate" type="date" required></label>
<label>প্রয়োজনের সময়<input name="requiredTime" type="time"></label><label>যোগাযোগকারী<input name="contactPerson" required></label><label>মোবাইল<input name="contactPhone" required></label><label>জরুরিতা<select name="emergencyLevel"><option>Critical</option><option>Urgent</option><option>Normal</option></select></label>
<label class="full">ঠিকানা/কারণ<textarea name="reason" required></textarea></label></div><button class="btn btn-primary">অনুরোধ জমা দিন</button></form>`);$("#requestForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await addDoc(collection(db,"bloodRequests"),{submittedBy:currentUser.uid,patientName:f.get("patientName"),patientAge:Number(f.get("patientAge")||0),bloodGroup:f.get("bloodGroup"),bagsRequired:Number(f.get("bagsRequired")),hospital:f.get("hospital"),district:f.get("district"),upazila:f.get("upazila"),requiredDate:f.get("requiredDate"),requiredTime:f.get("requiredTime"),contactPerson:f.get("contactPerson"),contactPhone:f.get("contactPhone"),emergencyLevel:f.get("emergencyLevel"),reason:f.get("reason"),status:"Pending",createdAt:serverTimestamp()});closeModal();toast("রক্তের অনুরোধ জমা হয়েছে।");}catch(x){toast(errorText(x));}};}
function requireApproved(){if(!currentUser){showLogin();return false;}if(profile?.role==="admin")return true;if(profile?.accountStatus!=="approved"){toast("আপনার অ্যাকাউন্ট এখনো অনুমোদিত নয়।");return false;}return true;}
async function openDonors(selectedGroup=""){
  if(!requireApproved()) return;
  const options=groups.map(g=>`<option value="${esc(g)}" ${g===selectedGroup?"selected":""}>${esc(g)}</option>`).join("");
  modal(`<h2>অনুমোদিত রক্তদাতা খুঁজুন</h2>
    <form id="donorSearchForm" class="form-grid">
      <label class="full">রক্তের গ্রুপ<select id="donorGroup" name="bloodGroup"><option value="">সব রক্তের গ্রুপ</option>${options}</select></label>
      <div class="donor-search-actions"><button class="btn btn-primary" id="searchDonors" type="submit">অনুসন্ধান</button><button class="btn btn-outline" id="resetDonorSearch" type="button">সব দেখুন / Reset</button></div>
    </form><div id="donorResults" class="donor-results" aria-live="polite"><p class="muted donor-search-hint">রক্তের গ্রুপ নির্বাচন করে অনুসন্ধান করুন অথবা সব অনুমোদিত রক্তদাতা দেখুন।</p></div>`);
  const form=$("#donorSearchForm"),results=$("#donorResults"),button=$("#searchDonors");
  const render=donors=>{results.innerHTML=donors.length?`<div class="cards-grid">${donors.map(d=>`<article class="content-card"><h3>${esc(d.fullName||"নাম দেওয়া হয়নি")}</h3><span class="pill ok">${esc(d.bloodGroup||"")}</span><p>${esc(d.upazila||"")}${d.union?` • ${esc(d.union)}`:""}<br>সর্বশেষ রক্তদান: ${esc(d.lastDonationDate||"তথ্য নেই")}<br>অবস্থা: রক্তদানে আগ্রহী</p>${d.phone?`<a class="btn btn-primary" href="tel:${esc(d.phone)}">কল করুন</a><a class="btn btn-outline" target="_blank" rel="noopener noreferrer" href="https://wa.me/88${esc(String(d.phone).replace(/\D/g,""))}">WhatsApp</a>`:""}</article>`).join("")}</div>`:'<div class="empty donor-empty">কোনো অনুমোদিত ও বর্তমানে রক্তদানে আগ্রহী রক্তদাতা পাওয়া যায়নি।</div>'};
  const search=async group=>{if(!ready())return;button.disabled=true;results.textContent="রক্তদাতার তথ্য খোঁজা হচ্ছে…";try{const filters=[where("verificationStatus","==","approved"),where("accountStatus","==","approved"),where("consentToDirectory","==",true),where("availability","==","available")];if(group)filters.push(where("bloodGroup","==",group));const snap=await getDocs(query(collection(db,"donors"),...filters,limit(500)));render(snap.docs.map(x=>x.data()));}catch(error){console.error("Approved donor search failed:",error);results.innerHTML='<div class="empty donor-empty" role="alert">রক্তদাতার তথ্য পাওয়া যাচ্ছে না। অনুমতি ও Firestore Rules পরীক্ষা করে আবার চেষ্টা করুন।</div>';}finally{button.disabled=false;}};
  form.addEventListener("submit",e=>{e.preventDefault();search($("#donorGroup").value)});
  $("#resetDonorSearch").addEventListener("click",()=>{$("#donorGroup").value="";search("")});
  if(selectedGroup)search(selectedGroup);
}
function siteValue(content,key){
 const english=content[`${key}_en`];
 const bengali=content[key];
 const value=language==="en"?(english||bengali):(bengali||english);
 return typeof value==="string"?value.trim():"";
}
function setTextIfPresent(selector,value,{preserve=false}={}){
 const el=document.querySelector(selector);if(!el||!value)return;
 el.textContent=value;if(preserve)el.style.whiteSpace="pre-line";
}
function applySiteContent(content){
 currentSiteContent=content||{};
 const value=k=>siteValue(currentSiteContent,k);
 // Homepage hero and introduction.
 setTextIfPresent(".hero h1",value("heroHeading"));
 setTextIfPresent(".hero-content .eyebrow",value("heroSubtitle"));
 setTextIfPresent(".hero-content>p",value("heroDescription"),{preserve:true});
 // About page: organization, mission and vision remain separate cards.
 setTextIfPresent("#about .about-grid>div:first-child p",value("aboutText"),{preserve:true});
 const mission=document.querySelector("#about .about-grid .value-card:nth-child(2) p");
 if(mission&&value("mission")){mission.textContent=value("mission");mission.style.whiteSpace="pre-line";}
 const vision=document.querySelector("#about .about-grid .value-card:nth-child(3) p");
 if(vision&&value("vision")){vision.textContent=value("vision");vision.style.whiteSpace="pre-line";}
 // Contact details and top contact strip.
 const address=value("address"),phone=value("phone"),email=value("email");
 const stripAddress=document.querySelector(".contact-strip [data-site-address]")||document.querySelector(".contact-strip span");
 if(stripAddress&&address)stripAddress.textContent=`📍 ${address}`;
 const stripEmail=document.querySelector(".contact-strip [data-site-email]")||document.querySelector(".contact-strip a[href^='mailto:']");
 if(stripEmail&&email){stripEmail.href=`mailto:${email}`;stripEmail.textContent=`✉ ${email}`;}
 const contactEmail=document.getElementById("contactEmail");
 if(contactEmail&&email){contactEmail.href=`mailto:${email}`;contactEmail.textContent=email;}
 const contactPhone=document.getElementById("contactPhone");
 if(contactPhone&&phone){
  const link=document.createElement("a");link.href=`tel:${phone.replace(/[^+\d]/g,"")}`;link.textContent=phone;
  contactPhone.replaceChildren(document.createTextNode("ফোন: "),link);contactPhone.setAttribute("data-phone",phone);
 }
 const contactAddress=document.getElementById("contactAddress");
 if(contactAddress&&address)contactAddress.textContent=address;
 // Footer description appears on every page that shares the footer.
 setTextIfPresent(".footer-inner>p",value("footerDescription"),{preserve:true});
 // Safe external social links: create/update only links from validated http(s) URLs.
 const footer=document.querySelector(".footer-inner");
 if(footer){
  let social=footer.querySelector(".site-social-links");
  if(!social){social=document.createElement("div");social.className="site-social-links";social.setAttribute("aria-label","Social media");footer.append(social);}
  social.replaceChildren();
  [["facebook","Facebook"],["youtube","YouTube"]].forEach(([key,label])=>{
   const raw=value(key);if(!raw)return;
   let url;try{url=new URL(raw);if(!["http:","https:"].includes(url.protocol))return;}catch{return;}
   const a=document.createElement("a");a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=label;a.setAttribute("aria-label",label);social.append(a);
  });
  if(!social.children.length)social.remove();
 }
}
async function loadSiteContent(){
 if(!ready())return;
 try{const snap=await getDoc(doc(db,"settings","site"));if(snap.exists())applySiteContent(snap.data());}
 catch(error){console.warn("Website CMS content could not be loaded. Check Firestore read permissions.",error);}
}
async function loadPublic(){
 if(!ready())return;
 // Public pages read only a safe aggregate document; private member/donor records stay protected.
 ["statMembers","statDonors","statDonations","statRequests"].forEach(id=>{if($("#"+id))$("#"+id).textContent="…";});
 try {
   const statsSnap=await getDoc(doc(db,"settings","publicStats"));
   if(statsSnap.exists()){
     const stats=statsSnap.data();
     const values={statMembers:stats.members,statDonors:stats.donors,statDonations:stats.donations,statRequests:stats.completedRequests};
     Object.entries(values).forEach(([id,value])=>{const el=$("#"+id);if(el)el.textContent=Number.isFinite(Number(value))?Number(value).toLocaleString("bn-BD"):"—";});
   } else {
     ["statMembers","statDonors","statDonations","statRequests"].forEach(id=>{if($("#"+id))$("#"+id).textContent="—";});
     console.info("Public statistics have not been initialized. Open the Admin Dashboard once to publish aggregate counts.");
   }
 } catch(statsError) {
   console.warn("Public statistics unavailable; check settings/publicStats read permission.",statsError);
   ["statMembers","statDonors","statDonations","statRequests"].forEach(id=>{if($("#"+id))$("#"+id).textContent="—";});
 }
 try {
   if($("#campaignList")) {
     let snap=await getDocs(query(collection(db,"events"),where("published","==",true),limit(100)));
     let events=snap.docs.map(x=>({id:x.id,...x.data()}));
     if(!events.length){const legacy=await getDocs(query(collection(db,"campaigns"),where("published","==",true),limit(100)));events=legacy.docs.map(x=>({id:x.id,...x.data(),coverImage:x.data().coverImage||x.data().imageUrl}));}
     events.sort((a,b)=>String(a.date||"").localeCompare(String(b.date||"")));
     $("#campaignList").innerHTML=events.length?events.map(d=>`<article class="content-card event-card"><img class="public-content-image" src="${esc(safeUrl(d.coverImage)||'/img/placeholder.svg')}" alt="${esc(d.title||"ইভেন্ট")}" loading="lazy" onerror="this.onerror=null;this.src='/img/placeholder.svg'"><span class="pill">${esc(d.status||d.category||"ইভেন্ট")}</span><h3>${esc(d.title||"শিরোনাম নেই")}</h3><div class="public-content-body">${esc(d.description||"")}</div><div class="public-content-meta">${d.date?`<span>তারিখ: ${esc(d.date)}</span>`:""}${d.time?`<span>সময়: ${esc(d.time)}</span>`:""}${d.location?`<span>স্থান: ${esc(d.location)}</span>`:""}</div>${safeUrl(d.registrationLink,false)?`<a class="btn btn-primary" href="${esc(safeUrl(d.registrationLink,false))}" target="_blank" rel="noopener noreferrer">নিবন্ধন করুন</a>`:""}</article>`).join(""):'<div class="empty">এখনো কোনো ইভেন্ট প্রকাশিত হয়নি।</div>';
   }
   if($("#noticeList")) {
     const snap=await getDocs(query(collection(db,"notices"),where("status","==","published"),limit(100)));
     const notices=snap.docs.map(x=>({id:x.id,...x.data()})).sort((a,b)=>String(b.noticeDate||"").localeCompare(String(a.noticeDate||"")));
     $("#noticeList").innerHTML=notices.length?notices.map(d=>`<article class="notice notice-card"><div class="public-content-meta">${d.noticeDate?`<span>${esc(d.noticeDate)}</span>`:""}${d.category?`<span>${esc(d.category)}</span>`:""}${d.priority?`<span class="pill ${d.priority==='urgent'?'urgent':''}">${esc(d.priority)}</span>`:""}</div><h3>${esc(d.title||"নোটিশ")}</h3><div class="public-content-body">${esc(d.content||"")}</div>${safeUrl(d.attachmentUrl)?`<a class="btn btn-outline" href="${esc(safeUrl(d.attachmentUrl))}" target="_blank" rel="noopener noreferrer">সংযুক্তি দেখুন</a>`:""}</article>`).join(""):'<div class="empty">এখনো কোনো নোটিশ প্রকাশিত হয়নি।</div>';
   }
 } catch(e) {
   if($("#campaignList"))$("#campaignList").innerHTML='<div class="empty">ক্যাম্পেইন পরে দেখানো হবে।</div>';
   if($("#noticeList"))$("#noticeList").innerHTML='<div class="empty">নোটিশ পরে দেখানো হবে।</div>';
 }
}
function renderDashboard(){location.hash="#dashboard";document.querySelector("main").insertAdjacentHTML("afterbegin",`<section id="dashboard" class="section wrap"><div class="section-heading"><span class="eyebrow red">Member workspace</span><h2>সদস্য ড্যাশবোর্ড</h2><p>${esc(profile?.fullName)} • <span class="pill ${profile?.accountStatus==="approved"?"ok":""}">${esc(profile?.accountStatus)}</span></p></div><div class="dashboard-layout"><aside class="dash-side"><button class="active" data-tab="overview">ওভারভিউ</button><button data-tab="profile">আমার প্রোফাইল</button><button data-tab="requests">আমার অনুরোধ</button><button data-tab="availability">রক্তদানের অবস্থা</button>${profile?.role==="admin"?'<button data-tab="admin">অ্যাডমিন প্যানেল</button>':""}</aside><div class="dash-main" id="dashContent"></div></div></section>`);showDashTab("overview");$("#dashboard").scrollIntoView();}
async function showDashTab(tab){const box=$("#dashContent");if(!box)return;document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));if(tab==="overview"){box.innerHTML=`<h3>স্বাগতম, ${esc(profile.fullName)}</h3><p>অ্যাকাউন্ট অবস্থা: ${esc(profile.accountStatus)}। ${profile.accountStatus==="approved"?"আপনি সদস্য সুবিধা ব্যবহার করতে পারবেন।":"অ্যাডমিন অনুমোদনের পর সদস্য সুবিধা চালু হবে।"}</p><div class="dash-cards"><div class="dash-stat"><b>${esc(profile.bloodGroup||"—")}</b>রক্তের গ্রুপ</div><div class="dash-stat"><b>${esc(profile.upazila||"—")}</b>উপজেলা</div><div class="dash-stat"><b>${profile.availability==="available"?"হ্যাঁ":"না"}</b>রক্তদানে আগ্রহী</div><div class="dash-stat"><b>${esc(profile.role)}</b>রোল</div></div>`;}else if(tab==="profile"){box.innerHTML=`<h3>প্রোফাইল</h3><form id="profileForm"><div class="form-grid"><label>পূর্ণ নাম<input name="fullName" value="${esc(profile.fullName)}" required></label><label>ফোন<input name="phone" value="${esc(profile.phone)}" required></label><label>উপজেলা<input name="upazila" value="${esc(profile.upazila)}"></label><label>ইউনিয়ন<input name="union" value="${esc(profile.union)}"></label><label>গ্রাম/ঠিকানা<input name="village" value="${esc(profile.village)}"></label><label>সর্বশেষ রক্তদানের তারিখ<input name="lastDonationDate" type="date" value="${esc(profile.lastDonationDate||"")}"></label></div><button class="btn btn-primary">আপডেট</button></form>`;$("#profileForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),patch={fullName:f.get("fullName"),phone:f.get("phone"),upazila:f.get("upazila"),union:f.get("union"),village:f.get("village"),lastDonationDate:f.get("lastDonationDate")||null,updatedAt:serverTimestamp()};try{await updateDoc(doc(db,"users",currentUser.uid),patch);await updateDoc(doc(db,"donors",currentUser.uid),patch);profile={...profile,...patch};toast("প্রোফাইল আপডেট হয়েছে");}catch(x){toast(errorText(x));}};}else if(tab==="requests"){const snap=await getDocs(query(collection(db,"bloodRequests"),where("submittedBy","==",currentUser.uid),limit(50)));box.innerHTML=`<h3>আমার রক্তের অনুরোধ</h3><button class="btn btn-primary" id="newReq">নতুন অনুরোধ</button><div class="table-wrap"><table><thead><tr><th>রোগী</th><th>গ্রুপ</th><th>হাসপাতাল</th><th>তারিখ</th><th>অবস্থা</th></tr></thead><tbody>${snap.docs.map(x=>{const d=x.data();return `<tr><td>${esc(d.patientName)}</td><td>${esc(d.bloodGroup)}</td><td>${esc(d.hospital)}</td><td>${esc(d.requiredDate)}</td><td>${esc(d.status)}</td></tr>`}).join("")}</tbody></table></div>`;$("#newReq").onclick=showRequest;}else if(tab==="availability"){box.innerHTML=`<h3>রক্তদানের উপলব্ধতা</h3><p>আপনি রক্তদানে আগ্রহী কি না তা পরিবর্তন করুন।</p><select id="availability"><option value="available" ${profile.availability==="available"?"selected":""}>আগ্রহী</option><option value="unavailable" ${profile.availability!=="available"?"selected":""}>এই মুহূর্তে অনুপলব্ধ</option></select> <button class="btn btn-primary" id="saveAvailability">সংরক্ষণ</button>`;$("#saveAvailability").onclick=async()=>{const v=$("#availability").value;try{await updateDoc(doc(db,"users",currentUser.uid),{availability:v});await updateDoc(doc(db,"donors",currentUser.uid),{availability:v});profile.availability=v;toast("অবস্থা আপডেট হয়েছে");}catch(e){toast(errorText(e));}};}else if(tab==="admin"){if(profile.role!=="admin")return;const [users,requests,donors]=await Promise.all([getDocs(query(collection(db,"users"),limit(100))),getDocs(query(collection(db,"bloodRequests"),limit(100))),getDocs(query(collection(db,"donors"),limit(100)))]);box.innerHTML=`<h3>অ্যাডমিন ব্যবস্থাপনা</h3><div class="dash-cards"><div class="dash-stat"><b>${users.size}</b>সদস্য</div><div class="dash-stat"><b>${donors.size}</b>ডোনার রেকর্ড</div><div class="dash-stat"><b>${requests.size}</b>রক্তের অনুরোধ</div></div><h3>অনুমোদনের অপেক্ষায়</h3><div class="table-wrap"><table><thead><tr><th>নাম</th><th>ইমেইল</th><th>অবস্থা</th><th>কাজ</th></tr></thead><tbody>${users.docs.filter(x=>x.data().accountStatus==="pending").map(x=>`<tr><td>${esc(x.data().fullName)}</td><td>${esc(x.data().email)}</td><td>Pending</td><td><button class="btn btn-primary" data-approve="${esc(x.id)}">Approve</button> <button class="btn btn-outline" data-reject="${esc(x.id)}">Reject</button></td></tr>`).join("")}</tbody></table></div><h3 style="margin-top:25px">সাম্প্রতিক রক্তের অনুরোধ</h3><div class="table-wrap"><table><thead><tr><th>রোগী</th><th>গ্রুপ</th><th>হাসপাতাল</th><th>স্ট্যাটাস</th><th>পরিবর্তন</th></tr></thead><tbody>${requests.docs.map(x=>{const d=x.data();return `<tr><td>${esc(d.patientName)}</td><td>${esc(d.bloodGroup)}</td><td>${esc(d.hospital)}</td><td>${esc(d.status)}</td><td><select data-request-status="${esc(x.id)}"><option>Pending</option><option>Approved</option><option>Searching for Donor</option><option>Donor Found</option><option>Completed</option><option>Rejected</option><option>Cancelled</option></select></td></tr>`}).join("")}</tbody></table></div>`;box.querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>approveMember(b.dataset.approve,"approved"));box.querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>approveMember(b.dataset.reject,"rejected"));box.querySelectorAll("[data-request-status]").forEach(s=>s.onchange=async()=>{try{await updateDoc(doc(db,"bloodRequests",s.dataset.requestStatus),{status:s.value,updatedAt:serverTimestamp()});toast("অনুরোধের অবস্থা আপডেট হয়েছে");}catch(e){toast(errorText(e));}});}}
async function approveMember(uid,status){try{const userRef=doc(db,"users",uid),donorRef=doc(db,"donors",uid),[userSnap,donorSnap]=await Promise.all([getDoc(userRef),getDoc(donorRef)]);if(!userSnap.exists())throw new Error("সদস্যের তথ্য পাওয়া যায়নি।");const userData=userSnap.data(),batch=writeBatch(db);batch.update(userRef,{accountStatus:status,updatedAt:serverTimestamp()});if(donorSnap.exists()){batch.update(donorRef,{verificationStatus:status,accountStatus:status,consentToDirectory:status==="approved" && userData.consentToDirectoryRequested===true,updatedAt:serverTimestamp()});}await batch.commit();await addDoc(collection(db,"notifications"),{userId:uid,title:"অ্যাকাউন্ট আপডেট",message:status==="approved"?"আপনার সদস্যপদ অনুমোদিত হয়েছে।":"আপনার সদস্যপদ অনুমোদিত হয়নি।",read:false,createdAt:serverTimestamp()});toast("সদস্যের অবস্থা আপডেট হয়েছে");showDashTab("admin");}catch(e){toast(errorText(e));}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)showDashTab(b.dataset.tab);});
onAuthStateChanged(auth,async user=>{currentUser=user;profile=null;if(!user){$("#loginNav")?.classList.remove("hidden");$("#registerNav")?.classList.remove("hidden");$("#dashboardNav")?.classList.add("hidden");$("#logoutNav")?.classList.add("hidden");return;}try{const s=await getDoc(doc(db,"users",user.uid));if(!s.exists()){toast("প্রোফাইল পাওয়া যায়নি। অ্যাডমিনের সাথে যোগাযোগ করুন।");return;}profile=s.data();$("#loginNav")?.classList.add("hidden");$("#registerNav")?.classList.add("hidden");$("#dashboardNav")?.classList.remove("hidden");$("#logoutNav")?.classList.remove("hidden");if(document.querySelector("#home"))renderDashboard();if(profile.accountStatus==="pending")toast("আপনার অ্যাকাউন্ট অনুমোদনের অপেক্ষায় আছে।");}catch(e){toast(errorText(e));}});
loadPublic();
loadSiteContent();
