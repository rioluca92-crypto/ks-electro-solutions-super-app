const pageNames={dashboard:"Dashboard",attendance:"Attendance",employees:"Employees & HR",payroll:"Payroll",projects:"Projects & Sites",materials:"Materials & Inventory",documents:"Documents & Forms",accounts:"Accounts & Expenses",reports:"Reports & Analytics"};
const contentRoot=document.getElementById("pageContent");
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let currentAdmin=null;
let authBusy=false;
function setNotice(message,type="info"){
 const node=document.getElementById("appNotice");
 if(node){node.textContent=message;node.className="auth-message "+type;}
}
function renderSignIn(message="Sign in with your Admin account to open the workspace."){
 document.getElementById("pageCrumb").textContent="/ Admin sign in";
 document.getElementById("sideNav").hidden=true;
 document.getElementById("avatarButton").textContent="KS";
 contentRoot.innerHTML='<div class="auth-wrap"><div class="auth-card"><div class="auth-brand"><span class="brand-mark">KS</span><div><strong>KS ELECTRO SOLUTIONS</strong><small>SUPER APP ADMINISTRATION</small></div></div><p class="eyebrow">SECURE WORKSPACE</p><h1>Admin sign in</h1><p class="muted">Use the Admin email and password created in the new Supabase project.</p><form id="adminLoginForm" class="auth-form"><label for="adminEmail">Admin email</label><input id="adminEmail" type="email" autocomplete="username" value="kselectrosolutions@gmail.com" required><label for="adminPassword">Password</label><input id="adminPassword" type="password" autocomplete="current-password" placeholder="Enter your password" required><button class="primary-button" id="adminLoginButton" type="submit">Sign in securely →</button><div id="appNotice" class="auth-message">'+escapeHtml(message)+'</div></form><p class="auth-footnote">Only an active Admin profile can access this dashboard. Your password is checked by Supabase Auth and is never stored in this app.</p></div></div>';
 document.getElementById("adminLoginForm").addEventListener("submit",signInAdmin);
}
async function signInAdmin(event){
 event.preventDefault();
 if(!window.ksSupabase||authBusy)return;
 authBusy=true;
 const button=document.getElementById("adminLoginButton");
 button.disabled=true;button.textContent="Signing in…";
 const email=document.getElementById("adminEmail").value.trim();
 const password=document.getElementById("adminPassword").value;
 const {data,error}=await window.ksSupabase.auth.signInWithPassword({email,password});
 authBusy=false;
 if(error){button.disabled=false;button.textContent="Sign in securely →";setNotice(error.message,"error");return;}
 // The Supabase SIGNED_IN event loads and verifies the Admin profile.
}
async function loadAdmin(user){
 if(!user){currentAdmin=null;renderSignIn();return;}
 const {data:profile,error}=await window.ksSupabase.from("profiles").select("id,full_name,role,is_active").eq("id",user.id).maybeSingle();
 if(error||!profile||profile.role!=="admin"||!profile.is_active){
  await window.ksSupabase.auth.signOut();
  currentAdmin=null;
  renderSignIn(error?"Could not verify Admin access: "+error.message:"This account does not have an active Admin profile.");
  return;
 }
 currentAdmin={...profile,email:user.email};
 document.getElementById("sideNav").hidden=false;
 document.getElementById("avatarButton").textContent=(profile.full_name||"KS").trim().slice(0,2).toUpperCase();
 showPage("dashboard");
}
async function signOutAdmin(){
 if(window.ksSupabase)await window.ksSupabase.auth.signOut();
 currentAdmin=null;
 renderSignIn("You have signed out.");
}
function showPage(page){
 if(!currentAdmin){renderSignIn();return;}
 const name=pageNames[page]||"Dashboard";
 document.getElementById("pageCrumb").textContent="/ "+name;
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 document.getElementById("sidebar").classList.remove("open");
 if(page==="dashboard"){location.hash="";renderDashboard();return;}
 location.hash=page;
 if(page==="attendance"){renderAttendance();return;}
 const descriptions={employees:"Employee profiles, roles, onboarding and HR records.",payroll:"Salary structures, overtime, payslips and payroll summaries.",projects:"Project details, site assignments, progress and work records.",materials:"Material stock, handover, receiving, issue and return records.",documents:"Create editable company-branded documents and export them as PDF.",accounts:"Quotations, bills, receipts, expenses and payment tracking.",reports:"Operational summaries, attendance reports and business analytics."};
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">KS ELECTRO SOLUTIONS</p><h1>'+name+'</h1><p class="muted">'+descriptions[page]+'</p></div><span class="date-chip">Planned module</span></div><div class="notice"><span>✦</span><div><strong>Development roadmap</strong><p>This module will be implemented and tested in a later phase. No live records are connected yet.</p></div></div><button class="primary-button" style="margin-top:18px" id="backHome">← Back to dashboard</button>';
 document.getElementById("backHome").onclick=()=>showPage("dashboard");
}
function metricCard(label,value,caption,icon){return '<article class="admin-metric"><span class="metric-icon">'+icon+'</span><div><small>'+label+'</small><strong>'+value+'</strong><span>'+caption+'</span></div></article>';}
async function fetchCount(query){
 const {count,error}=await query;
 return error?{value:"—",error:error.message}:{value:count??0,error:null};
}
async function renderDashboard(){
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const who=escapeHtml(currentAdmin?.full_name||currentAdmin?.email||"Administrator");
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">ADMINISTRATION / OVERVIEW</p><h1>Master Dashboard</h1><p class="muted">Welcome back, '+who+'. Your live business overview.</p></div><span class="date-chip">'+new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric"}).format(new Date())+'</span></div><div class="admin-banner"><div><span class="hero-kicker">KS ELECTRO SOLUTIONS · ADMIN</span><h2>One workspace.<br>Every operation.</h2><p>Manage your people, sites and attendance from one secure place.</p></div><div class="admin-banner-mark">KS</div></div><div class="section-heading"><div><p class="eyebrow">LIVE DATABASE SUMMARY</p><h2>Today's operations</h2></div><button class="refresh-button" id="refreshDashboard">↻ Refresh</button></div><div class="admin-metrics" id="adminMetrics"><div class="metric-loading">Loading live records from your database…</div></div><div class="section-heading"><div><p class="eyebrow">QUICK ACCESS</p><h2>Business modules</h2></div></div><div class="module-grid"><button class="module-card" data-go="attendance"><span class="module-icon orange">◷</span><strong>Attendance</strong><small>GPS clock-in/out and site tracking</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="employees"><span class="module-icon purple">♙</span><strong>Employees & HR</strong><small>People, roles & employee records</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="payroll"><span class="module-icon green">₹</span><strong>Payroll</strong><small>Salary, payslips & payroll reports</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="projects"><span class="module-icon blue">▦</span><strong>Projects & Sites</strong><small>Project progress and site operations</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="materials"><span class="module-icon amber">▤</span><strong>Materials</strong><small>Stock, issue and receiving records</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="documents"><span class="module-icon pink">▧</span><strong>Documents & Forms</strong><small>Generate company documents</small><span class="card-arrow">↗</span></button></div><div class="notice"><span>✓</span><div><strong>Secure Admin session</strong><p>Signed in as '+escapeHtml(currentAdmin?.email||"Admin")+'. Summary values are read from the new KS Supabase database; zero means no records have been entered yet.</p></div></div>';
 document.getElementById("refreshDashboard").addEventListener("click",loadDashboardMetrics);
 await loadDashboardMetrics(today);
}
async function loadDashboardMetrics(today){
 const target=document.getElementById("adminMetrics");if(!target||!currentAdmin)return;
 target.innerHTML='<div class="metric-loading">Refreshing live records…</div>';
 const db=window.ksSupabase;
 const [employees,sites,attendance,pending]=await Promise.all([
  fetchCount(db.from("employees").select("id",{count:"exact",head:true}).eq("employment_status","active")),
  fetchCount(db.from("locations").select("id",{count:"exact",head:true}).eq("is_active",true)),
  fetchCount(db.from("attendance_logs").select("id",{count:"exact",head:true}).eq("work_date",today)),
  fetchCount(db.from("attendance_logs").select("id",{count:"exact",head:true}).eq("is_manual_entry",true).is("approved_at",null))
 ]);
 const values=[employees,sites,attendance,pending];
 target.innerHTML=metricCard("ACTIVE EMPLOYEES",employees.value,"Current employee records","♙")+metricCard("ACTIVE SITES",sites.value,"Configured work locations","⌖")+metricCard("TODAY'S ATTENDANCE",attendance.value,"Records for "+today,"◷")+metricCard("PENDING CORRECTIONS",pending.value,"Manual entries awaiting review","✓");
 const failures=values.filter(v=>v.error);
 if(failures.length){const notice=document.createElement("p");notice.className="metric-error";notice.textContent="Some totals could not load because database access is restricted or unavailable. Refresh after checking the connection.";target.appendChild(notice);}
}
function renderAttendance(){
 const today=new Intl.DateTimeFormat("en-IN",{dateStyle:"full",timeZone:"Asia/Kolkata"}).format(new Date());
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">PEOPLE OPERATIONS</p><h1>Attendance</h1><p class="muted">GPS-based site attendance and daily time records.</p></div><span class="date-chip">'+escapeHtml(today)+'</span></div><div class="attendance-grid"><section class="attendance-panel attendance-main"><div class="panel-heading"><div><span class="panel-icon">⌖</span><div><strong>Location verification</strong><small>GPS check before attendance punch</small></div></div><span class="status-pill pending" id="gpsState">Not checked</span></div><div class="gps-reading" id="gpsReading"><span class="gps-symbol">◎</span><strong>Location not checked</strong><p>Allow location access to check your current GPS position.</p></div><button class="primary-button gps-button" id="checkGps">Check my location</button><div class="rule-note">Geofence rule: within 200 metres of the assigned work site. GPS accuracy and location-jump checks will be enforced by the attendance service.</div></section><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">◷</span><div><strong>Today's attendance</strong><small>Admin view preview</small></div></div></div><div class="punch-state"><span class="muted">Current status</span><strong>Read-only overview</strong><small>Employee clock-in/out is not yet connected to the app.</small></div><div class="punch-actions"><button class="punch-button" disabled>Clock In</button><button class="punch-button secondary" disabled>Clock Out</button></div><p class="disabled-note">Employee sign-in, selfie capture and secure punch workflow are still being implemented.</p></section></div><div class="section-heading"><div><p class="eyebrow">ATTENDANCE FEATURES</p><h2>Module build checklist</h2></div></div><div class="attendance-features"><div><b>01</b><strong>GPS & 200 m geofence</strong><small>Location permission, accuracy and distance verification</small></div><div><b>02</b><strong>Selfie verification</strong><small>Camera capture with time and employee watermark</small></div><div><b>03</b><strong>Daily attendance</strong><small>Present, absent, half-day, holiday and shift rules</small></div><div><b>04</b><strong>Supervisor dashboard</strong><small>Site-wise live attendance and correction approvals</small></div><div><b>05</b><strong>Overtime & payroll</strong><small>Location-wise OT and monthly paid-day calculations</small></div><div><b>06</b><strong>History & exports</strong><small>Date filters, monthly summaries, PDF and Excel</small></div></div><div class="notice"><span>!</span><div><strong>Development preview only</strong><p>This GPS button tests browser location permission only. It does not save attendance or send location to a server. No clock-in/out record can be created yet.</p></div></div><button class="text-back" id="backHome">← Back to Master Dashboard</button>';
 document.getElementById("checkGps").addEventListener("click",checkGps);
 document.getElementById("backHome").addEventListener("click",()=>showPage("dashboard"));
}
function checkGps(){
 const button=document.getElementById("checkGps"),reading=document.getElementById("gpsReading"),state=document.getElementById("gpsState");
 if(!navigator.geolocation){reading.innerHTML='<strong>GPS is unavailable</strong><p>This browser does not support location services.</p>';state.textContent="Unavailable";state.className="status-pill pending";return;}
 button.disabled=true;button.textContent="Checking GPS…";state.textContent="Checking";state.className="status-pill pending";
 navigator.geolocation.getCurrentPosition(pos=>{
  const accuracy=Math.round(pos.coords.accuracy);
  reading.innerHTML='<span class="gps-symbol success">✓</span><strong>Location received</strong><p>Latitude: '+pos.coords.latitude.toFixed(6)+'<br>Longitude: '+pos.coords.longitude.toFixed(6)+'<br>GPS accuracy: ±'+accuracy+' metres</p>';
  state.textContent="GPS received";state.className="status-pill success";button.disabled=false;button.textContent="Check again";
 },err=>{
  const messages={1:"Location permission was denied. Allow location access in your browser settings.",2:"Your device could not determine a location. Turn on device Location and try again.",3:"Location request timed out. Try again in an open area."};
  reading.innerHTML='<strong>Could not get location</strong><p>'+escapeHtml(messages[err.code]||"Please check your device location settings.")+'</p>';
  state.textContent="Not verified";state.className="status-pill pending";button.disabled=false;button.textContent="Try GPS again";
 },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
}
document.getElementById("sideNav").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)showPage(b.dataset.page)});
document.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b)showPage(b.dataset.go)});
document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("avatarButton").addEventListener("click",signOutAdmin);
document.getElementById("year").textContent=new Date().getFullYear();
if(!window.ksSupabase){renderSignIn("Supabase client did not load. Check your internet connection and reload.");}
else{
 window.ksSupabase.auth.getSession().then(({data,error})=>{if(error)renderSignIn(error.message);else loadAdmin(data.session?.user||null);});
 window.ksSupabase.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_IN"&&session?.user)loadAdmin(session.user);if(event==="SIGNED_OUT"){currentAdmin=null;renderSignIn("You have signed out.");}});
}
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
