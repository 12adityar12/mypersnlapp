// Device-only six-digit PIN gate. Existing MyLife records remain in mylife-premium-v1.
const PIN_KEY="mylife-device-pin-v1";
const PIN_ITERATIONS=150000;
function pinHash(pin,salt){
  const enc=new TextEncoder();
  return crypto.subtle.importKey("raw",enc.encode(pin),"PBKDF2",false,["deriveBits"])
    .then(k=>crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:PIN_ITERATIONS,hash:"SHA-256"},k,256))
    .then(bits=>Array.from(new Uint8Array(bits)).map(x=>x.toString(16).padStart(2,"0")).join(""));
}
function pinScreen(mode,message=""){
  document.body.classList.add("auth-locked");
  const title=mode==="setup"?"Create your MyLife PIN":"Unlock MyLife";
  const desc=mode==="setup"?"Set a 6-digit PIN to protect this app on this device.":"Enter your 6-digit PIN to continue.";
  document.getElementById("authTitle").textContent=title;
  document.getElementById("authDesc").textContent=desc;
  document.getElementById("authMessage").textContent=message;
  document.getElementById("authConfirmWrap").classList.toggle("hidden",mode!=="setup");
  document.getElementById("authPin").value="";
  document.getElementById("authConfirm").value="";
  document.getElementById("authSubmit").textContent=mode==="setup"?"Save PIN":"Unlock";
  document.getElementById("authPin").focus();
}
async function saveNewPin(pin){
  const salt=Array.from(crypto.getRandomValues(new Uint8Array(16))).map(x=>x.toString(16).padStart(2,"0")).join("");
  const hash=await pinHash(pin,salt);
  localStorage.setItem(PIN_KEY,JSON.stringify({salt,hash,iterations:PIN_ITERATIONS}));
}
async function initPinGate(){
  const form=document.getElementById("authForm");
  const button=document.getElementById("authSubmit");
  const pinInput=document.getElementById("authPin");
  const saved=localStorage.getItem(PIN_KEY);
  let busy=false;
  form.noValidate=true;
  pinInput.setAttribute("autocomplete","new-password");
  pinScreen(saved?"unlock":"setup");
  const unlock=async()=>{
    if(busy)return;
    busy=true;
    button.disabled=true;
    button.textContent="Checking…";
    document.getElementById("authMessage").textContent="Checking your PIN…";
    const pin=pinInput.value.trim();
    const confirm=document.getElementById("authConfirm").value.trim();
    try{
      if(!/^\d{6}$/.test(pin)){
        pinScreen(saved?"unlock":"setup","Enter exactly 6 digits.");
        return;
      }
      if(!saved){
        if(pin!==confirm){
          pinScreen("setup","PINs do not match. Try again.");
          return;
        }
        await saveNewPin(pin);
        document.body.classList.remove("auth-locked");
        return;
      }
      const record=JSON.parse(localStorage.getItem(PIN_KEY)||"null");
      if(!record||!record.salt||!record.hash){
        pinScreen("unlock","PIN data is unavailable on this device. Your records have not been changed.");
        return;
      }
      const hash=await pinHash(pin,record.salt);
      if(hash!==record.hash){
        pinScreen("unlock","Incorrect PIN. Try again.");
        return;
      }
      document.body.classList.remove("auth-locked");
    }catch(err){
      pinScreen(saved?"unlock":"setup","PIN check failed. Please try again.");
    }finally{
      busy=false;
      button.disabled=false;
      button.textContent=saved?"Unlock":"Save PIN";
    }
  };
  form.addEventListener("submit",e=>{
    e.preventDefault();
    unlock();
  });
  button.addEventListener("click",e=>{
    e.preventDefault();
    unlock();
  });
}
window.lockMyLife=()=>pinScreen("unlock","MyLife is locked.");
window.changeMyLifePin=async()=>{
  const oldPin=prompt("Enter your current 6-digit PIN");
  if(oldPin===null)return;
  if(!/^\d{6}$/.test(oldPin)){alert("Enter exactly 6 digits.");return}
  const record=JSON.parse(localStorage.getItem(PIN_KEY)||"null");
  if(!record||await pinHash(oldPin,record.salt)!==record.hash){alert("Current PIN is incorrect.");return}
  const next=prompt("Enter your new 6-digit PIN");
  if(next===null)return;
  const confirm=prompt("Confirm your new 6-digit PIN");
  if(!/^\d{6}$/.test(next)||next!==confirm){alert("New PINs must match and contain exactly 6 digits.");return}
  await saveNewPin(next);
  alert("MyLife PIN updated on this device.");
};
initPinGate();
const REMINDER_KEY="mylife-reminders-v1";
const DEFAULT_REMINDERS={morningEnabled:true,morningTime:"07:30",eveningEnabled:true,eveningTime:"20:30"};
function getReminderSettings(){try{return {...DEFAULT_REMINDERS,...JSON.parse(localStorage.getItem(REMINDER_KEY)||"{}")}}catch(e){return {...DEFAULT_REMINDERS}}}
function saveReminderSettings(){const s={morningEnabled:$("morningEnabled").checked,morningTime:$("morningTime").value||"07:30",eveningEnabled:$("eveningEnabled").checked,eveningTime:$("eveningTime").value||"20:30"};localStorage.setItem(REMINDER_KEY,JSON.stringify(s));$("reminderStatus").textContent="Reminder preferences saved on this device.";checkMyLifeReminders()}
async function enableMyLifeNotifications(){if(!("Notification"in window)){$("reminderStatus").textContent="Notifications are not supported by this browser.";return}try{const p=await Notification.requestPermission();$("reminderStatus").textContent=p==="granted"?"Notifications enabled. Reminders can appear while MyLife is open.":p==="denied"?"Notifications are blocked. Allow them in browser or Android site settings.":"Notification permission was not granted.";if(p==="granted")checkMyLifeReminders()}catch(e){$("reminderStatus").textContent="Could not enable notifications in this browser."}}
async function sendMyLifeReminder(title,body){try{if("serviceWorker"in navigator){const reg=await navigator.serviceWorker.ready;await reg.showNotification(title,{body,icon:"./icons/icon-192.png",badge:"./icons/icon-192.png",tag:"mylife-reminder"})}else if("Notification"in window&&Notification.permission==="granted"){new Notification(title,{body})}else{toast(body)}}catch(e){toast(body)}}
function checkMyLifeReminders(){const s=getReminderSettings(),now=new Date(),hhmm=now.toTimeString().slice(0,5),day=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0"),sent=JSON.parse(localStorage.getItem("mylife-reminders-sent-v1")||"{}");const items=[{key:"morning",enabled:s.morningEnabled,time:s.morningTime,title:"Good morning",body:"Take a moment for your morning routine."},{key:"evening",enabled:s.eveningEnabled,time:s.eveningTime,title:"Evening reflection",body:"Pause, reflect and prepare for a restful evening."}];for(const x of items){const stamp=day+"-"+x.key;if(x.enabled&&x.time===hhmm&&sent[stamp]!==true){sent[stamp]=true;localStorage.setItem("mylife-reminders-sent-v1",JSON.stringify(sent));if("Notification"in window&&Notification.permission==="granted")sendMyLifeReminder(x.title,x.body);else toast(x.body+" Enable notifications in Daily routine.")}}}
function populateReminderControls(){if(!$("morningEnabled"))return;const s=getReminderSettings();$("morningEnabled").checked=!!s.morningEnabled;$("morningTime").value=s.morningTime;$("eveningEnabled").checked=!!s.eveningEnabled;$("eveningTime").value=s.eveningTime;$("reminderStatus").textContent=("Notification"in window)?"Notification permission: "+Notification.permission:"Notifications are not supported by this browser."}
const STORE="mylife-premium-v1";
let data=JSON.parse(localStorage.getItem(STORE)||"null")||{habits:[{id:1,name:"Morning walk or exercise",done:true},{id:2,name:"Meditation",done:true},{id:3,name:"Healthy meals",done:false},{id:4,name:"Learning or reading",done:false},{id:5,name:"Evening reflection",done:false}],entries:[],water:5};
const $=id=>document.getElementById(id);const main=$("appMain"),sub=$("subPage");
function persist(){localStorage.setItem(STORE,JSON.stringify(data));render()}
function updateDashboardDate(){const now=new Date(),hour=now.getHours(),greeting=hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";const eyebrow=$("todayEyebrow"),date=$("todayDate"),title=$("greetingTitle");if(eyebrow)eyebrow.textContent=now.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"}).toUpperCase();if(date)date.textContent=now.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});if(title)title.innerHTML=greeting+",<br><em>make it count.</em>"}
function render(){let n=data.habits.filter(x=>x.done).length,p=data.habits.length?Math.round(n/data.habits.length*100):0;$("habitCount").textContent=`${n} of ${p?data.habits.length:0} done`;$("goalPct").textContent=p+"%";$("goalArc").style.strokeDashoffset=264-(264*p/100);$("habitList").innerHTML=data.habits.map(h=>`<label class="habit-row ${h.done?"done":""}"><input type="checkbox" data-id="${h.id}" ${h.done?"checked":""}><span>${esc(h.name)}</span></label>`).join("");$("waterValue").textContent=`${data.water}/8`}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function toast(s){let t=$("toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2000)}
$("habitList").addEventListener("change",e=>{let h=data.habits.find(x=>x.id===+e.target.dataset.id);if(h){h.done=e.target.checked;persist()}});
function modal(title,fields,cb){
 $("sheetTitle").textContent=title;
 $("fields").innerHTML=fields.map(f=>'<div class="field"><label for="'+f.id+'">'+f.label+'</label>'+(f.area?'<textarea id="'+f.id+'" rows="3" placeholder="'+(f.ph||"")+'"></textarea>':'<input id="'+f.id+'" type="'+(f.type||"text")+'" placeholder="'+(f.ph||"")+'" '+(f.step?'step="'+f.step+'"':"")+' '+(f.type==="number"?'min="0" inputmode="decimal"':"")+'></div>').join("")+'<p id="entryError" class="auth-message" role="alert"></p>';
 $("overlay").classList.remove("hidden");
 $("entryForm").onsubmit=e=>{
  e.preventDefault();
  const button=$("entryForm").querySelector('button[type="submit"]');
  const values={};
  for(const f of fields){const el=$(f.id);values[f.id]=el?el.value.trim():""}
  if(!fields.some(f=>values[f.id]!== "")){
   $("entryError").textContent="Please enter at least one value before saving.";
   return;
  }
  for(const f of fields){if(f.type==="number"&&values[f.id]!==""&&(!Number.isFinite(Number(values[f.id]))||Number(values[f.id])<0)){
   $("entryError").textContent="Please enter a valid non-negative number for "+f.label+".";
   $(f.id).focus();return;
  }}
  if(button)button.disabled=true;
  try{
   cb(values);
   $("overlay").classList.add("hidden");
   $("entryError").textContent="";
  }catch(err){
   console.error("MyLife save failed",err);
   $("entryError").textContent="Could not save this entry. Please try again.";
   if(button)button.disabled=false;
  }
 };
}$("closeSheet").onclick=()=>$("overlay").classList.add("hidden");$("overlay").onclick=e=>{if(e.target===$("overlay"))$("overlay").classList.add("hidden")};
$("addHabit").onclick=()=>modal("Create a habit",[{id:"name",label:"Habit name",ph:"e.g. Stretch for 10 minutes"}],v=>{if(v.name){data.habits.push({id:Date.now(),name:v.name,done:false});persist();toast("Habit added")}});
function openEntry(type){
 const cfg={
  health:["Health record",[{id:"weight",label:"Weight (kg)",type:"number",step:"0.1"},{id:"sleep",label:"Sleep (hours)",type:"number",step:"0.1"},{id:"note",label:"Symptoms or notes",area:true}]],
  activity:["Activity log",[{id:"steps",label:"Steps",type:"number"},{id:"name",label:"Activity",ph:"Walking, yoga, workout"},{id:"duration",label:"Duration (minutes)",type:"number"}]],
  nutrition:["Food diary",[{id:"meal",label:"Meal",ph:"Breakfast, lunch, dinner"},{id:"food",label:"What did you eat?",area:true},{id:"notes",label:"Notes"}]],
  wellness:["Mood check-in",[{id:"mood",label:"How are you feeling?",ph:"Calm, happy, tired..."},{id:"note",label:"Anything on your mind?",area:true}]],
  reflection:["Daily reflection",[{id:"note",label:"What went well today?",area:true}]]
 };
 const selected=cfg[type];
 if(!selected){toast("This entry type is not available.");return}
 const [title,fields]=selected;
 modal(title,fields,v=>{
  const entry={id:Date.now(),type,date:new Date().toISOString(),...v};
  data.entries.push(entry);
  localStorage.setItem(STORE,JSON.stringify(data));
  render();
  if(type==="health"&&!sub.classList.contains("hidden"))go("health");
  toast("Saved to this device");
 });
}
function healthPageMarkup(){
 const records=data.entries.filter(e=>e.type==="health").sort((a,b)=>new Date(b.date)-new Date(a.date));
 const latestWeight=records.find(e=>e.weight!==undefined&&String(e.weight).trim()!=="");
 const latestSleep=records.find(e=>e.sleep!==undefined&&String(e.sleep).trim()!=="");
 const latestNote=records.find(e=>e.note!==undefined&&String(e.note).trim()!=="");
 const weight=latestWeight?esc(String(latestWeight.weight)+" kg"):"Not recorded yet";
 const sleep=latestSleep?esc(String(latestSleep.sleep)+" hours"):"Not recorded yet";
 const note=latestNote?esc(String(latestNote.note)):"No notes yet";
 const history=records.length?records.map(e=>{
  const date=new Date(e.date).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
  const details=[e.weight!==""&&e.weight!=null?esc(e.weight+" kg"):"",e.sleep!==""&&e.sleep!=null?esc(e.sleep+" h sleep"):"",e.note?esc(e.note):""].filter(Boolean).join(" · ");
  return '<div class="sub-row health-history-row"><span><b>'+date+'</b><small>'+(details||"Health entry")+'</small></span></div>';
 }).join(""):'<p class="empty-state">Your health history will appear here after you add your first record.</p>';
 return '<div class="sub-card"><h3>Latest measurements</h3><div class="sub-row"><span>Weight</span><b>'+weight+'</b></div><div class="sub-row"><span>Sleep</span><b>'+sleep+'</b></div><div class="sub-row"><span>Symptoms & notes</span><b>'+note+'</b></div></div><div class="sub-card"><h3>Health history ('+records.length+')</h3>'+history+'</div><div class="sub-card"><h3>Health records</h3><p>Add measurements, symptom notes and report summaries. Records are stored only on this device.</p><button class="primary" onclick="openEntry(\'health\')">＋ Add health record</button></div>';
}

const pages={
health:["Health overview","Keep your health information and personal measurements together.",healthPageMarkup()],
activity:["Movement & fitness","Track walks, workouts, yoga and other movement.",`<div class="sub-card"><h3>This week's activity</h3><div class="chart">${[45,68,52,84,60,72,40].map(h=>`<div class="bar" style="height:${h}%"></div>`).join("")}</div><p>Sample chart — connect Health Connect in a future version for automatic activity data.</p></div><button class="primary" onclick="openEntry('activity')">＋ Log activity</button>`],
nutrition:["Food & hydration","Build awareness of your meals and water intake.",`<div class="sub-card"><h3>Water intake</h3><div class="sub-row"><span>Glasses today</span><b id="waterSub">${data.water} / 8</b></div><button class="secondary" onclick="addWater()">＋ Add a glass</button></div><div class="sub-card"><h3>Food diary</h3><p>Record meals, snacks and notes. Nutrition estimates can be added later.</p><button class="primary" onclick="openEntry('nutrition')">＋ Add meal</button></div>`],
routine:["Your daily routine","Build a steady rhythm with habits and gentle reminders.",`<div class='sub-card'><h3>Today&#39;s habits</h3><p>Tick off habits on your home dashboard, or add new ones there.</p><button class='primary' onclick='go(&quot;home&quot;)'>View today&#39;s habits</button></div><div class='sub-card'><h3>Daily reminders</h3><p class='reminder-note'>Reminders can notify you while MyLife is open. Scheduled notifications after the app/browser is fully closed are not supported in this version.</p><div class='reminder-row'><div><b>Morning check-in</b><small>Start your day mindfully</small></div><input id='morningEnabled' type='checkbox'></div><label class='reminder-time-label' for='morningTime'>Morning reminder time</label><input class='reminder-time' id='morningTime' type='time'><div class='reminder-row'><div><b>Evening reflection</b><small>Review your day and unwind</small></div><input id='eveningEnabled' type='checkbox'></div><label class='reminder-time-label' for='eveningTime'>Evening reminder time</label><input class='reminder-time' id='eveningTime' type='time'><button class='primary' onclick='saveReminderSettings()'>Save reminder settings</button><button class='secondary reminder-permission' onclick='enableMyLifeNotifications()'>Enable notifications</button><p id='reminderStatus' class='reminder-status'></p></div>`],
wellness:["Mindfulness & mood","Make space for reflection, rest and emotional awareness.",`<div class="sub-card"><h3>Daily check-in</h3><p>A quick mood note can help you notice patterns over time.</p><button class="primary" onclick="openEntry('wellness')">＋ Check in</button></div><div class="sub-card"><h3>Journal</h3><button class="secondary" onclick="openEntry('reflection')">Write a reflection</button></div>`],
growth:["Personal growth","Keep track of reading, learning and meaningful goals.",`<div class="sub-card"><h3>Learning time</h3><p>Track a small learning goal each day and build consistency.</p><button class="primary" onclick="openEntry('reflection')">＋ Add a note</button></div>`],
insights:["Your insights","A clearer picture of your habits emerges over time.",`<div class="sub-card"><h3>Activity consistency</h3><div class="chart">${[35,55,42,72,62,85,58].map(h=>`<div class="bar" style="height:${h}%"></div>`).join("")}</div><p>Illustrative sample visualization. Real trends will use your saved entries.</p></div><div class="sub-card"><h3>Your data</h3><div class="sub-row"><span>Saved entries</span><b>${data.entries.length}</b></div><div class="sub-row"><span>Habits created</span><b>${data.habits.length}</b></div></div>`],
assistant:["MyLife AI","Your AI companion will help you explore your own health and lifestyle data.",`<div class="sub-card"><h3>Coming in a later phase</h3><p>Ask questions about your routines, summarize your weekly progress and explore patterns. AI will only access information you choose to share.</p><p><b>Example prompts</b></p><div class="sub-row">How consistent was I this week?</div><div class="sub-row">Help me plan a balanced routine.</div><div class="sub-row">Summarize my recent activity.</div></div>`],
profile:["Your profile","Personalize your MyLife experience.",`<div class="sub-card"><h3>Privacy & device lock</h3><p>Your entries stay in this browser on this device. MyLife asks for your PIN whenever the app is reopened. There is no email or cloud login.</p><button class="primary" onclick="lockMyLife()">Lock MyLife now</button><button class="secondary" onclick="changeMyLifePin()">Change 6-digit PIN</button></div><div class="sub-card"><h3>Your data</h3><p>Export a copy of your personal records before clearing browser data.</p><button class="secondary" onclick="exportData()">Export my data</button></div>`]
};
function go(view){document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===view));if(view==="home"){main.classList.remove("hidden");sub.classList.add("hidden");window.scrollTo(0,0);return}main.classList.add("hidden");sub.classList.remove("hidden");let [title,desc,body]=pages[view]||pages.home;if(view==="health")body=healthPageMarkup();sub.innerHTML=`<div class="eyebrow">MYLIFE / ${view.toUpperCase()}</div><h1>${title}</h1><p>${desc}</p>${body}<button class="secondary" onclick="go('home')">← Back to home</button>`;if(view==="routine")populateReminderControls();window.scrollTo(0,0)}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.view)));
$("quickAdd").onclick=()=>modal("What would you like to add?",[{id:"kind",label:"Choose a type",ph:"Health, activity, food or mood"}],v=>{let k=v.kind.toLowerCase();let t=k.includes("health")?"health":k.includes("activ")?"activity":k.includes("food")||k.includes("meal")?"nutrition":"wellness";openEntry(t)});
$("profileBtn").onclick=()=>go("profile");$("notifBtn").onclick=()=>toast("You're all caught up");
function addWater(){data.water=Math.min(8,data.water+1);persist();go("nutrition");toast("Water intake updated")}
function exportData(){let blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="mylife-data.json";a.click();URL.revokeObjectURL(url)}
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
updateDashboardDate();
render();
checkMyLifeReminders();
setInterval(checkMyLifeReminders,20000);