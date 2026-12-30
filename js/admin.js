import { auth, db, firebaseConfigured } from "./firebase.js";
import { lockBodyScroll, unlockBodyScroll } from "./overlay.js";
import {onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {collection,doc,getDoc,getDocs,addDoc,setDoc,updateDoc,deleteDoc,writeBatch,query,orderBy,limit,where,serverTimestamp,getCountFromServer} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=(value,allowRelative=true)=>{const v=String(value??'').trim();if(/^https?:\/\//i.test(v))return v;if(allowRelative&&/^\/(?!\/)/.test(v))return v;return ''};
let user=null,profile=null,active='dashboard',cache=[];
const modules={
 committeeMembers:{title:'Committee Members',sub:'কেন্দ্রীয় কমিটি ও অন্যান্য কমিটি পরিচালনা',col:'committeeMembers',fields:[['name','পূর্ণ নাম','text',1],['designation','পদবি','text'],['department','বিভাগ','text'],['imageUrl','ছবির পাথ (যেমন /img/member/name.jpg)','text'],['phone','ফোন','tel'],['email','ইমেইল','email'],['address','ঠিকানা','text'],['biography','সংক্ষিপ্ত পরিচিতি','textarea',1],['category','কমিটি ক্যাটাগরি','text'],['displayOrder','প্রদর্শন ক্রম','number'],['status','অবস্থা','select',['active','inactive']]]},
 advisors:{title:'Advisor Panel',sub:'উপদেষ্টা পরিষদের সদস্য পরিচালনা',col:'advisors',fields:[['name','নাম','text',1],['designation','পদবি','text'],['organization','প্রতিষ্ঠান','text'],['imageUrl','ছবির পাথ (যেমন /img/member/name.jpg)','text'],['phone','ফোন','tel'],['email','ইমেইল','email'],['address','ঠিকানা','text'],['biography','জীবনী','textarea',1],['displayOrder','প্রদর্শন ক্রম','number'],['status','অবস্থা','select',['active','inactive']]]},
 bloodDonors:{title:'Blood Donors',sub:'নিবন্ধিত রক্তদাতা ও সম্মতি ব্যবস্থাপনা',col:'donors',fields:[['fullName','পূর্ণ নাম','text',1],['bloodGroup','রক্তের গ্রুপ','select',['A+','A-','B+','B-','AB+','AB-','O+','O-']],['phone','ফোন','tel'],['email','ইমেইল','email'],['district','জেলা','text'],['upazila','উপজেলা','text'],['village','ঠিকানা','text'],['lastDonationDate','সর্বশেষ রক্তদান','date'],['availability','প্রাপ্যতা','select',['available','unavailable']],['verificationStatus','যাচাই অবস্থা','select',['pending','approved','rejected']],['consentToDirectory','ডিরেক্টরিতে সম্মতি','checkbox']]},
 bloodRequests:{title:'Blood Requests',sub:'রক্তের অনুরোধ পর্যালোচনা ও স্ট্যাটাস পরিবর্তন',col:'bloodRequests',fields:[['patientName','রোগীর নাম','text',1],['bloodGroup','রক্তের গ্রুপ','select',['A+','A-','B+','B-','AB+','AB-','O+','O-']],['bagsRequired','ব্যাগ সংখ্যা','number'],['hospital','হাসপাতাল','text'],['hospitalAddress','হাসপাতালের ঠিকানা','text'],['district','জেলা','text'],['upazila','উপজেলা','text'],['contactPerson','যোগাযোগকারী','text'],['contactPhone','যোগাযোগ নম্বর','tel'],['requiredDate','প্রয়োজনের তারিখ','date'],['reason','অতিরিক্ত তথ্য','textarea',1],['status','অনুরোধের অবস্থা','select',['Pending','Approved','Rejected','Completed','Cancelled']]]},
 events:{title:'Events',sub:'ইভেন্ট তৈরি ও প্রকাশনা পরিচালনা',col:'events',fields:[['title','ইভেন্টের নাম','text',1],['description','বিবরণ','textarea',1],['coverImage','কভার ছবির পাথ (যেমন /img/events/event.jpg)','text'],['date','তারিখ','date'],['time','সময়','text'],['location','স্থান','text'],['category','ক্যাটাগরি','text'],['registrationLink','রেজিস্ট্রেশন লিংক','url'],['status','অবস্থা','select',['upcoming','completed','cancelled']],['published','প্রকাশিত','checkbox']]},
 notices:{title:'Notices',sub:'নোটিশ ও ঘোষণা প্রকাশনা',col:'notices',fields:[['title','নোটিশের শিরোনাম','text',1],['content','বিবরণ','textarea',1],['category','ক্যাটাগরি','text'],['noticeDate','তারিখ','date'],['attachmentUrl','সংযুক্তি URL','url'],['priority','অগ্রাধিকার','select',['normal','high','urgent']],['pinned','পিন করা','checkbox'],['status','প্রকাশনা','select',['draft','published']]]},
 campaigns:{title:'Campaigns',sub:'ক্যাম্পেইন তৈরি ও প্রকাশনা পরিচালনা',col:'campaigns',fields:[['title','ক্যাম্পেইনের নাম','text',1],['description','বিবরণ','textarea',1],['imageUrl','কভার ছবির পাথ বা URL','text'],['date','তারিখ','date'],['location','স্থান','text'],['published','প্রকাশিত','checkbox']]},
 contactMessages:{title:'Contact Messages',sub:'ওয়েবসাইট থেকে আসা যোগাযোগ বার্তা',col:'contactMessages',fields:[['name','নাম','text',1],['email','ইমেইল','email',1],['message','বার্তা','textarea',1],['status','অবস্থা','select',['new','read','replied']]]},
 gallery:{title:'Gallery',sub:'গ্যালারি ছবি ও বিবরণ পরিচালনা',col:'gallery',fields:[['title','ছবির শিরোনাম','text',1],['description','বিবরণ','textarea',1],['imageUrl','ছবির পাথ (যেমন /img/member/name.jpg)','text'],['category','ক্যাটাগরি','text'],['displayOrder','প্রদর্শন ক্রম','number'],['published','প্রকাশিত','checkbox']]},
 users:{title:'User Management',sub:'নিবন্ধিত সদস্য ও প্রশাসনিক অনুমতি পরিচালনা',col:'users',fields:[],readonly:true},
 activityLogs:{title:'Activity Logs',sub:'প্রশাসনিক কার্যক্রমের অডিট ট্রেইল',col:'activityLogs',readonly:true,fields:[]}
};
function toast(s){const t=$('#adminToast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3000)}
function log(action,module,targetId=''){return addDoc(collection(db,'activityLogs'),{adminUid:user.uid,adminEmail:user.email,action,module,targetRecordId:targetId,timestamp:serverTimestamp()}).catch(e=>console.warn('Activity log failed',e));}
function canManageRoles(){return profile?.role==='super_admin'}
function fieldControl(f,d={}){const [key,label,type,extra]=f,v=d[key]??'';if(type==='textarea')return `<label class="${extra?'full':''}">${esc(label)}<textarea name="${key}" ${extra?'required':''}>${esc(v)}</textarea></label>`;if(type==='select')return `<label>${esc(label)}<select name="${key}">${extra.map(o=>`<option value="${esc(o)}" ${String(v)===o?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`;if(type==='checkbox')return `<label><span>${esc(label)}</span><input name="${key}" type="checkbox" ${v===true?'checked':''} style="width:auto"></label>`;return `<label class="${extra===1?'full':''}">${esc(label)}<input name="${key}" type="${type}" value="${esc(v)}" ${extra===1?'required':''}>${['coverImage','imageUrl','attachmentUrl'].includes(key)&&v?`<small><a href="${esc(v)}" target="_blank" rel="noopener noreferrer">বর্তমান ফাইল দেখুন</a></small>`:''}</label>`}
function pageHead(title,sub,action=''){return `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${action}</div>`}
async function dashboard(){
 const names=[['committeeMembers','Committee Members','users'],['advisors','Advisors','graduation-cap'],['donors','Blood Donors','heart-pulse'],['users','Registered Users','user-round'],['bloodRequests','Blood Requests','droplet'],['events','Events','calendar-days'],['notices','Notices','megaphone'],['campaigns','Campaigns','flag'],['contactMessages','Contact Messages','mail'],['gallery','Gallery Images','images']];
 let counts={};await Promise.all(names.map(async([c])=>{try{counts[c]=(await getCountFromServer(collection(db,c))).data().count}catch{counts[c]='—'}}));
 // Publish only aggregate totals for the public homepage; no personal donor/member data is exposed.
 try {
   const [membersCount,donorsCount,donationsCount,completedRequestsCount]=await Promise.all([
     getCountFromServer(collection(db,'users')),
     getCountFromServer(query(collection(db,'donors'),where('verificationStatus','==','approved'),where('consentToDirectory','==',true),where('availability','==','available'))),
     getCountFromServer(collection(db,'donations')),
     getCountFromServer(query(collection(db,'bloodRequests'),where('status','==','Completed')))
   ]);
   await setDoc(doc(db,'settings','publicStats'),{
     members:membersCount.data().count,
     donors:donorsCount.data().count,
     donations:donationsCount.data().count,
     completedRequests:completedRequestsCount.data().count,
     updatedAt:serverTimestamp()
   },{merge:true});
 } catch(statsError) {
   console.warn('Could not publish public homepage statistics. Check admin permissions and Firestore rules.',statsError);
 }
 let req=[];try{const s=await getDocs(query(collection(db,'bloodRequests'),orderBy('createdAt','desc'),limit(6)));req=s.docs.map(x=>({id:x.id,...x.data()}))}catch{}
 let pending=0,approved=0,rejected=0,completed=0;for(const [st,k] of [['Pending','pending'],['Approved','approved'],['Rejected','rejected'],['Completed','completed']]){try{const s=await getCountFromServer(query(collection(db,'bloodRequests'),where('status','==',st)));({pending,approved,rejected,completed}[k]=s.data().count);if(k==='pending')pending=s.data().count;if(k==='approved')approved=s.data().count;if(k==='rejected')rejected=s.data().count;if(k==='completed')completed=s.data().count}catch{}}
 const groups=['A+','A-','B+','B-','AB+','AB-','O+','O-'];let groupCounts=Object.fromEntries(groups.map(g=>[g,0]));try{const s=await getDocs(query(collection(db,'donors'),limit(1000)));s.forEach(d=>{const g=d.data().bloodGroup;if(g in groupCounts)groupCounts[g]++})}catch{}
 const months=[];const now=new Date();for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({key:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`,label:d.toLocaleDateString('en',{month:'short'}),value:0})}try{const s=await getDocs(query(collection(db,'donations'),limit(1000)));s.forEach(x=>{const d=x.data(),dt=d.donationDate?.toDate?.()||d.createdAt?.toDate?.();if(!dt)return;const m=months.find(x=>x.key===`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}`);if(m)m.value++})}catch{}
 const maxGroup=Math.max(1,...Object.values(groupCounts)),maxMonth=Math.max(1,...months.map(x=>x.value));
 $('#adminContent').innerHTML=pageHead('Dashboard','Rokter Bondhon Jamalpur — live Firestore overview')+`<div class="stats-grid">${names.map(([c,l,ic])=>`<article class="stat-card"><span class="stat-icon"><i data-lucide="${ic}"></i></span><div><b>${counts[c]??0}</b><span>${l}</span></div></article>`).join('')}<article class="stat-card"><span class="stat-icon"><i data-lucide="clock"></i></span><div><b>${pending}</b><span>Pending Requests</span></div></article><article class="stat-card"><span class="stat-icon"><i data-lucide="check-circle"></i></span><div><b>${approved}</b><span>Approved Requests</span></div></article><article class="stat-card"><span class="stat-icon"><i data-lucide="x-circle"></i></span><div><b>${rejected}</b><span>Rejected Requests</span></div></article><article class="stat-card"><span class="stat-icon"><i data-lucide="heart-handshake"></i></span><div><b>${completed}</b><span>Completed Requests</span></div></article></div><div class="dashboard-charts"><section class="admin-panel"><h3>Blood Group Distribution</h3><div class="chart-bars">${groups.map(g=>`<div><i style="height:${Math.max(4,groupCounts[g]/maxGroup*125)}px"></i><b>${groupCounts[g]}</b><br>${g}</div>`).join('')}</div></section><section class="admin-panel"><h3>Monthly Donation Activity</h3><div class="chart-bars">${months.map(m=>`<div><i style="height:${Math.max(4,m.value/maxMonth*125)}px"></i><b>${m.value}</b><br>${m.label}</div>`).join('')}</div></section></div><section class="admin-panel"><h3>Recent Blood Requests</h3>${req.length?tableHTML('bloodRequests',req):'<div class="empty-state">এখনো কোনো অনুরোধ নেই।</div>'}</section><section class="admin-panel"><h3>Quick Actions</h3><div class="toolbar"><button class="admin-btn" data-go="committeeMembers">+ Add Committee Member</button><button class="admin-btn secondary" data-go="bloodRequests">Review Blood Requests</button><button class="admin-btn secondary" data-go="notices">Manage Notices</button></div></section>`;icons();
}
function tableHTML(key,rows){
 const m=modules[key];
 if(key==='activityLogs'){
  const formatLogTime=value=>{
   try{
    const date=value?.toDate?value.toDate():value instanceof Date?value:value?new Date(value):null;
    return date&&!Number.isNaN(date.getTime())?date.toLocaleString('bn-BD',{dateStyle:'medium',timeStyle:'short'}):'সময় পাওয়া যায়নি';
   }catch{return 'সময় পাওয়া যায়নি'}
  };
  const actionLabel=value=>({
   login:'লগইন',logout:'লগআউট',create:'তৈরি',created:'তৈরি',update:'আপডেট',updated:'আপডেট',
   delete:'মুছে ফেলা',deleted:'মুছে ফেলা',approve:'অনুমোদন',approved:'অনুমোদন',
   reject:'প্রত্যাখ্যান',rejected:'প্রত্যাখ্যান',publish:'প্রকাশ',published:'প্রকাশ'
  }[String(value||'').toLowerCase()]||String(value||'অনির্দিষ্ট'));
  return `<div class="admin-table-wrap"><table class="admin-table admin-content-table activity-log-table"><thead><tr><th>তারিখ ও সময়</th><th>প্রশাসক</th><th>কার্যক্রম</th><th>মডিউল</th><th>রেকর্ড ID</th></tr></thead><tbody>${rows.map(r=>`<tr><td><time>${esc(formatLogTime(r.timestamp))}</time></td><td><strong>${esc(r.adminEmail||r.adminUid||'অজানা')}</strong></td><td><span class="status">${esc(actionLabel(r.action))}</span></td><td>${esc(r.module||'—')}</td><td><code>${esc(r.targetRecordId||'—')}</code></td></tr>`).join('')}</tbody></table></div>`;
 }
 if(key==='users')return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Account</th><th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.fullName)}</td><td>${esc(r.email)}</td><td>${esc(r.phone)}</td><td>${esc(r.role)}</td><td>${esc(r.accountStatus)}</td><td>${canManageRoles()?`<button class="admin-btn secondary" data-role="${esc(r.id)}">Change role</button>`:'—'}</td></tr>`).join('')}</tbody></table></div>`;
 if(key==='contactMessages')return `<div class="admin-table-wrap"><table class="admin-table admin-content-table"><thead><tr><th>নাম</th><th>ইমেইল</th><th>বার্তা</th><th>অবস্থা</th><th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(r.email)}</td><td><span class="table-preview">${esc(String(r.message||'').slice(0,120))}${String(r.message||'').length>120?'…':''}</span></td><td>${esc(r.status||'new')}</td><td><div class="row-actions"><button data-edit="${esc(r.id)}">View / Update</button><button class="delete" data-delete="${esc(r.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;
 if(key==='events'||key==='notices'||key==='campaigns'){
  const cols=key==='notices'?[['title','শিরোনাম'],['content','বিবরণ'],['noticeDate','তারিখ'],['category','ক্যাটাগরি'],['status','প্রকাশনা'],['priority','অগ্রাধিকার']]:[['title','শিরোনাম'],['description','বিবরণ'],['date','তারিখ'],['location','স্থান'],['published','প্রকাশনা']];
  const preview=v=>{const t=String(v??'');return esc(t.length>105?t.slice(0,105)+'…':t)};
  return `<div class="admin-table-wrap"><table class="admin-table admin-content-table"><thead><tr>${cols.map(c=>`<th>${c[1]}</th>`).join('')}<th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(([k])=>`<td>${k==='description'||k==='content'?`<span class="table-preview">${preview(r[k])}</span>`:k==='published'?`<span class="status ${r[k]?'published':'draft'}">${r[k]?'প্রকাশিত':'অপ্রকাশিত'}</span>`:`${k==='title'?`<strong>${esc(r[k]||'—')}</strong>`:esc(r[k]??'—')}`}</td>`).join('')}<td><div class="row-actions"><button data-view="${esc(r.id)}">View</button><button data-edit="${esc(r.id)}">Edit</button><button class="delete" data-delete="${esc(r.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;
 }
 const cols=m.fields.slice(0,5).filter(f=>!['coverImage','attachmentUrl','imageUrl','description','content'].includes(f[0]));
 return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr>${cols.map(f=>`<th>${esc(f[1])}</th>`).join('')}<th>Status</th><th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(f=>`<td>${esc(f[0]==='consentToDirectory'?(r[f[0]]?'Yes':'No'):r[f[0]])}</td>`).join('')}<td><span class="status ${esc(String(r.status||r.accountStatus||r.verificationStatus||'').toLowerCase())}">${esc(r.status||r.accountStatus||r.verificationStatus||'—')}</span></td><td><div class="row-actions">${m.readonly?'':`<button data-edit="${esc(r.id)}">Edit</button><button class="delete" data-delete="${esc(r.id)}">Delete</button>`}</div></td></tr>`).join('')}</tbody></table></div>`;
}
function viewRecord(key,row){const fields=key==='notices'?['title','content','noticeDate','category','priority','status','attachmentUrl']:['title','description','date','time','location','category','registrationLink','status','published',key==='campaigns'?'imageUrl':'coverImage'];const labels={title:'শিরোনাম',description:'বিবরণ',content:'বিবরণ',date:'তারিখ',time:'সময়',location:'স্থান',category:'ক্যাটাগরি',registrationLink:'রেজিস্ট্রেশন',status:'স্ট্যাটাস',published:'প্রকাশিত',coverImage:'ছবি',imageUrl:'ছবি',noticeDate:'তারিখ',priority:'অগ্রাধিকার',attachmentUrl:'সংযুক্তি'};$('#adminModalContent').innerHTML=`<h2>${key==='notices'?'নোটিশ':key==='campaigns'?'ক্যাম্পেইন':'ইভেন্ট'} বিস্তারিত</h2>${key!=='notices'&&(row.coverImage||row.imageUrl)?`<img class="admin-preview-image" src="${esc(safeUrl(row.coverImage||row.imageUrl)||'/img/placeholder.svg')}" alt="" onerror="this.src='/img/placeholder.svg'">`:''}<div class="record-details">${fields.map(k=>`<section><b>${labels[k]||k}</b><div>${k==='published'?(row[k]?'হ্যাঁ':'না'):k==='coverImage'||k==='attachmentUrl'?row[k]?`<a href="${esc(safeUrl(row[k]))}" target="_blank" rel="noopener noreferrer">ফাইল খুলুন</a>`:'—':esc(row[k]??'—')}</div></section>`).join('')}</div><div class="modal-actions"><button class="admin-btn secondary" id="closeView">বন্ধ করুন</button><button class="admin-btn" id="editFromView">সম্পাদনা</button></div>`;$('#adminModal').classList.remove('hidden');lockBodyScroll('admin-modal');$('#closeView').onclick=closeModal;$('#editFromView').onclick=()=>editRecord(key,row)}
async function loadModule(key){active=key;const m=modules[key];if(!m){return key==='cms'?cmsPage():key==='settings'?settingsPage():dashboard()}
$('#adminContent').innerHTML=pageHead(m.title,m.sub,key==='users'?(canManageRoles()?'<button class="admin-btn" id="repairDonors">ডোনার স্ট্যাটাস পুনরায় মিলান</button>':''):(m.readonly?'':`<button class="admin-btn" id="addRecord">+ নতুন যোগ করুন</button>`))+(key==='users'?'<div class="admin-panel"><p class="muted">নতুন Admin/Editor যোগ করতে হলে তাকে আগে সাধারণ Registration থেকে account খুলতে হবে। এরপর এখানে তার Role ও Account Status পরিবর্তন করুন। নিরাপত্তার জন্য এই প্যানেল থেকে নতুন Firebase Auth account তৈরি করা হয় না।</p></div>':'')+`<div class="toolbar"><input id="tableSearch" placeholder="নাম বা তথ্য দিয়ে খুঁজুন…"><select id="statusFilter"><option value="">সব অবস্থা</option><option>active</option><option>inactive</option><option>Pending</option><option>Approved</option><option>Rejected</option><option>Completed</option><option>published</option><option>draft</option></select></div><div id="moduleTable"><div class="loading-state">তথ্য লোড হচ্ছে…</div></div>`;
try{let q=query(collection(db,m.col),limit(500));if(key==='activityLogs')q=query(collection(db,m.col),orderBy('timestamp','desc'),limit(200));const snap=await getDocs(q);cache=snap.docs.map(x=>({id:x.id,...x.data()}));renderTable(key)}catch(e){$('#moduleTable').innerHTML=`<div class="empty-state">তথ্য লোড করা যায়নি: ${esc(e.message)}</div>`}
$('#addRecord')?.addEventListener('click',()=>editRecord(key));$('#repairDonors')?.addEventListener('click',reconcileDonorStatuses);$('#tableSearch')?.addEventListener('input',()=>renderTable(key));$('#statusFilter')?.addEventListener('change',()=>renderTable(key));}
function renderTable(key){const m=modules[key],term=($('#tableSearch')?.value||'').toLowerCase(),status=$('#statusFilter')?.value;let rows=cache.filter(r=>(!term||Object.values(r).some(v=>String(v??'').toLowerCase().includes(term)))&&(!status||String(r.status||r.accountStatus||r.verificationStatus||'')===status));$('#moduleTable').innerHTML=rows.length?tableHTML(key,rows):'<div class="empty-state">কোনো রেকর্ড পাওয়া যায়নি।</div>';$('#moduleTable').querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>roleEditor(b.dataset.role));$('#moduleTable').querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>viewRecord(key,cache.find(x=>x.id===b.dataset.view))); $('#moduleTable').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editRecord(key,cache.find(x=>x.id===b.dataset.edit)));$('#moduleTable').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>removeRecord(key,b.dataset.delete));}
function editRecord(key,row={}){const m=modules[key];if(key==='users')return toast('User permission পরিবর্তন Change role বাটন থেকে করুন।');$('#adminModalContent').innerHTML=`<h2>${row.id?'তথ্য সম্পাদনা':'নতুন রেকর্ড যোগ করুন'} — ${esc(m.title)}</h2><form id="recordForm"><div class="form-grid-admin">${m.fields.map(f=>fieldControl(f,row)).join('')}</div><div class="modal-actions"><button type="button" class="admin-btn secondary" id="cancelEdit">বাতিল</button><button class="admin-btn">সংরক্ষণ</button></div></form>`;$('#adminModal').classList.remove('hidden');lockBodyScroll('admin-modal');$('#cancelEdit').onclick=closeModal;const recordForm=$('#recordForm');const imageField=recordForm.elements.coverImage||recordForm.elements.imageUrl;if(imageField){const preview=document.createElement('div');preview.className='admin-image-preview-wrap';preview.innerHTML='<img class="admin-preview-image" alt="ছবির প্রিভিউ" src="/img/placeholder.svg">';imageField.closest('label').appendChild(preview);const img=preview.querySelector('img');const updatePreview=()=>{img.src=safeUrl(imageField.value)||'/img/placeholder.svg'};imageField.addEventListener('input',updatePreview);img.onerror=()=>{img.onerror=null;img.src='/img/placeholder.svg'};updatePreview()}$('#recordForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),data={};m.fields.forEach(f=>{const el=e.target.elements[f[0]];data[f[0]]=f[2]==='checkbox'?el.checked:f[2]==='number'?(el.value===''?0:Number(el.value)):el.value});data.updatedAt=serverTimestamp();if(key==='bloodRequests'&&row.id&&data.status!==row.status&&!confirm(`Request status ${row.status||'—'} থেকে ${data.status} করবেন?`))return;try{if(row.id){if(key==='users'&&data.role!==row.role&&!canManageRoles())throw Error('Not authorized');await updateDoc(doc(db,m.col,row.id),data)}else{data.createdAt=serverTimestamp();if(key==='bloodDonors'){data.verificationStatus='pending';data.consentToDirectory=false;}const ref=await addDoc(collection(db,m.col),data);row={id:ref.id}}await log(row.id?'update':'create',key,row.id);closeModal();toast('তথ্য সংরক্ষণ হয়েছে');loadModule(key)}catch(err){toast('সংরক্ষণ ব্যর্থ: '+err.message)}}}
async function reconcileDonorStatuses(){
 if(!canManageRoles())return toast('শুধুমাত্র Super Admin এই কাজ করতে পারবেন।');
 const button=$('#repairDonors');if(button)button.disabled=true;
 try{
  const [usersSnap,donorsSnap]=await Promise.all([getDocs(collection(db,'users')),getDocs(collection(db,'donors'))]);
  const usersById=new Map(usersSnap.docs.map(s=>[s.id,s.data()]));
  const updates=[];
  donorsSnap.docs.forEach(donorDoc=>{
   const owner=usersById.get(donorDoc.id);
   const accountStatus=owner?.accountStatus||'orphaned';
   const verificationStatus=!owner?'suspended':accountStatus==='approved'?'approved':accountStatus==='suspended'?'suspended':accountStatus==='rejected'?'rejected':'pending';
   const consentToDirectory=!!owner&&verificationStatus==='approved'&&owner.consentToDirectoryRequested===true;
   const donor=donorDoc.data();
   if(donor.verificationStatus!==verificationStatus||donor.consentToDirectory!==consentToDirectory||donor.accountStatus!==accountStatus){
    updates.push({ref:donorDoc.ref,data:{verificationStatus,consentToDirectory,accountStatus,updatedAt:serverTimestamp()}});
   }
  });
  for(let i=0;i<updates.length;i+=450){const batch=writeBatch(db);updates.slice(i,i+450).forEach(item=>batch.update(item.ref,item.data));await batch.commit();}
  await log('reconcile-donor-status','donors',String(updates.length));
  toast(`ডোনার রেকর্ড যাচাই সম্পন্ন: ${updates.length}টি রেকর্ড আপডেট হয়েছে।`);
  await loadModule('users');
 }catch(error){console.error('Donor status reconciliation failed:',error);toast('ডোনার রেকর্ড আপডেট ব্যর্থ: '+error.message)}
 finally{if(button)button.disabled=false;}
}
async function roleEditor(uid){
 if(!canManageRoles())return toast('শুধুমাত্র Super Admin এই কাজ করতে পারবেন।');
 if(uid===user.uid)return toast('নিরাপত্তার জন্য নিজের Role/Status পরিবর্তন করা যাবে না।');
 const target=cache.find(x=>x.id===uid);if(!target)return;
 $('#adminModalContent').innerHTML=`<h2>Administrator permission update</h2><p>${esc(target.email||target.fullName||uid)}</p><form id="roleForm"><div class="form-grid-admin"><label>Role<select name="role">${['member','editor','admin','super_admin'].map(x=>`<option value="${x}" ${target.role===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Account status<select name="accountStatus">${['pending','approved','suspended'].map(x=>`<option value="${x}" ${target.accountStatus===x?'selected':''}>${x}</option>`).join('')}</select></label></div><div class="modal-actions"><button type="button" class="admin-btn secondary" id="cancelRole">Cancel</button><button class="admin-btn" id="saveRole">Update permission</button></div></form>`;
 $('#adminModal').classList.remove('hidden');lockBodyScroll('admin-modal');lockBodyScroll('admin-modal');$('#cancelRole').onclick=closeModal;
 $('#roleForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),save=$('#saveRole');save.disabled=true;
  try{const role=fd.get('role'),accountStatus=fd.get('accountStatus'),userRef=doc(db,'users',uid),donorRef=doc(db,'donors',uid),donorSnap=await getDoc(donorRef),batch=writeBatch(db);batch.update(userRef,{role,accountStatus,updatedAt:serverTimestamp()});if(donorSnap.exists()){const consentToDirectory=accountStatus==='approved'&&target.consentToDirectoryRequested===true;batch.update(donorRef,{verificationStatus:accountStatus,accountStatus,consentToDirectory,updatedAt:serverTimestamp()});}await batch.commit();
   await log('update-role','users',uid);closeModal();toast('Permission successfully updated');await loadModule('users');
  }catch(err){console.error('Permission update failed:',err);toast('Permission update failed: '+err.message)}finally{save.disabled=false}
 };
}
function closeModal(){
  $('#adminModal').classList.add('hidden');
  unlockBodyScroll('admin-modal');
}
async function removeRecord(key,id){if(!confirm('এই রেকর্ডটি স্থায়ীভাবে মুছে ফেলবেন?'))return;try{await deleteDoc(doc(db,modules[key].col,id));await log('delete',key,id);toast('রেকর্ড মুছে ফেলা হয়েছে');loadModule(key)}catch(e){toast('মুছে ফেলা যায়নি: '+e.message)}}
function cmsPage(){
 const fields=[
  ['heroHeading','Hero Heading','text'],['heroSubtitle','Hero Subtitle','text'],['heroDescription','Hero Description','textarea'],
  ['aboutText','About Organization','textarea'],['mission','Mission','textarea'],['vision','Vision','textarea'],
  ['address','Address','text'],['phone','Phone','tel'],['email','Email','email'],
  ['facebook','Facebook URL','url'],['youtube','YouTube URL','url'],['footerDescription','Footer Description','textarea']
 ];
 const input=(name,label,type,lang='bn')=>`<label>${label}${lang==='en'?' (English)':''}${type==='textarea'?`<textarea name="${name}" ${name==='email'?'':''}></textarea>`:`<input name="${name}" type="${type}" ${type==='url'?'inputmode="url"':''} ${type==='tel'?'inputmode="tel"':''}>`}</label>`;
 const rows=fields.map(([key,label,type])=>`${input(key,label,type)}${input(`${key}_en`,label,type,'en')}`).join('');
 $('#adminContent').innerHTML=pageHead('Website Content','হোমপেজ, পরিচিতি, যোগাযোগ ও ব্র্যান্ড সেটিংস')+`<div class="admin-panel"><h3>Homepage / About / Contact</h3><p class="muted">সব কনটেন্ট Firestore-এর settings/site document-এ সংরক্ষিত হবে। বাংলা ও English কনটেন্ট আলাদাভাবে যোগ করতে পারবেন। English ঘর খালি থাকলে বাংলা কনটেন্ট দেখানো হবে।</p><form id="cmsForm" class="form-grid-admin">${rows}<div class="full"><button class="admin-btn" id="cmsSave" type="submit">কনটেন্ট সংরক্ষণ</button><p id="cmsStatus" class="muted" role="status" aria-live="polite"></p></div></form></div>`;
 const form=$('#cmsForm'),save=$('#cmsSave'),status=$('#cmsStatus');
 getDoc(doc(db,'settings','site')).then(s=>{if(!s.exists())return;const data=s.data();Object.entries(data).forEach(([k,v])=>{const el=form.elements.namedItem(k);if(el&&typeof v==='string')el.value=v;});}).catch(e=>{status.textContent='আগের কনটেন্ট লোড করা যায়নি: '+e.message;});
 form.onsubmit=async e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  for(const key of ['facebook','youtube']){const raw=String(data[key]||'').trim();if(raw){try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol))throw new Error();}catch{status.textContent=`সঠিক ${key==='facebook'?'Facebook':'YouTube'} URL দিন।`;form.elements.namedItem(key).focus();return;}}}
  if(data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)){status.textContent='সঠিক ইমেইল ঠিকানা দিন।';form.elements.namedItem('email').focus();return;}
  if(data.phone&&!/^[+()\d\s-]{7,20}$/.test(data.phone)){status.textContent='সঠিক ফোন নম্বর দিন।';form.elements.namedItem('phone').focus();return;}
  save.disabled=true;save.textContent='সংরক্ষণ হচ্ছে…';status.textContent='';
  try{data.updatedAt=serverTimestamp();await setDoc(doc(db,'settings','site'),data,{merge:true});await log('update','cms','site');status.textContent='সব Website Content সফলভাবে সংরক্ষণ হয়েছে। Public page refresh করলে আপডেট দেখা যাবে।';toast('ওয়েবসাইট কনটেন্ট সংরক্ষিত হয়েছে');}
  catch(x){status.textContent='সংরক্ষণ ব্যর্থ: '+x.message;toast(x.message);}
  finally{save.disabled=false;save.textContent='কনটেন্ট সংরক্ষণ';}
 };
}
function settingsPage(){$('#adminContent').innerHTML=pageHead('Settings','প্রশাসনিক অ্যাকাউন্ট ও সিস্টেম সেটিংস')+`<section class="admin-panel"><h3>Admin Profile</h3><p><b>${esc(user.email)}</b></p><p>Role: <span class="status active">${esc(profile.role)}</span></p><p class="muted">Super Admin Firestore Security Rules-এর মাধ্যমে অনুমোদিত সদস্যের Role ও Account Status পরিবর্তন করতে পারবেন।</p><button class="admin-btn secondary" id="changePassword">পাসওয়ার্ড রিসেট ইমেইল</button></section><section class="admin-panel"><h3>System notes</h3><p class="muted">ছবি public/img/ ফোল্ডারে ম্যানুয়ালি যোগ করুন এবং /img/ দিয়ে শুরু হওয়া path ব্যবহার করুন। ছবি না পাওয়া গেলে placeholder দেখানো হবে।</p></section>`;$('#changePassword').onclick=async()=>{try{await sendPasswordResetEmail(auth,user.email);toast('পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে')}catch(e){toast(e.message)}}}
function go(k){active=k;document.querySelectorAll('#adminNav [data-module]').forEach(b=>b.classList.toggle('active',b.dataset.module===k));$('#pageTitle').textContent=k==='dashboard'?'Dashboard':(modules[k]?.title||({cms:'Website Content',settings:'Settings'}[k]));$('#pageSubtitle').textContent='Rokter Bondhon Jamalpur';$('#adminSidebar').classList.remove('open');if(k==='dashboard')dashboard();else loadModule(k);}
$('#adminLoginForm').onsubmit=async e=>{e.preventDefault();if(!firebaseConfigured)return $('#loginError').textContent='Firebase configuration পাওয়া যায়নি।';const f=new FormData(e.target);$('#loginSubmit').disabled=true;try{await signInWithEmailAndPassword(auth,f.get('email'),f.get('password'));}catch(x){$('#loginError').textContent=x.message}finally{$('#loginSubmit').disabled=false}};
$('#togglePassword').onclick=()=>{const p=$('#adminPassword');p.type=p.type==='password'?'text':'password'};$('#resetPassword').onclick=async()=>{const email=$('#adminLoginForm [name=email]').value;if(!email)return $('#loginError').textContent='আগে ইমেইল লিখুন';try{await sendPasswordResetEmail(auth,email);$('#loginError').textContent='রিসেট ইমেইল পাঠানো হয়েছে'}catch(e){$('#loginError').textContent=e.message}};
$('#adminLogout').onclick=async()=>{if(user)await log('logout','auth',user.uid);await signOut(auth)};$('#sidebarToggle').onclick=()=>{
  const sidebar=$('#adminSidebar');
  const opening=!sidebar.classList.contains('open');
  sidebar.classList.toggle('open',opening);
  if(opening) lockBodyScroll('admin-sidebar');
  else unlockBodyScroll('admin-sidebar');
};$('#modalClose').onclick=closeModal;$('#adminModal').onclick=e=>{if(e.target.id==='adminModal')closeModal()};$('#adminNav').onclick=e=>{const b=e.target.closest('[data-module]');if(b)go(b.dataset.module)};$('#adminContent').onclick=e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)};
onAuthStateChanged(auth,async u=>{user=u;if(!u){$('#adminApp').classList.add('hidden');$('#adminLogin').classList.remove('hidden');return}try{const s=await getDoc(doc(db,'users',u.uid));profile=s.exists()?s.data():null;if(!profile||!['super_admin','admin','editor'].includes(profile.role)||profile.accountStatus!=='approved'){await signOut(auth);$('#loginError').textContent='এই অ্যাকাউন্টের Admin Panel ব্যবহারের অনুমতি নেই।';return}$('#adminLogin').classList.add('hidden');$('#adminApp').classList.remove('hidden');$('#adminName').textContent=profile.fullName||u.email;$('#adminRole').textContent=profile.role.replace('_',' ');$('#adminInitial').textContent=(profile.fullName||u.email||'A').charAt(0).toUpperCase();document.querySelectorAll('#adminNav [data-module]').forEach(b=>{if(profile.role==='editor'&&['committeeMembers','advisors','bloodDonors','bloodRequests','contactMessages','users','activityLogs','settings'].includes(b.dataset.module))b.classList.add('hidden');if(profile.role==='admin'&&b.dataset.module==='users')b.classList.add('hidden')});await log('login','auth',u.uid);go('dashboard')}catch(e){await signOut(auth);$('#loginError').textContent='প্রোফাইল যাচাই করা যায়নি: '+e.message}});

// Centralized admin overlay dismissal and mobile sidebar behavior.
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    const modal = $('#adminModal');
    if (modal && !modal.classList.contains('hidden')) closeModal();
    const sidebar = $('#adminSidebar');
    if (sidebar?.classList.contains('open')) {
      sidebar.classList.remove('open');
      unlockBodyScroll('admin-sidebar');
    }
  }
});
document.addEventListener('click', event => {
  const sidebar = $('#adminSidebar');
  const toggle = $('#sidebarToggle');
  if (sidebar?.classList.contains('open') &&
      !sidebar.contains(event.target) && !toggle?.contains(event.target)) {
    sidebar.classList.remove('open');
    unlockBodyScroll('admin-sidebar');
  }
});
