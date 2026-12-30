// Demo committee directory. Replace with approved member information before publication.
const advisoryMembers = [
  
];
const currentMembers = [
  

];
function makeDefaultAvatar(name) {
 const initials = Array.from(name.replace(/^মোঃ?\s*/, '').trim()).slice(0, 2).join('');
 const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fee2e2"/><stop offset="1" stop-color="#fecaca"/></linearGradient></defs><rect width="240" height="240" rx="28" fill="url(#g)"/><circle cx="120" cy="88" r="42" fill="#b91c1c" opacity=".88"/><path d="M42 224c5-48 35-73 78-73s73 25 78 73" fill="#b91c1c" opacity=".88"/><text x="120" y="105" text-anchor="middle" font-family="sans-serif" font-size="25" font-weight="700" fill="white">${initials}</text></svg>`;
 return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
function createMemberCard(member,index){
 const card=document.createElement('article');
 const isPresident=member.role==='সভাপতি';
 const isGeneralSecretary=member.role==='সাধারণ সম্পাদক';
 card.className='member-card'+(isPresident?' member-card--president':'')+(isGeneralSecretary?' member-card--general-secretary':'');
 card.style.setProperty('--card-index',index%10);
 const media=document.createElement('div'); media.className='member-media';
 const serial=document.createElement('span'); serial.className='member-serial'; serial.textContent=member.serial; serial.setAttribute('aria-label',`ক্রমিক ${member.serial}`);
 const img=document.createElement('img'); img.className='member-photo'; img.src=member.photo||'/img/placeholder.svg'; img.alt=`${member.name} — ${member.role}`; img.loading='lazy'; img.decoding='async'; img.width=240; img.height=240;
 img.onerror=()=>{img.onerror=null;img.src='/img/placeholder.svg';};
 media.append(img,serial);
 const body=document.createElement('div'); body.className='member-details';
 const role=document.createElement('span'); role.className='member-role'; role.textContent=member.role;
 const name=document.createElement('h3'); name.textContent=member.name;
 body.append(role,name);
 if(isPresident||isGeneralSecretary){const highlight=document.createElement('span');highlight.className='leadership-label';highlight.textContent=isPresident?'সভাপতি':'সাধারণ সম্পাদক';body.append(highlight);}
 const actions=document.createElement('div'); actions.className='member-actions';
 if(member.phone){
   const normalized=member.phone.replace(/[^+\d]/g,'');
   const call=document.createElement('a'); call.className='member-call'; call.href=`tel:${normalized}`; call.innerHTML='<i data-lucide="phone-call" aria-hidden="true"></i><span>কল করুন</span>';
   const number=document.createElement('a'); number.className='member-phone'; number.href=`tel:${normalized}`; number.textContent=member.phone;
   actions.append(number,call);
 } else {
   const pending=document.createElement('span'); pending.className='member-phone-pending'; pending.textContent='মোবাইল নম্বর যুক্ত হবে'; actions.append(pending);
 }
 body.append(actions); card.append(media,body); return card;
}
function renderMembers(members,gridId,countId){
 const grid=document.getElementById(gridId), count=document.getElementById(countId); if(!grid||!count)return;
 const fragment=document.createDocumentFragment(); members.forEach((m,i)=>fragment.append(createMemberCard(m,i)));
 grid.replaceChildren(fragment); count.textContent=String(members.length).padStart(2,'0');
 if(window.lucide?.createIcons) window.lucide.createIcons({nodes:[grid]});
}
document.addEventListener('DOMContentLoaded',()=>{
 renderMembers(advisoryMembers,'advisoryGrid','advisoryCount');
 renderMembers(currentMembers,'currentGrid','currentCount');
});

// Prefer administrator-managed Firestore content; retain the existing directory as a safe fallback.
(async()=>{
 try {
  const [{db},{collection,getDocs,query,where,orderBy,limit}]=await Promise.all([
   import('./firebase.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')
  ]);
  const [membersSnap,advisorsSnap]=await Promise.all([
   getDocs(query(collection(db,'committeeMembers'),where('status','==','active'),limit(200))),
   getDocs(query(collection(db,'advisors'),where('status','==','active'),limit(100)))
  ]);
  if(!membersSnap.empty){const rows=membersSnap.docs.map(d=>{const x=d.data();return {serial:String(x.displayOrder||''),name:x.name||'',role:x.designation||'',phone:x.phone||'',photo:x.imageUrl||'',sort:Number(x.displayOrder)||0}});const merged=new Map(currentMembers.map((m,i)=>[m.name,{...m,sort:Number(m.serial)||i+1}]));rows.forEach(m=>merged.set(m.name,m));renderMembers([...merged.values()].sort((a,b)=>a.sort-b.sort),'currentGrid','currentCount')}
  if(!advisorsSnap.empty){const rows=advisorsSnap.docs.map(d=>{const x=d.data();return {serial:'',name:x.name||'',role:x.designation||'',phone:x.phone||'',photo:x.imageUrl||'',sort:Number(x.displayOrder)||0}});const merged=new Map(advisoryMembers.map((m,i)=>[m.name,{...m,sort:i+1}]));rows.forEach(m=>merged.set(m.name,m));renderMembers([...merged.values()].sort((a,b)=>a.sort-b.sort),'advisoryGrid','advisoryCount')}
 }catch(e){console.warn('Dynamic directory unavailable; showing existing directory.',e)}
})();
