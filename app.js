const pageNames={dashboard:"Dashboard",attendance:"Attendance",employees:"Employees & HR",payroll:"Payroll",projects:"Projects & Sites",materials:"Materials & Inventory",documents:"Documents & Forms",accounts:"Accounts & Expenses",reports:"Reports & Analytics",settings:"Settings & Administration"};
const contentRoot=document.getElementById("pageContent");
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let currentAdmin=null;
let currentEmployee=null;
let authBusy=false;
function setNotice(message,type="info"){
 const node=document.getElementById("appNotice");
 if(node){node.textContent=message;node.className="auth-message "+type;}
}
function renderSignIn(message="Sign in with your company email and password.",type="info"){
 document.getElementById("pageCrumb").textContent="/ Sign in";
 document.getElementById("sideNav").hidden=true;
 document.getElementById("avatarButton").textContent="KS";
 contentRoot.innerHTML='<div class="auth-wrap"><div class="auth-card"><div class="auth-brand"><span class="brand-mark">KS</span><div><strong>KS ELECTRO SOLUTIONS</strong><small>SUPER APP ADMINISTRATION</small></div></div><p class="eyebrow">SECURE WORKSPACE</p><h1>Sign in</h1><p class="muted">Use your company email and password.</p><form id="adminLoginForm" class="auth-form"><label for="adminEmail">Company email</label><input id="adminEmail" type="email" autocomplete="username" value="kselectrosolutions@gmail.com" required><label for="adminPassword">Password</label><input id="adminPassword" type="password" autocomplete="current-password" placeholder="Enter your password" required><button class="primary-button" id="adminLoginButton" type="submit">Sign in securely →</button><button class="auth-link-button" id="forgotPasswordButton" type="button">Forgot password?</button><div id="appNotice" class="auth-message '+type+'">'+escapeHtml(message)+'</div></form><p class="auth-footnote">Only an active Admin profile can access this dashboard. Your password is checked by Supabase Auth and is never stored in this app.</p></div></div>';
 document.getElementById("adminLoginForm").addEventListener("submit",signInAdmin);
 document.getElementById("forgotPasswordButton").addEventListener("click",sendPasswordRecovery);
}
async function sendPasswordRecovery(){
 const email=document.getElementById("adminEmail")?.value.trim();
 if(!email){setNotice("Enter your company email first.","error");return;}
 const button=document.getElementById("forgotPasswordButton");button.disabled=true;button.textContent="Sending recovery email…";
 const redirectTo=new URL("./",window.location.href).href;
 const {error}=await window.ksSupabase.auth.resetPasswordForEmail(email,{redirectTo});
 button.disabled=false;button.textContent="Forgot password?";
 setNotice(error?"Could not send recovery email: "+error.message:"If the account exists, a password reset email has been sent. Open the newest email on this device.",error?"error":"success");
}
function renderPasswordReset(message="Choose a new password for your account.",type="info"){
 document.getElementById("pageCrumb").textContent="/ Set new password";
 document.getElementById("sideNav").hidden=true;
 contentRoot.innerHTML='<div class="auth-wrap"><div class="auth-card"><div class="auth-brand"><span class="brand-mark">KS</span><div><strong>KS ELECTRO SOLUTIONS</strong><small>ACCOUNT RECOVERY</small></div></div><p class="eyebrow">SECURE ACCOUNT</p><h1>Set new password</h1><p class="muted">Choose a strong password you have not used before.</p><form id="passwordResetForm" class="auth-form"><label for="newPassword">New password</label><input id="newPassword" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required><label for="confirmNewPassword">Confirm new password</label><input id="confirmNewPassword" type="password" autocomplete="new-password" minlength="8" placeholder="Enter it again" required><button class="primary-button" id="saveNewPassword" type="submit">Save new password</button><div id="appNotice" class="auth-message '+type+'">'+escapeHtml(message)+'</div></form></div></div>';
 document.getElementById("passwordResetForm").addEventListener("submit",saveNewPassword);
}
async function saveNewPassword(event){
 event.preventDefault();if(authBusy)return;
 const password=document.getElementById("newPassword").value;
 const confirm=document.getElementById("confirmNewPassword").value;
 if(password.length<8){setNotice("Use at least 8 characters.","error");return;}
 if(password!==confirm){setNotice("The passwords do not match.","error");return;}
 authBusy=true;const button=document.getElementById("saveNewPassword");button.disabled=true;button.textContent="Updating password…";
 const {error}=await window.ksSupabase.auth.updateUser({password});
 authBusy=false;button.disabled=false;button.textContent="Save new password";
 if(error){setNotice("Password update failed: "+error.message,"error");return;}
 await window.ksSupabase.auth.signOut();
 renderSignIn("Password updated successfully. Sign in with your new password.","success");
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
async function loadSignedInUser(user){
 if(!user){currentAdmin=null;currentEmployee=null;renderSignIn();return;}
 const {data:profile,error}=await window.ksSupabase.from("profiles").select("id,full_name,role,is_active").eq("id",user.id).maybeSingle();
 if(error||!profile||!profile.is_active){
  await window.ksSupabase.auth.signOut();currentAdmin=null;currentEmployee=null;
  renderSignIn(error?"Could not verify account: "+error.message:"This account is inactive or has no app profile.");return;
 }
 if(profile.role==="admin"){
  currentEmployee=null;currentAdmin={...profile,email:user.email};
  document.getElementById("sideNav").hidden=false;
  document.getElementById("avatarButton").textContent=(profile.full_name||"KS").trim().slice(0,2).toUpperCase();
  const savedPage=location.hash.replace(/^#/,"");const allowedPages=["dashboard","attendance","employees","payroll","projects","materials","documents","accounts","reports","settings"];showPage(allowedPages.includes(savedPage)?savedPage:"dashboard");return;
 }
 if(profile.role==="employee"){
  const {data:employee,error:employeeError}=await window.ksSupabase.from("employees").select("id,user_id,employee_code,full_name,designation,phone,email,employment_status,assigned_location_id,locations(name)").eq("user_id",user.id).maybeSingle();
  if(employeeError||!employee||employee.employment_status!=="active"){
   await window.ksSupabase.auth.signOut();currentAdmin=null;currentEmployee=null;
   renderSignIn(employeeError?"Could not load employee profile: "+employeeError.message:"No active employee record is linked to this login. Contact your Admin.");return;
  }
  currentAdmin=null;currentEmployee={...employee,email:user.email};
  document.getElementById("sideNav").hidden=true;
  document.getElementById("avatarButton").textContent=(employee.full_name||"KS").trim().slice(0,2).toUpperCase();
  renderEmployeeDashboard();return;
 }
 await window.ksSupabase.auth.signOut();currentAdmin=null;currentEmployee=null;
 renderSignIn("This account role is not permitted to use the workspace.");
}
let employeeAttendanceRows=[];
let employeeAttendanceBusy=false;
let employeeSelfieBlob=null;
let employeeSelfiePreviewUrl=null;
async function renderEmployeeDashboard(){
 const e=currentEmployee;if(!e)return;
 document.getElementById("pageCrumb").textContent="/ Employee dashboard";
 document.getElementById("sideNav").hidden=true;
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">KS ELECTRO SOLUTIONS · EMPLOYEE PORTAL</p><h1>Welcome, '+escapeHtml(e.full_name)+'</h1><p class="muted">Your personal work dashboard.</p></div><span class="date-chip">Employee</span></div><div class="employee-hero"><div><span class="hero-kicker">MY WORKSPACE</span><h2>'+escapeHtml(e.employee_code)+'</h2><p>'+escapeHtml(e.designation||"Team member")+'</p></div><span class="employee-hero-mark">KS</span></div><div class="employee-summary-grid"><article><small>EMPLOYEE CODE</small><strong>'+escapeHtml(e.employee_code)+'</strong></article><article><small>ASSIGNED SITE</small><strong>'+escapeHtml(e.locations?.name||"Not assigned")+'</strong></article><article><small>ACCOUNT STATUS</small><strong>Active</strong></article></div><section class="attendance-panel employee-punch-panel"><div class="panel-heading"><div><span class="panel-icon">⌖</span><div><strong>My Attendance</strong><small>GPS-verified site punch · Asia/Kolkata</small></div></div><span class="status-pill pending" id="employeePunchState">Loading</span></div><div class="employee-gps-reading" id="employeeGpsReading">GPS has not been checked. Allow location access when prompted.</div><div class="employee-selfie-box"><div><strong>Selfie verification</strong><small>Required for every clock-in and clock-out.</small></div><input id="employeeSelfieInput" type="file" accept="image/*" capture="user" hidden><button class="refresh-button" type="button" id="employeeSelfieCapture">Take selfie · Front camera</button><div class="employee-selfie-preview"><img id="employeeSelfiePreview" alt="Attendance selfie preview" hidden><span id="employeeSelfieStatus">No selfie captured yet.</span></div></div><div class="employee-punch-actions"><button class="primary-button" id="employeeClockIn" '+(!e.assigned_location_id?'disabled':'')+'>Clock In</button><button class="punch-button secondary" id="employeeClockOut" disabled>Clock Out</button><button class="refresh-button" id="employeeGpsCheck">Check GPS</button></div><p class="disabled-note" id="employeePunchNotice">Server verifies GPS accuracy (maximum 50 m) and distance from your assigned site geofence. A fresh selfie and GPS verification are required for every punch. This feature still needs device and site testing.</p></section><section class="attendance-panel employee-history-panel"><div class="panel-heading"><div><span class="panel-icon">▤</span><div><strong>My Attendance History</strong><small>Latest 30 attendance records</small></div></div><button class="refresh-button" id="employeeHistoryRefresh">↻ Refresh</button></div><div id="employeeAttendanceHistory" class="employee-attendance-history">Loading attendance history…</div></section><div class="notice"><span>✓</span><div><strong>Signed in securely</strong><p>'+escapeHtml(e.email||"")+' · Your employee account can only access its own permitted records.</p></div></div>';
 document.getElementById("employeeClockIn").addEventListener("click",()=>submitEmployeePunch("in"));
 document.getElementById("employeeClockOut").addEventListener("click",()=>submitEmployeePunch("out"));
 document.getElementById("employeeGpsCheck").addEventListener("click",()=>readEmployeeGps(false));
 document.getElementById("employeeSelfieCapture").addEventListener("click",()=>document.getElementById("employeeSelfieInput").click());
 document.getElementById("employeeSelfieInput").addEventListener("change",handleEmployeeSelfieSelection);
 document.getElementById("employeeHistoryRefresh").addEventListener("click",loadEmployeeAttendance);
 await loadEmployeeAttendance();
}
function employeeLocalDate(value){
 if(!value)return "—";
 return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric"}).format(new Date(value+"T00:00:00+05:30"));
}
function employeeLocalTime(value){
 if(!value)return "—";
 return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(value));
}
async function loadEmployeeAttendance(){
 const target=document.getElementById("employeeAttendanceHistory");if(!target||!currentEmployee)return;
 target.textContent="Loading attendance history…";
 const {data,error}=await window.ksSupabase.from("attendance_logs").select("id,work_date,clock_in,clock_out,status,total_minutes,shift_code,locations(name)").eq("employee_id",currentEmployee.id).order("work_date",{ascending:false}).limit(30);
 if(error){target.innerHTML='<p class="auth-message error">Could not load attendance history: '+escapeHtml(error.message)+'</p>';return;}
 employeeAttendanceRows=data||[];
 if(!employeeAttendanceRows.length)target.innerHTML='<div class="empty-employees"><strong>No attendance records yet</strong><p>Your approved GPS punches will appear here.</p></div>';
 else target.innerHTML=employeeAttendanceRows.map(row=>'<article class="employee-attendance-row"><div><strong>'+escapeHtml(employeeLocalDate(row.work_date))+'</strong><small>'+escapeHtml(row.locations?.name||"Assigned site")+' · '+escapeHtml(row.shift_code||"GENERAL")+'</small></div><div><strong>'+escapeHtml(employeeLocalTime(row.clock_in))+' – '+escapeHtml(employeeLocalTime(row.clock_out))+'</strong><small>'+escapeHtml(row.status||"present")+(row.total_minutes!==null?' · '+Math.floor(row.total_minutes/60)+'h '+(row.total_minutes%60)+'m':" · In progress")+'</small></div></article>').join("");
 const open=employeeAttendanceRows.find(row=>row.clock_in&&!row.clock_out);
 const state=document.getElementById("employeePunchState");
 const inButton=document.getElementById("employeeClockIn"),outButton=document.getElementById("employeeClockOut");
 if(state){state.textContent=open?"Clocked in":"Not clocked in";state.className="status-pill "+(open?"success":"pending");}
 if(inButton)inButton.disabled=!!open||!currentEmployee.assigned_location_id||employeeAttendanceBusy;
 if(outButton)outButton.disabled=!open||employeeAttendanceBusy;
 if(open){const notice=document.getElementById("employeePunchNotice");if(notice)notice.textContent="Clock-in recorded at "+employeeLocalTime(open.clock_in)+". Clock out from your assigned site when your shift ends. GPS accuracy must be 50 m or better."; }
}
function getEmployeePosition(){
 return new Promise((resolve,reject)=>{
  if(!navigator.geolocation){reject(new Error("Location services are not supported by this browser."));return;}
  navigator.geolocation.getCurrentPosition(pos=>resolve({latitude:pos.coords.latitude,longitude:pos.coords.longitude,accuracy:pos.coords.accuracy}),err=>{
   const messages={1:"Location permission denied. Allow location access in browser settings.",2:"Could not determine location. Turn on device Location and retry.",3:"GPS request timed out. Try again outdoors."};
   reject(new Error(messages[err.code]||"Could not read GPS location."));
  },{enableHighAccuracy:true,timeout:25000,maximumAge:0});
 });
}
async function readEmployeeGps(showNotice=true){
 const reading=document.getElementById("employeeGpsReading"),button=document.getElementById("employeeGpsCheck");
 if(!reading)return;
 if(button){button.disabled=true;button.textContent="Checking…";}
 reading.textContent="Reading current GPS position…";
 try{
  const pos=await getEmployeePosition();
  reading.textContent="GPS ready · "+pos.latitude.toFixed(6)+", "+pos.longitude.toFixed(6)+" · accuracy ±"+Math.round(pos.accuracy)+" m";
  if(showNotice&&pos.accuracy>50)document.getElementById("employeePunchNotice").textContent="GPS accuracy is ±"+Math.round(pos.accuracy)+" m. Move to an open area and retry; the server accepts maximum 50 m.";
  return pos;
 }catch(err){reading.textContent=err.message;if(showNotice)document.getElementById("employeePunchNotice").textContent=err.message;return null;}
 finally{if(button){button.disabled=false;button.textContent="Check GPS";}}
}
async function handleEmployeeSelfieSelection(event){
 const file=event.target.files?.[0];event.target.value="";if(!file)return;
 const status=document.getElementById("employeeSelfieStatus");
 try{
  if(!file.type.startsWith("image/"))throw new Error("Please choose an image from the camera.");
  if(!window.createImageBitmap)throw new Error("This browser cannot process the selfie. Please update Chrome.");
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,960/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));const imageHeight=Math.max(1,Math.round(bitmap.height*scale));const footerHeight=64;canvas.height=imageHeight+footerHeight;
  const ctx=canvas.getContext("2d");ctx.drawImage(bitmap,0,0,canvas.width,imageHeight);bitmap.close();
  ctx.fillStyle="rgba(20,14,24,0.82)";ctx.fillRect(0,imageHeight,canvas.width,footerHeight);
  const stampSize=Math.max(11,Math.round(canvas.width*0.035));ctx.fillStyle="#ffffff";ctx.font="bold "+stampSize+"px sans-serif";ctx.fillText("KS ELECTRO SOLUTIONS",12,imageHeight+24);
  ctx.font=" "+Math.max(10,Math.round(stampSize*0.78))+"px sans-serif";const stampTime=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(new Date());ctx.fillText((currentEmployee.full_name+" · "+currentEmployee.employee_code+" · "+stampTime).slice(0,90),12,imageHeight+48);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.78));
  if(!blob)throw new Error("Could not prepare the selfie image.");
  if(blob.size>1500000)throw new Error("Selfie is too large. Please take another photo.");
  employeeSelfieBlob=blob;
  if(employeeSelfiePreviewUrl)URL.revokeObjectURL(employeeSelfiePreviewUrl);
  employeeSelfiePreviewUrl=URL.createObjectURL(blob);
  const preview=document.getElementById("employeeSelfiePreview");preview.src=employeeSelfiePreviewUrl;preview.hidden=false;
  if(status)status.textContent="Selfie ready · "+Math.round(blob.size/1024)+" KB · JPEG";
 }catch(err){employeeSelfieBlob=null;if(status)status.textContent=err.message;}
}
function clearEmployeeSelfie(){
 employeeSelfieBlob=null;
 if(employeeSelfiePreviewUrl){URL.revokeObjectURL(employeeSelfiePreviewUrl);employeeSelfiePreviewUrl=null;}
 const preview=document.getElementById("employeeSelfiePreview");if(preview){preview.removeAttribute("src");preview.hidden=true;}
 const status=document.getElementById("employeeSelfieStatus");if(status)status.textContent="No selfie captured yet.";
}
async function submitEmployeePunch(direction){
 if(employeeAttendanceBusy||!currentEmployee?.assigned_location_id)return;
 if(!employeeSelfieBlob){const n=document.getElementById("employeePunchNotice");if(n)n.textContent="Take a selfie first. A selfie is required for each attendance punch.";return;}
 employeeAttendanceBusy=true;
 const inButton=document.getElementById("employeeClockIn"),outButton=document.getElementById("employeeClockOut"),notice=document.getElementById("employeePunchNotice");
 if(inButton)inButton.disabled=true;if(outButton)outButton.disabled=true;
 const active=direction==="in"?inButton:outButton;if(active)active.textContent=direction==="in"?"Checking GPS…":"Checking GPS…";
 try{
  const pos=await getEmployeePosition();
  const reading=document.getElementById("employeeGpsReading");
  if(reading)reading.textContent="GPS position · "+pos.latitude.toFixed(6)+", "+pos.longitude.toFixed(6)+" · accuracy ±"+Math.round(pos.accuracy)+" m";
  if(pos.accuracy>50)throw new Error("GPS accuracy is ±"+Math.round(pos.accuracy)+" m. Maximum allowed is 50 m. Try again in an open area.");
  const selfieId=crypto.randomUUID();
  const selfiePath=currentEmployee.user_id+"/"+selfieId+(direction==="in"?"-in.jpg":"-out.jpg");
  const {error:uploadError}=await window.ksSupabase.storage.from("attendance-selfies").upload(selfiePath,employeeSelfieBlob,{contentType:"image/jpeg",cacheControl:"3600",upsert:false});
  if(uploadError)throw new Error("Selfie upload failed: "+uploadError.message);
  const {data,error}=await window.ksSupabase.rpc(direction==="in"?"attendance_clock_in":"attendance_clock_out",{p_latitude:pos.latitude,p_longitude:pos.longitude,p_accuracy_m:pos.accuracy,p_selfie_path:selfiePath,p_shift_code:"GENERAL"});
  if(error)throw new Error(error.message);
  if(notice)notice.textContent=(direction==="in"?"Clock-in":"Clock-out")+" saved with GPS and private selfie verification. Attendance reference: "+String(data||"saved").slice(0,12);
  clearEmployeeSelfie();
  await loadEmployeeAttendance();
 }catch(err){if(notice)notice.textContent="Attendance not saved: "+err.message;}
 finally{
  employeeAttendanceBusy=false;
  if(inButton){inButton.textContent="Clock In";inButton.disabled=employeeAttendanceRows.some(row=>row.clock_in&&!row.clock_out)||!currentEmployee?.assigned_location_id;}
  if(outButton){outButton.textContent="Clock Out";outButton.disabled=!employeeAttendanceRows.some(row=>row.clock_in&&!row.clock_out);}
 }
}

async function signOutAdmin(){
 if(window.ksSupabase)await window.ksSupabase.auth.signOut();
 currentAdmin=null;currentEmployee=null;
 renderSignIn("You have signed out.");
}
function showPage(page){
 page=String(page||"").trim().toLowerCase();
 if(!currentAdmin){renderSignIn();return;}
 const name=pageNames[page]||"Dashboard";
 document.getElementById("pageCrumb").textContent="/ "+name;
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 document.getElementById("sidebar").classList.remove("open");
 if(page==="dashboard"){location.hash="";renderDashboard();return;}
 location.hash=page;
 if(page==="attendance"){renderAttendance();return;}
 if(page==="employees"){renderEmployees();return;}
 if(page==="payroll"){renderPayroll();return;}
 if(page==="projects"){renderProjects();return;}
 if(page==="materials"){renderMaterials();return;}
 if(page==="documents"){renderDocuments();return;}
 if(page==="accounts"){renderAccounts();return;}
 if(page==="reports"){renderReports();return;}
 if(page==="settings"){renderSettings();return;}
 const descriptions={employees:"Employee profiles, roles, onboarding and HR records.",payroll:"Salary structures, overtime, payslips and payroll summaries.",projects:"Project details, site assignments, progress and work records.",materials:"Material stock, handover, receiving, issue and return records.",documents:"Create editable company-branded documents and export them as PDF.",accounts:"Quotations, bills, receipts, expenses and payment tracking.",reports:"Operational summaries, attendance reports and business analytics.",settings:"Company profile, operational preferences and user access overview."};
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">KS ELECTRO SOLUTIONS</p><h1>'+name+'</h1><p class="muted">'+descriptions[page]+'</p></div><span class="date-chip">Planned module</span></div><div class="notice"><span>✦</span><div><strong>Development roadmap</strong><p>This module will be implemented and tested in a later phase. No live records are connected yet.</p></div></div><button class="primary-button" style="margin-top:18px" id="backHome">← Back to dashboard</button>';
 document.getElementById("backHome").onclick=()=>showPage("dashboard");
}


async function renderSettings(){
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">ADMINISTRATION & CONTROL</p><h1>Settings & Administration</h1><p class="muted">Manage the company profile and review workspace access.</p></div><span class="date-chip">Admin only</span></div><div class="employee-layout"><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">⚙</span><div><strong>Company profile</strong><small>Shown on company documents and reports</small></div></div></div><form id="companySettingsForm" class="employee-form"><label>Company name *</label><input id="settingsCompanyName" maxlength="160" required><label>Company tagline</label><input id="settingsTagline" maxlength="200"><label>Contact email</label><input id="settingsEmail" type="email" maxlength="254"><label>Contact phone</label><input id="settingsPhone" maxlength="30" inputmode="tel"><label>Registered / office address</label><textarea id="settingsAddress" rows="3" maxlength="1000"></textarea><label>Currency</label><input value="INR · Indian Rupee" disabled><label>Time zone</label><input value="Asia/Kolkata (IST)" disabled><label>Date format</label><input value="DD/MM/YYYY" disabled><div class="employee-actions"><button class="primary-button" id="settingsSave" type="submit">Save company profile</button><button class="refresh-button" id="settingsRefresh" type="button">↻ Refresh</button></div><p class="auth-message" id="settingsNotice" aria-live="polite"></p></form></section><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">♙</span><div><strong>Workspace access</strong><small>Current user and registered app roles</small></div></div></div><div id="settingsAccess" class="employee-list"><div class="metric-loading">Loading access information…</div></div></section></div><div class="notice"><span>i</span><div><strong>Security controls</strong><p>Only active Admin profiles can open this page. User roles and account activation are displayed for review; changing privileged roles is intentionally not enabled here.</p></div></div>';
 document.getElementById("companySettingsForm").addEventListener("submit",saveCompanySettings);
 document.getElementById("settingsSave").addEventListener("click",event=>{event.preventDefault();saveCompanySettings(event);});
 document.getElementById("settingsRefresh").addEventListener("click",()=>loadCompanySettings().catch(error=>{const n=document.getElementById("settingsNotice");if(n){n.textContent="Refresh failed: "+(error?.message||String(error));n.className="auth-message error";}}));
 await loadCompanySettings();
}
async function loadCompanySettings(){
 const notice=document.getElementById("settingsNotice"),access=document.getElementById("settingsAccess");
 if(notice){notice.textContent="Loading company settings…";notice.className="auth-message";}
 const [settings,profiles]=await Promise.all([
  window.ksSupabase.from("company_settings").select("id,company_name,tagline,contact_email,contact_phone,address,currency_code,timezone,date_format,updated_at").eq("id",1).maybeSingle(),
  window.ksSupabase.from("profiles").select("id,full_name,role,phone,is_active,created_at").order("created_at",{ascending:true}).limit(100)
 ]);
 if(settings.error){if(notice){notice.textContent="Could not load company profile: "+settings.error.message;notice.className="auth-message error";}return;}
 const x=settings.data||{};
 document.getElementById("settingsCompanyName").value=x.company_name||"KS ELECTRO SOLUTIONS";
 document.getElementById("settingsTagline").value=x.tagline||"VISION OF SPARKING NATION";
 document.getElementById("settingsEmail").value=x.contact_email||"";
 document.getElementById("settingsPhone").value=x.contact_phone||"";
 document.getElementById("settingsAddress").value=x.address||"";
 if(profiles.error){access.innerHTML='<p class="auth-message error">Could not load user access: '+escapeHtml(profiles.error.message)+'</p>';return;}
 const rows=profiles.data||[];
 access.innerHTML='<div class="employee-summary-grid"><article><small>REGISTERED USERS</small><strong>'+rows.length+'</strong></article><article><small>ACTIVE USERS</small><strong>'+rows.filter(p=>p.is_active).length+'</strong></article><article><small>ADMIN USERS</small><strong>'+rows.filter(p=>p.role==="admin"&&p.is_active).length+'</strong></article></div>'+ (rows.length?rows.map(p=>'<article class="employee-row"><div class="employee-initial">'+escapeHtml((p.full_name||"U").trim().slice(0,1).toUpperCase())+'</div><div class="employee-info"><strong>'+escapeHtml(p.full_name||"Unnamed user")+'</strong><small>'+escapeHtml(p.phone||"No phone on profile")+'</small></div><span class="employee-status '+(p.is_active?"active":"inactive")+'">'+(p.is_active?"Active":"Inactive")+'</span><span class="status-pill pending">'+escapeHtml(String(p.role||"unassigned").toUpperCase())+'</span></article>').join(""):'<div class="empty-employees"><strong>No app profiles found</strong></div>');
 if(notice){notice.textContent="Company profile loaded. Workspace roles are read-only in this screen.";notice.className="auth-message success";}
}
async function saveCompanySettings(event){
 event.preventDefault();
 const button=document.getElementById("settingsSave"),notice=document.getElementById("settingsNotice");
 const payload={id:1,company_name:document.getElementById("settingsCompanyName").value.trim(),tagline:document.getElementById("settingsTagline").value.trim()||"VISION OF SPARKING NATION",contact_email:document.getElementById("settingsEmail").value.trim()||null,contact_phone:document.getElementById("settingsPhone").value.trim()||null,address:document.getElementById("settingsAddress").value.trim()||null,currency_code:"INR",timezone:"Asia/Kolkata",date_format:"DD/MM/YYYY",updated_by:currentAdmin?.id||null,updated_at:new Date().toISOString()};
 if(!payload.company_name){notice.textContent="Company name is required.";notice.className="auth-message error";return;}
 button.disabled=true;button.textContent="Saving…";notice.textContent="";
 const {error}=await window.ksSupabase.from("company_settings").upsert(payload,{onConflict:"id"});
 button.disabled=false;button.textContent="Save company profile";
 if(error){notice.textContent="Could not save company profile: "+error.message;notice.className="auth-message error";return;}
 notice.textContent="Company profile saved successfully.";notice.className="auth-message success";
}

let employeeRows=[],locationRows=[];
let payrollRows=[];
function currentPayrollMonth(){
 const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
}
function monthBounds(month){
 const [y,m]=month.split("-").map(Number);
 return {start:month+"-01",end:new Date(y,m,0).toISOString().slice(0,10),days:new Date(y,m,0).getDate()};
}
async function renderPayroll(){
 const month=currentPayrollMonth();
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">PEOPLE & FINANCE</p><h1>Payroll</h1><p class="muted">Monthly salary register and attendance-linked paid-day summary.</p></div><span class="date-chip">Live preview</span></div><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">₹</span><div><strong>Monthly payroll register</strong><small>No absent-day salary deduction is applied.</small></div></div><button class="refresh-button" id="payrollRefresh">↻ Refresh</button></div><div class="employee-form"><label for="payrollMonth">Payroll month</label><input id="payrollMonth" type="month" value="'+month+'"><p class="auth-message" id="payrollNotice" aria-live="polite">Loading payroll records…</p></div><div id="payrollSummary" class="module-grid"></div><div id="payrollTable" class="employee-list"><div class="metric-loading">Loading payroll…</div></div><div class="employee-actions"><button class="primary-button" id="payrollCsv">Export payroll CSV</button></div></section><div class="notice"><span>i</span><div><strong>Calculation policy</strong><p>Monthly gross salary is paid in full with no absence deduction. Paid days are shown as Present + Half-days (0.5) + Holidays + Sundays, counting each date once. PF/ESI are shown as employee settings only; statutory amounts and overtime will be added after rates and shift rules are configured.</p></div></div>';
 document.getElementById("payrollRefresh").onclick=loadPayroll;
 document.getElementById("payrollMonth").onchange=loadPayroll;
 document.getElementById("payrollCsv").onclick=exportPayrollCsv;
 try{await loadPayroll();}catch(err){const n=document.getElementById("payrollNotice"),t=document.getElementById("payrollTable");if(n){n.textContent="Payroll could not open: "+(err?.message||String(err));n.className="auth-message error";}if(t)t.innerHTML='<p class="auth-message error">Please use Refresh to try again.</p>';}
}
async function loadPayroll(){
 const month=document.getElementById("payrollMonth")?.value||currentPayrollMonth();
 const {start,end,days}=monthBounds(month);
 const notice=document.getElementById("payrollNotice"),table=document.getElementById("payrollTable");
 notice.textContent="Loading employee and attendance data…";table.innerHTML='<div class="metric-loading">Loading payroll…</div>';
 const [emp,logs]=await Promise.all([
  window.ksSupabase.from("employees").select("id,employee_code,full_name,designation,employment_status,monthly_salary,basic_salary,hra,other_allowances,pf_enabled,esi_enabled,overtime_rate").neq("employment_status","left").order("full_name"),
  window.ksSupabase.from("attendance_logs").select("employee_id,work_date,status,total_minutes").gte("work_date",start).lte("work_date",end)
 ]);
 if(emp.error||logs.error){notice.textContent="Could not load payroll: "+(emp.error||logs.error).message;notice.className="auth-message error";table.innerHTML="";payrollRows=[];return;}
 const sundays=new Set();for(let d=1;d<=days;d++){const dt=new Date(start+"T12:00:00");dt.setDate(d);if(dt.getDay()===0)sundays.add(dt.toISOString().slice(0,10));}
 const byEmployee=new Map();
 for(const log of logs.data||[]){if(!byEmployee.has(log.employee_id))byEmployee.set(log.employee_id,[]);byEmployee.get(log.employee_id).push(log);}
 payrollRows=(emp.data||[]).map(e=>{
  const records=byEmployee.get(e.id)||[],paid=new Set(sundays),present=records.filter(x=>x.status==="present").length,half=records.filter(x=>x.status==="half_day").length,holidays=records.filter(x=>x.status==="holiday").length;
  records.forEach(x=>{if(x.status==="present"||x.status==="holiday")paid.add(x.work_date);if(x.status==="half_day")paid.add("HALF:"+x.work_date);});
  const paidDays=Math.min(days,Array.from(paid).filter(x=>!x.startsWith("HALF:")).length+half*.5);
  const gross=Number(e.monthly_salary??(Number(e.basic_salary||0)+Number(e.hra||0)+Number(e.other_allowances||0)));
  return {...e,present,half,holidays,paidDays,gross,otMinutes:records.reduce((n,x)=>n+Math.max(0,Number(x.total_minutes||0)),0)};
 });
 const total=payrollRows.reduce((n,x)=>n+x.gross,0);
 document.getElementById("payrollSummary").innerHTML='<div class="metric-card"><span>Employees</span><strong>'+payrollRows.length+'</strong></div><div class="metric-card"><span>Monthly gross</span><strong>₹'+total.toLocaleString("en-IN",{maximumFractionDigits:2})+'</strong></div><div class="metric-card"><span>Attendance entries</span><strong>'+(logs.data||[]).length+'</strong></div>';
 table.innerHTML=payrollRows.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Employee</th><th>Present</th><th>Half</th><th>Holiday</th><th>Paid days</th><th>Monthly gross</th><th>PF/ESI</th></tr></thead><tbody>'+payrollRows.map(x=>'<tr><td><strong>'+escapeHtml(x.full_name)+'</strong><small>'+escapeHtml(x.employee_code)+'</small></td><td>'+x.present+'</td><td>'+x.half+'</td><td>'+x.holidays+'</td><td>'+x.paidDays+'</td><td>₹'+x.gross.toLocaleString("en-IN",{maximumFractionDigits:2})+'</td><td>'+(x.pf_enabled?"PF ":"")+(x.esi_enabled?"ESI":"")||"—"+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty-employees"><strong>No employees found</strong><p>Add employees in Employees & HR to prepare payroll.</p></div>';
 notice.textContent="Preview for "+month+". No payroll has been finalized or paid.";notice.className="auth-message";
}
function exportPayrollCsv(){
 if(!payrollRows.length){setNotice("No payroll rows to export.","error");return;}
 const rows=[["Employee Code","Employee Name","Designation","Present Days","Half Days","Holidays","Paid Days","Monthly Gross INR","PF Applicable","ESI Applicable"],...payrollRows.map(x=>[x.employee_code,x.full_name,x.designation||"",x.present,x.half,x.holidays,x.paidDays,x.gross,x.pf_enabled?"Yes":"No",x.esi_enabled?"Yes":"No"])];
 const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob(["\\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="KS-Payroll-"+(document.getElementById("payrollMonth")?.value||"month")+".csv";a.click();URL.revokeObjectURL(url);
}

let materialItemRows=[],materialTxnRows=[],materialLocationRows=[];
async function renderMaterials(){
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">STORE & SITE OPERATIONS</p><h1>Materials & Inventory</h1><p class="muted">Track stock received, issued and returned at each work site.</p></div><span class="date-chip">Live inventory</span></div><div class="employee-layout"><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">▦</span><div><strong>Add material item</strong><small>Company material master</small></div></div></div><form id="materialItemForm" class="employee-form"><label>Item code *</label><input id="materialCode" required maxlength="40" placeholder="e.g. CAB-001"><label>Material name *</label><input id="materialName" required maxlength="160" placeholder="e.g. 2.5 sq mm copper cable"><label>Category</label><input id="materialCategory" maxlength="80" placeholder="Cable / Equipment / Consumable"><label>Unit *</label><select id="materialUnit"><option>Nos</option><option>Meter</option><option>Roll</option><option>Kg</option><option>Set</option><option>Box</option><option>Packet</option><option>Pair</option></select><label>Low-stock alert quantity</label><input id="materialMinimum" type="number" min="0" step="0.001" value="0"><div class="employee-actions"><button class="primary-button" type="submit">Save material</button></div><p class="auth-message" id="materialItemNotice" aria-live="polite"></p></form></section><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">⇄</span><div><strong>Record stock movement</strong><small>Receive, issue, return or adjust</small></div></div></div><form id="materialTxnForm" class="employee-form"><label>Material *</label><select id="materialTxnItem" required><option value="">Select material</option></select><label>Movement type *</label><select id="materialTxnType"><option value="receive">Receive into stock</option><option value="issue">Issue to site / team</option><option value="return">Return to store</option><option value="adjustment">Stock adjustment (+)</option></select><label>Quantity *</label><input id="materialTxnQty" type="number" min="0.001" step="0.001" required placeholder="Quantity"><label>Work site</label><select id="materialTxnLocation"><option value="">Central store / Not site-specific</option></select><label>Reference / challan no.</label><input id="materialTxnRef" maxlength="100" placeholder="Optional reference"><label>Notes</label><textarea id="materialTxnNotes" rows="2" maxlength="500" placeholder="Supplier, receiver or purpose"></textarea><div class="employee-actions"><button class="primary-button" type="submit">Save movement</button></div><p class="auth-message" id="materialTxnNotice" aria-live="polite"></p></form></section></div><section class="attendance-panel" style="margin-top:18px"><div class="panel-heading"><div><span class="panel-icon">▤</span><div><strong>Current stock</strong><small id="materialCount">Loading inventory…</small></div></div><button class="refresh-button" id="materialRefresh">↻ Refresh</button></div><div id="materialStockList" class="employee-list"><div class="metric-loading">Loading stock…</div></div></section><section class="attendance-panel" style="margin-top:18px"><div class="panel-heading"><div><span class="panel-icon">◷</span><div><strong>Recent stock movements</strong><small>Latest 100 transactions</small></div></div></div><div id="materialTxnList" class="employee-list"><div class="metric-loading">Loading movements…</div></div></section><div class="notice"><span>i</span><div><strong>Stock calculation</strong><p>Available stock = Received + Returned + Positive adjustments − Issued. Items at or below their minimum quantity are flagged for replenishment. Stock movement history is retained.</p></div></div>';
 document.getElementById("materialItemForm").addEventListener("submit",saveMaterialItem);
 document.getElementById("materialTxnForm").addEventListener("submit",saveMaterialTransaction);
 document.getElementById("materialRefresh").onclick=loadMaterials;
 await loadMaterials();
}
async function loadMaterials(){
 const stock=document.getElementById("materialStockList");if(!stock)return;
 stock.innerHTML='<div class="metric-loading">Loading inventory…</div>';
 const [items,txns,sites]=await Promise.all([
  window.ksSupabase.from("material_items").select("id,item_code,item_name,category,unit,minimum_stock,is_active").eq("is_active",true).order("item_name"),
  window.ksSupabase.from("material_transactions").select("id,item_id,location_id,transaction_type,quantity,reference_no,notes,transaction_date,created_at").order("created_at",{ascending:false}).limit(100),
  window.ksSupabase.from("locations").select("id,name").eq("is_active",true).order("name")
 ]);
 if(items.error||txns.error||sites.error){stock.innerHTML='<p class="auth-message error">Could not load inventory: '+escapeHtml((items.error||txns.error||sites.error).message)+'</p>';return;}
 materialItemRows=items.data||[];materialTxnRows=txns.data||[];materialLocationRows=sites.data||[];
 const itemSelect=document.getElementById("materialTxnItem"),locSelect=document.getElementById("materialTxnLocation");
 itemSelect.innerHTML='<option value="">Select material</option>'+materialItemRows.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.item_code+' · '+x.item_name)+'</option>').join("");
 locSelect.innerHTML='<option value="">Central store / Not site-specific</option>'+materialLocationRows.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</option>').join("");
 const balances=new Map(materialItemRows.map(x=>[x.id,0]));
 for(const t of materialTxnRows){if(!balances.has(t.item_id))continue;const sign=t.transaction_type==="issue"?-1:1;balances.set(t.item_id,balances.get(t.item_id)+Number(t.quantity)*sign);}
 document.getElementById("materialCount").textContent=materialItemRows.length+" active material item"+(materialItemRows.length===1?"":"s");
 stock.innerHTML=materialItemRows.length?materialItemRows.map(x=>{const q=balances.get(x.id)||0,low=q<=Number(x.minimum_stock);return '<article class="employee-row"><div class="employee-initial">▦</div><div class="employee-info"><strong>'+escapeHtml(x.item_name)+'</strong><small>'+escapeHtml(x.item_code)+' · '+escapeHtml(x.category||"Uncategorised")+'</small><small>Minimum: '+Number(x.minimum_stock)+' '+escapeHtml(x.unit)+'</small></div><span class="employee-status '+(low?'inactive':'active')+'">'+(low?'LOW STOCK':'IN STOCK')+'</span><strong>'+q.toLocaleString("en-IN",{maximumFractionDigits:3})+' '+escapeHtml(x.unit)+'</strong></article>';}).join(""):'<div class="empty-employees"><strong>No materials added</strong><p>Add your first item using the form above.</p></div>';
 const names=new Map(materialItemRows.map(x=>[x.id,x.item_code+" · "+x.item_name])),siteNames=new Map(materialLocationRows.map(x=>[x.id,x.name]));
 const types={receive:"Received",issue:"Issued",return:"Returned",adjustment:"Adjustment"};
 const target=document.getElementById("materialTxnList");
 target.innerHTML=materialTxnRows.length?materialTxnRows.map(t=>'<article class="employee-row"><div class="employee-initial">⇄</div><div class="employee-info"><strong>'+escapeHtml(names.get(t.item_id)||"Material")+' · '+escapeHtml(types[t.transaction_type]||t.transaction_type)+'</strong><small>'+escapeHtml(siteNames.get(t.location_id)||"Central store")+' · '+escapeHtml(t.transaction_date)+'</small><small>'+escapeHtml(t.reference_no||"No reference")+' '+escapeHtml(t.notes||"")+'</small></div><strong>'+(t.transaction_type==="issue"?"−":"+")+Number(t.quantity).toLocaleString("en-IN",{maximumFractionDigits:3})+'</strong></article>').join(""):'<div class="empty-employees"><strong>No stock movements yet</strong><p>Record a receipt, issue or return to begin tracking stock.</p></div>';
}
async function saveMaterialItem(event){
 event.preventDefault();const notice=document.getElementById("materialItemNotice");notice.textContent="Saving material…";notice.className="auth-message";
 const row={item_code:document.getElementById("materialCode").value.trim(),item_name:document.getElementById("materialName").value.trim(),category:document.getElementById("materialCategory").value.trim()||null,unit:document.getElementById("materialUnit").value,minimum_stock:Number(document.getElementById("materialMinimum").value||0)};
 const {error}=await window.ksSupabase.from("material_items").insert(row);
 if(error){notice.textContent="Could not save material: "+error.message;notice.className="auth-message error";return;}
 notice.textContent="Material saved.";notice.className="auth-message success";document.getElementById("materialItemForm").reset();document.getElementById("materialMinimum").value="0";await loadMaterials();
}
async function saveMaterialTransaction(event){
 event.preventDefault();const notice=document.getElementById("materialTxnNotice");notice.textContent="Saving stock movement…";notice.className="auth-message";
 const row={item_id:document.getElementById("materialTxnItem").value,transaction_type:document.getElementById("materialTxnType").value,quantity:Number(document.getElementById("materialTxnQty").value),location_id:document.getElementById("materialTxnLocation").value||null,reference_no:document.getElementById("materialTxnRef").value.trim()||null,notes:document.getElementById("materialTxnNotes").value.trim()||null};
 const {error}=await window.ksSupabase.from("material_transactions").insert(row);
 if(error){notice.textContent="Could not save movement: "+error.message;notice.className="auth-message error";return;}
 notice.textContent="Stock movement saved.";notice.className="auth-message success";document.getElementById("materialTxnForm").reset();await loadMaterials();
}

async 
let documentRows=[],documentSites=[];
function renderDocuments(){
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">COMPANY RECORDS</p><h1>Documents & Forms</h1><p class="muted">Create, manage and print site and office documents.</p></div><span class="date-chip">Document register</span></div><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">▧</span><div><strong>Create company document</strong><small>Saved securely in your workspace</small></div></div></div><form id="documentForm" class="employee-form"><label>Document type *</label><select id="docType" required><option value="Material Requisition">Material Requisition</option><option value="Material Issue / Return">Material Issue / Return</option><option value="Site Inspection">Site Inspection</option><option value="Work Completion Report">Work Completion Report</option><option value="Measurement Sheet">Measurement Sheet</option><option value="Service Report">Service Report</option><option value="Official Letter">Official Letter</option><option value="Other">Other</option></select><label>Document title *</label><input id="docTitle" required maxlength="180" placeholder="Enter document title"><label>Reference number</label><input id="docReference" maxlength="100" placeholder="Optional document / challan number"><label>Related work site</label><select id="docLocation"><option value="">Company / General</option></select><label>Document date *</label><input id="docDate" type="date" required><label>Details / document body *</label><textarea id="docContent" rows="7" required maxlength="20000" placeholder="Enter document details, items, quantities, observations, names, signatures required, etc."></textarea><div class="employee-actions"><button class="primary-button" type="submit">Save document</button></div><p class="auth-message" id="documentNotice" aria-live="polite"></p></form></section><section class="attendance-panel" style="margin-top:18px"><div class="panel-heading"><div><span class="panel-icon">▤</span><div><strong>Document register</strong><small id="documentCount">Loading documents…</small></div></div><button class="refresh-button" id="documentRefresh">↻ Refresh</button></div><div id="documentList" class="employee-list"><div class="metric-loading">Loading documents…</div></div></section><div class="notice"><span>i</span><div><strong>Document control</strong><p>New documents are saved as drafts. Admin / HR can mark them final. Use Print / Save PDF to create a printable copy. Keep signed originals according to company record procedures.</p></div></div>';
 const today=new Date();document.getElementById("docDate").value=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 document.getElementById("documentForm").addEventListener("submit",saveDocumentRecord);
 document.getElementById("documentRefresh").onclick=loadDocumentRecords;
 document.getElementById("documentList").addEventListener("click",handleDocumentAction);
 loadDocumentRecords();
}
async function loadDocumentRecords(){
 const target=document.getElementById("documentList");if(!target)return;
 target.innerHTML='<div class="metric-loading">Loading documents…</div>';
 const [docs,sites]=await Promise.all([
  window.ksSupabase.from("document_records").select("id,document_type,title,reference_no,location_id,document_date,content,status,created_at").order("created_at",{ascending:false}).limit(200),
  window.ksSupabase.from("locations").select("id,name").eq("is_active",true).order("name")
 ]);
 if(docs.error||sites.error){target.innerHTML='<p class="auth-message error">Could not load documents: '+escapeHtml((docs.error||sites.error).message)+'</p>';return;}
 documentRows=docs.data||[];documentSites=sites.data||[];
 const select=document.getElementById("docLocation");select.innerHTML='<option value="">Company / General</option>'+documentSites.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</option>').join("");
 document.getElementById("documentCount").textContent=documentRows.length+" document record"+(documentRows.length===1?"":"s");
 const siteMap=new Map(documentSites.map(x=>[x.id,x.name]));
 target.innerHTML=documentRows.length?documentRows.map(d=>'<article class="employee-row"><div class="employee-initial">▧</div><div class="employee-info"><strong>'+escapeHtml(d.title)+'</strong><small>'+escapeHtml(d.document_type)+' · '+escapeHtml(d.document_date)+'</small><small>'+escapeHtml(d.reference_no||"No reference")+' · '+escapeHtml(siteMap.get(d.location_id)||"Company / General")+'</small></div><span class="employee-status '+(d.status==="final"?"active":"inactive")+'">'+escapeHtml(d.status.toUpperCase())+'</span><div class="employee-actions"><button type="button" class="secondary-button" data-doc-print="'+escapeHtml(d.id)+'">Print / PDF</button>'+(currentAdmin?.role==="admin"||currentAdmin?.role==="hr"?(d.status==="draft"?'<button type="button" class="secondary-button" data-doc-final="'+escapeHtml(d.id)+'">Mark final</button>':''):'')+'</div></article>').join(""):'<div class="empty-employees"><strong>No documents yet</strong><p>Create your first company or site document using the form above.</p></div>';
}
async function saveDocumentRecord(event){
 event.preventDefault();const notice=document.getElementById("documentNotice");notice.textContent="Saving document…";notice.className="auth-message";
 const row={document_type:document.getElementById("docType").value,title:document.getElementById("docTitle").value.trim(),reference_no:document.getElementById("docReference").value.trim()||null,location_id:document.getElementById("docLocation").value||null,document_date:document.getElementById("docDate").value,content:document.getElementById("docContent").value.trim(),status:"draft"};
 const {error}=await window.ksSupabase.from("document_records").insert(row);
 if(error){notice.textContent="Could not save document: "+error.message;notice.className="auth-message error";return;}
 notice.textContent="Document saved as draft.";notice.className="auth-message success";document.getElementById("documentForm").reset();const d=new Date();document.getElementById("docDate").value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");await loadDocumentRecords();
}
async function handleDocumentAction(event){
 const printId=event.target.closest("[data-doc-print]")?.dataset.docPrint;
 if(printId){const d=documentRows.find(x=>x.id===printId);if(!d)return;const site=documentSites.find(x=>x.id===d.location_id)?.name||"Company / General";const w=window.open("","_blank");if(!w){setNotice("Allow pop-ups to print the document.","error");return;}w.document.write('<!doctype html><html><head><title>'+escapeHtml(d.title)+'</title><style>body{font:14px Arial,sans-serif;color:#222;margin:36px;line-height:1.55}.brand{color:#bd286f;font-weight:bold;font-size:20px}.tag{color:#777;font-size:11px;letter-spacing:2px}.rule{border:0;border-top:2px solid #e76b32;margin:14px 0 24px}h1{font-size:22px} .meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:20px 0}.body{white-space:pre-wrap;min-height:240px}.sign{display:flex;justify-content:space-between;margin-top:90px}footer{margin-top:30px;color:#888;font-size:10px}@media print{button{display:none}}</style></head><body><div class="brand">KS ELECTRO SOLUTIONS</div><div class="tag">VISION OF SPARKING NATION</div><hr class="rule"><div class="tag">'+escapeHtml(d.document_type)+'</div><h1>'+escapeHtml(d.title)+'</h1><div class="meta"><div><b>Reference:</b> '+escapeHtml(d.reference_no||"—")+'</div><div><b>Date:</b> '+escapeHtml(d.document_date)+'</div><div><b>Work site:</b> '+escapeHtml(site)+'</div><div><b>Status:</b> '+escapeHtml(d.status.toUpperCase())+'</div></div><hr><div class="body">'+escapeHtml(d.content)+'</div><div class="sign"><span>Prepared by: __________________</span><span>Checked / Approved: __________________</span></div><footer>KS Electro Solutions · Company document copy</footer><script>window.onload=()=>window.print()<\/script></body></html>');w.document.close();return;}
 const finalId=event.target.closest("[data-doc-final]")?.dataset.docFinal;
 if(finalId){if(!confirm("Mark this document as final?"))return;const {error}=await window.ksSupabase.from("document_records").update({status:"final"}).eq("id",finalId);if(error){setNotice("Could not finalize document: "+error.message,"error");return;}await loadDocumentRecords();setNotice("Document marked final.","success");}
}

let accountRows=[],accountSites=[];
function currentAccountMonth(){return currentPayrollMonth();}
function renderAccounts(){
 const month=currentAccountMonth();
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">BUSINESS FINANCE</p><h1>Accounts & Expenses</h1><p class="muted">Record money received and spent, with site and payment references.</p></div><span class="date-chip">Finance register</span></div><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">₹</span><div><strong>Add financial entry</strong><small>Income or expense transaction</small></div></div></div><form id="accountForm" class="employee-form"><label>Entry type *</label><select id="accountType" required><option value="expense">Expense / Payment out</option><option value="income">Income / Payment received</option></select><label>Category *</label><select id="accountCategory" required><option>Materials</option><option>Salary & Wages</option><option>Travel & Transport</option><option>Tools & Equipment</option><option>Food & Accommodation</option><option>Office & Administration</option><option>Client Payment</option><option>Project Advance</option><option>Other</option></select><label>Description *</label><input id="accountDescription" required maxlength="180" placeholder="What was paid or received?"><label>Amount (₹) *</label><input id="accountAmount" type="number" min="0.01" step="0.01" required placeholder="Enter amount"><label>Party / Supplier / Client</label><input id="accountParty" maxlength="160" placeholder="Name"><label>Reference / Invoice number</label><input id="accountReference" maxlength="100" placeholder="Bill, UPI or voucher reference"><label>Work site / Project</label><select id="accountLocation"><option value="">Company / General</option></select><label>Transaction date *</label><input id="accountDate" type="date" required><label>Payment method *</label><select id="accountMethod"><option>Bank</option><option>Cash</option><option>UPI</option><option>Card</option><option>Other</option></select><label>Notes</label><textarea id="accountNotes" rows="2" maxlength="1000" placeholder="Additional details"></textarea><div class="employee-actions"><button class="primary-button" type="submit">Save financial entry</button></div><p class="auth-message" id="accountNotice" aria-live="polite"></p></form></section><section class="attendance-panel" style="margin-top:18px"><div class="panel-heading"><div><span class="panel-icon">▤</span><div><strong>Income & expense register</strong><small id="accountCount">Loading entries…</small></div></div><button class="refresh-button" id="accountRefresh">↻ Refresh</button></div><div class="employee-form"><label for="accountMonth">Filter month</label><input id="accountMonth" type="month" value="'+month+'"></div><div id="accountSummary" class="module-grid"></div><div id="accountList" class="employee-list"><div class="metric-loading">Loading finance records…</div></div><div class="employee-actions"><button class="primary-button" id="accountCsv" type="button">Export register CSV</button></div></section><div class="notice"><span>i</span><div><strong>Accounting controls</strong><p>This is a cashbook-style register. Entries are not invoices, tax returns, bank reconciliations or audited accounts. Only Admin / HR can access this finance register. Verify each entry against its original bill or receipt.</p></div></div>';
 const d=new Date();document.getElementById("accountDate").value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 document.getElementById("accountForm").addEventListener("submit",saveAccountEntry);
 document.getElementById("accountRefresh").onclick=loadAccounts;
 document.getElementById("accountMonth").onchange=loadAccounts;
 document.getElementById("accountCsv").onclick=exportAccountsCsv;
 loadAccounts();
}
async function loadAccounts(){
 const target=document.getElementById("accountList");if(!target)return;
 target.innerHTML='<div class="metric-loading">Loading finance records…</div>';
 const [entries,sites]=await Promise.all([
  window.ksSupabase.from("account_transactions").select("id,transaction_type,category,description,party_name,reference_no,location_id,amount,transaction_date,payment_method,notes,created_at").order("transaction_date",{ascending:false}).limit(1000),
  window.ksSupabase.from("locations").select("id,name").order("name")
 ]);
 if(entries.error||sites.error){target.innerHTML='<p class="auth-message error">Could not load accounts: '+escapeHtml((entries.error||sites.error).message)+'</p>';return;}
 accountRows=entries.data||[];accountSites=sites.data||[];
 const sel=document.getElementById("accountLocation");sel.innerHTML='<option value="">Company / General</option>'+accountSites.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</option>').join("");
 const month=document.getElementById("accountMonth").value,rows=accountRows.filter(x=>String(x.transaction_date).startsWith(month));
 const income=rows.filter(x=>x.transaction_type==="income").reduce((n,x)=>n+Number(x.amount),0),expense=rows.filter(x=>x.transaction_type==="expense").reduce((n,x)=>n+Number(x.amount),0);
 document.getElementById("accountCount").textContent=rows.length+" entries in "+month;
 document.getElementById("accountSummary").innerHTML='<div class="metric-card"><span>Income received</span><strong>₹'+income.toLocaleString("en-IN",{maximumFractionDigits:2})+'</strong></div><div class="metric-card"><span>Expenses paid</span><strong>₹'+expense.toLocaleString("en-IN",{maximumFractionDigits:2})+'</strong></div><div class="metric-card"><span>Net movement</span><strong>₹'+(income-expense).toLocaleString("en-IN",{maximumFractionDigits:2})+'</strong></div>';
 const siteMap=new Map(accountSites.map(x=>[x.id,x.name]));
 target.innerHTML=rows.length?rows.map(x=>'<article class="employee-row"><div class="employee-initial">'+(x.transaction_type==="income"?"₹":"↗")+'</div><div class="employee-info"><strong>'+escapeHtml(x.description)+'</strong><small>'+escapeHtml(x.category)+' · '+escapeHtml(x.transaction_date)+' · '+escapeHtml(x.payment_method)+'</small><small>'+escapeHtml(x.party_name||"No party")+' · '+escapeHtml(siteMap.get(x.location_id)||"Company / General")+' · '+escapeHtml(x.reference_no||"No reference")+'</small></div><span class="employee-status '+(x.transaction_type==="income"?"active":"inactive")+'">'+(x.transaction_type==="income"?"INCOME":"EXPENSE")+'</span><strong>'+(x.transaction_type==="income"?"+":"−")+'₹'+Number(x.amount).toLocaleString("en-IN",{maximumFractionDigits:2})+'</strong></article>').join(""):'<div class="empty-employees"><strong>No entries for this month</strong><p>Record your first income or expense above.</p></div>';
}
async function saveAccountEntry(event){
 event.preventDefault();const notice=document.getElementById("accountNotice");notice.textContent="Saving entry…";notice.className="auth-message";
 const row={transaction_type:document.getElementById("accountType").value,category:document.getElementById("accountCategory").value,description:document.getElementById("accountDescription").value.trim(),amount:Number(document.getElementById("accountAmount").value),party_name:document.getElementById("accountParty").value.trim()||null,reference_no:document.getElementById("accountReference").value.trim()||null,location_id:document.getElementById("accountLocation").value||null,transaction_date:document.getElementById("accountDate").value,payment_method:document.getElementById("accountMethod").value,notes:document.getElementById("accountNotes").value.trim()||null};
 if(!row.description||!Number.isFinite(row.amount)||row.amount<=0||!row.transaction_date){notice.textContent="Enter a description, valid amount and date.";notice.className="auth-message error";return;}
 const {error}=await window.ksSupabase.from("account_transactions").insert(row);
 if(error){notice.textContent="Could not save entry: "+error.message;notice.className="auth-message error";return;}
 notice.textContent="Financial entry saved.";notice.className="auth-message success";
 document.getElementById("accountForm").reset();const d=new Date();document.getElementById("accountDate").value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 await loadAccounts();
}
function exportAccountsCsv(){
 const month=document.getElementById("accountMonth")?.value||currentAccountMonth(),rows=accountRows.filter(x=>String(x.transaction_date).startsWith(month));
 if(!rows.length){setNotice("No finance entries to export for this month.","error");return;}
 const sites=new Map(accountSites.map(x=>[x.id,x.name]));
 const data=[["Date","Type","Category","Description","Party","Reference","Work site","Payment method","Amount INR","Notes"],...rows.map(x=>[x.transaction_date,x.transaction_type,x.category,x.description,x.party_name||"",x.reference_no||"",sites.get(x.location_id)||"Company / General",x.payment_method,x.amount,x.notes||""])];
 const csv=data.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob(["\\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="KS-Accounts-"+month+".csv";a.click();URL.revokeObjectURL(url);
}

async function renderEmployees(){
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">PEOPLE OPERATIONS</p><h1>Employees & HR</h1><p class="muted">Create and maintain employee master records.</p></div><span class="date-chip">Live database</span></div><div class="employee-layout"><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">♙</span><div><strong id="employeeFormTitle">Add employee</strong><small>Basic employee master information</small></div></div></div><form id="employeeForm" class="employee-form"><input type="hidden" id="employeeId"><label>Employee code *</label><input id="employeeCode" required maxlength="30" placeholder="e.g. KS001"><label>Full name *</label><input id="employeeName" required maxlength="120" placeholder="Employee full name"><label>Phone</label><input id="employeePhone" inputmode="tel" maxlength="20" placeholder="Phone number"><label>Login email</label><input id="employeeEmail" type="email" maxlength="254" placeholder="employee@example.com"><label>Designation</label><input id="employeeDesignation" maxlength="100" placeholder="e.g. Electrician"><label>Gender</label><select id="employeeGender"><option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select><label>Monthly salary (₹)</label><input id="employeeMonthlySalary" type="number" min="0" step="0.01" placeholder="Monthly gross salary"><label>Basic salary (₹)</label><input id="employeeBasicSalary" type="number" min="0" step="0.01" placeholder="Basic component"><label>HRA (₹)</label><input id="employeeHra" type="number" min="0" step="0.01" value="0"><label>Other allowances (₹)</label><input id="employeeAllowances" type="number" min="0" step="0.01" value="0"><label>Overtime rate (₹/hour)</label><input id="employeeOvertimeRate" type="number" min="0" step="0.01" value="0"><label class="site-active-toggle"><input id="employeePf" type="checkbox"><span><strong>PF applicable</strong></span></label><label class="site-active-toggle"><input id="employeeEsi" type="checkbox"><span><strong>ESI applicable</strong></span></label><label>Assigned site</label><select id="employeeLocation"><option value="">Not assigned</option></select><label>Joining date</label><input id="employeeJoining" type="date"><label>Employment status</label><select id="employeeStatus"><option value="active">Active</option><option value="inactive">Inactive</option><option value="left">Left</option></select><div class="employee-actions"><button class="primary-button" id="employeeSave" type="submit">Save employee</button><button class="refresh-button" type="button" id="employeeCancel">Clear</button><button class="refresh-button" type="button" id="employeeInvite" disabled>Invite employee</button></div><p class="auth-message" id="employeeNotice" aria-live="polite"></p></form></section><section class="attendance-panel employee-list-panel"><div class="panel-heading"><div><span class="panel-icon">▤</span><div><strong>Employee directory</strong><small id="employeeCount">Loading records…</small></div></div><button class="refresh-button" id="employeeRefresh">↻ Refresh</button></div><input class="employee-search" id="employeeSearch" placeholder="Search code, name, phone or designation"><div id="employeeList" class="employee-list"><div class="metric-loading">Loading employees…</div></div></section></div><div class="notice"><span>i</span><div><strong>Employee login is a separate step</strong><p>Add the employee email, save the HR record, then select Edit and send a secure invitation. Employees set their own passwords privately.</p></div></div>';
 document.getElementById("employeeForm").addEventListener("submit",saveEmployee);
 document.getElementById("employeeCancel").addEventListener("click",clearEmployeeForm);
 document.getElementById("employeeInvite").addEventListener("click",inviteCurrentEmployee);
 document.getElementById("employeeRefresh").addEventListener("click",loadEmployees);
 document.getElementById("employeeSearch").addEventListener("input",e=>paintEmployeeList(e.target.value));
 await Promise.all([loadEmployeeLocations(),loadEmployees()]);
}
async function loadEmployeeLocations(){
 const select=document.getElementById("employeeLocation");
 const {data,error}=await window.ksSupabase.from("locations").select("id,name").eq("is_active",true).order("name");
 if(error){employeeLocationError=error.message;return;}
 locationRows=data||[];
 select.innerHTML='<option value="">Not assigned</option>'+locationRows.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</option>').join("");
}
let employeeLocationError="";
async function loadEmployees(){
 const target=document.getElementById("employeeList");if(!target)return;
 target.innerHTML='<div class="metric-loading">Loading employees…</div>';
 const {data,error}=await window.ksSupabase.from("employees").select("id,user_id,email,employee_code,full_name,phone,designation,assigned_location_id,joining_date,employment_status,gender,monthly_salary,basic_salary,hra,other_allowances,pf_enabled,esi_enabled,overtime_rate").order("full_name");
 if(error){target.innerHTML='<p class="auth-message error">Could not load employee records: '+escapeHtml(error.message)+'</p>';document.getElementById("employeeCount").textContent="Access error";return;}
 employeeRows=data||[];
 document.getElementById("employeeCount").textContent=employeeRows.length+" employee record"+(employeeRows.length===1?"":"s");
 paintEmployeeList(document.getElementById("employeeSearch")?.value||"");
}
function paintEmployeeList(search=""){
 const target=document.getElementById("employeeList");if(!target)return;
 const q=search.trim().toLowerCase();
 const rows=employeeRows.filter(x=>[x.employee_code,x.full_name,x.phone,x.designation].some(v=>String(v||"").toLowerCase().includes(q)));
 if(!rows.length){target.innerHTML='<div class="empty-employees"><strong>No employees found</strong><p>Use Add employee to create the first employee record.</p></div>';return;}
 target.innerHTML=rows.map(x=>'<article class="employee-row"><div class="employee-initial">'+escapeHtml((x.full_name||"?").trim().slice(0,1).toUpperCase())+'</div><div class="employee-info"><strong>'+escapeHtml(x.full_name)+'</strong><small>'+escapeHtml(x.employee_code)+' · '+escapeHtml(x.designation||"No designation")+'</small><small>'+escapeHtml(x.locations?.name||"No site assigned")+' · '+escapeHtml(x.phone||"No phone")+'</small></div><span class="employee-status '+escapeHtml(x.employment_status)+'">'+escapeHtml(x.employment_status)+'</span><button class="employee-edit" data-edit-employee="'+escapeHtml(x.id)+'" type="button">Edit</button></article>').join("");
 target.querySelectorAll("[data-edit-employee]").forEach(b=>b.addEventListener("click",()=>editEmployee(b.dataset.editEmployee)));
}
function clearEmployeeForm(){
 const form=document.getElementById("employeeForm");if(!form)return;
 form.reset();document.getElementById("employeeInvite").disabled=true;document.getElementById("employeeId").value="";document.getElementById("employeeFormTitle").textContent="Add employee";document.getElementById("employeeSave").textContent="Save employee";document.getElementById("employeeNotice").textContent="";
}
function editEmployee(id){
 const x=employeeRows.find(row=>row.id===id);if(!x)return;
 document.getElementById("employeeId").value=x.id;document.getElementById("employeeCode").value=x.employee_code;document.getElementById("employeeName").value=x.full_name;document.getElementById("employeePhone").value=x.phone||"";document.getElementById("employeeEmail").value=x.email||"";document.getElementById("employeeDesignation").value=x.designation||"";document.getElementById("employeeGender").value=x.gender||"";document.getElementById("employeeMonthlySalary").value=x.monthly_salary??"";document.getElementById("employeeBasicSalary").value=x.basic_salary??"";document.getElementById("employeeHra").value=x.hra??0;document.getElementById("employeeAllowances").value=x.other_allowances??0;document.getElementById("employeeOvertimeRate").value=x.overtime_rate??0;document.getElementById("employeePf").checked=!!x.pf_enabled;document.getElementById("employeeEsi").checked=!!x.esi_enabled;document.getElementById("employeeLocation").value=x.assigned_location_id||"";document.getElementById("employeeJoining").value=x.joining_date||"";document.getElementById("employeeStatus").value=x.employment_status||"active";document.getElementById("employeeFormTitle").textContent="Edit employee";document.getElementById("employeeSave").textContent="Update employee";document.getElementById("employeeInvite").disabled=!!x.user_id||x.employment_status!=="active"||!x.email;
 document.getElementById("employeeFormTitle").scrollIntoView({behavior:"smooth",block:"center"});
}
async function saveEmployee(event){
 event.preventDefault();
 const btn=document.getElementById("employeeSave"),notice=document.getElementById("employeeNotice");
 const id=document.getElementById("employeeId").value;
 const payload={employee_code:document.getElementById("employeeCode").value.trim(),full_name:document.getElementById("employeeName").value.trim(),phone:document.getElementById("employeePhone").value.trim()||null,email:document.getElementById("employeeEmail").value.trim().toLowerCase()||null,designation:document.getElementById("employeeDesignation").value.trim()||null,gender:document.getElementById("employeeGender").value||null,monthly_salary:document.getElementById("employeeMonthlySalary").value===""?null:Number(document.getElementById("employeeMonthlySalary").value),basic_salary:document.getElementById("employeeBasicSalary").value===""?null:Number(document.getElementById("employeeBasicSalary").value),hra:Number(document.getElementById("employeeHra").value||0),other_allowances:Number(document.getElementById("employeeAllowances").value||0),overtime_rate:Number(document.getElementById("employeeOvertimeRate").value||0),pf_enabled:document.getElementById("employeePf").checked,esi_enabled:document.getElementById("employeeEsi").checked,assigned_location_id:document.getElementById("employeeLocation").value||null,joining_date:document.getElementById("employeeJoining").value||null,employment_status:document.getElementById("employeeStatus").value};
 if(!payload.employee_code||!payload.full_name){notice.textContent="Employee code and full name are required.";return;}
 btn.disabled=true;btn.textContent="Saving…";notice.textContent="";
 const result=id?await window.ksSupabase.from("employees").update(payload).eq("id",id).select("id").maybeSingle():await window.ksSupabase.from("employees").insert(payload).select("id").maybeSingle();
 btn.disabled=false;btn.textContent=id?"Update employee":"Save employee";
 if(result.error){notice.textContent="Save failed: "+result.error.message;notice.className="auth-message error";return;}
 if(!result.data){notice.textContent="No record was changed. Check Admin permissions and try again.";notice.className="auth-message error";return;}
 notice.textContent=id?"Employee updated successfully.":"Employee record created successfully.";notice.className="auth-message";
 clearEmployeeForm();await loadEmployees();
}

async function inviteCurrentEmployee(){
 const id=document.getElementById("employeeId").value;
 if(!id){document.getElementById("employeeNotice").textContent="Save the employee record first, then select Edit to invite.";return;}
 const button=document.getElementById("employeeInvite");button.disabled=true;button.textContent="Sending…";
 const {data,error}=await window.ksSupabase.functions.invoke("invite-employee",{body:{employee_id:id}});
 button.textContent="Invite employee";
 if(error||data?.error){button.disabled=false;document.getElementById("employeeNotice").textContent=data?.error||error.message;return;}
 document.getElementById("employeeNotice").textContent="Invitation sent to "+data.invited_email+". Employee must use the email link to set a password.";
 await loadEmployees();
}

let siteRows=[];
async function renderProjects(){
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">OPERATIONS / SITE CONTROL</p><h1>Projects & Sites</h1><p class="muted">Register work locations and set the GPS attendance boundary for each site.</p></div><span class="date-chip">Live database</span></div><div class="site-layout"><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">⌖</span><div><strong id="siteFormTitle">Add work site</strong><small>GPS coordinates and attendance geofence</small></div></div></div><form id="siteForm" class="site-form"><input type="hidden" id="siteId"><label for="siteName">Site / project name *</label><input id="siteName" required maxlength="120" placeholder="e.g. New Bongaigaon Workshop"><label for="siteAddress">Full site address</label><textarea id="siteAddress" rows="2" maxlength="500" placeholder="Workshop, area, district, state"></textarea><div class="site-coord-grid"><div><label for="siteLatitude">Latitude *</label><input id="siteLatitude" type="number" step="any" min="-90" max="90" required placeholder="26.467204"></div><div><label for="siteLongitude">Longitude *</label><input id="siteLongitude" type="number" step="any" min="-180" max="180" required placeholder="90.513738"></div></div><button class="refresh-button site-gps-button" id="siteUseGps" type="button">◎ Use my current GPS location</button><label for="siteRadius">Attendance geofence radius (metres) *</label><input id="siteRadius" type="number" min="25" max="2000" step="5" value="200" required><small class="site-help">Allowed range: 25–2,000 m. Default: 200 m. GPS punch accuracy must separately be 50 m or better.</small><label class="site-active-toggle"><input id="siteActive" type="checkbox" checked><span><strong>Site is active</strong><small>Inactive sites cannot be used for new attendance punches.</small></span></label><div class="employee-actions"><button class="primary-button" id="siteSave" type="submit">Save site</button><button class="refresh-button" id="siteClear" type="button">Clear form</button></div><p class="auth-message" id="siteNotice" aria-live="polite"></p></form></section><section class="attendance-panel site-list-panel"><div class="panel-heading"><div><span class="panel-icon">▤</span><div><strong>Registered work sites</strong><small id="siteCount">Loading sites…</small></div></div><button class="refresh-button" id="siteRefresh" type="button">↻ Refresh</button></div><div id="siteList" class="site-list"><div class="metric-loading">Loading sites…</div></div></section></div><div class="notice"><span>i</span><div><strong>GPS and attendance protection</strong><p>Site coordinates are used by the server to verify employee punches. Existing attendance records are retained if a site is deactivated. Do not enter approximate coordinates.</p></div></div>';
 document.getElementById("siteForm").addEventListener("submit",saveSite);
 document.getElementById("siteClear").addEventListener("click",clearSiteForm);
 document.getElementById("siteRefresh").addEventListener("click",loadSites);
 document.getElementById("siteUseGps").addEventListener("click",captureSiteGps);
 await loadSites();
}
async function loadSites(){
 const target=document.getElementById("siteList");if(!target)return;
 target.innerHTML='<div class="metric-loading">Loading sites…</div>';
 const {data,error}=await window.ksSupabase.from("locations").select("id,name,address,latitude,longitude,geofence_radius_m,is_active,created_at").order("name");
 if(error){target.innerHTML='<p class="auth-message error">Could not load sites: '+escapeHtml(error.message)+'</p>';document.getElementById("siteCount").textContent="Access error";return;}
 siteRows=data||[];
 document.getElementById("siteCount").textContent=siteRows.length+" registered site"+(siteRows.length===1?"":"s");
 if(!siteRows.length){target.innerHTML='<div class="empty-employees"><strong>No work sites yet</strong><p>Add your first site using the form. Employees cannot punch attendance until an active site is assigned.</p></div>';return;}
 target.innerHTML=siteRows.map(x=>'<article class="site-row"><div class="site-row-top"><div class="site-pin">⌖</div><div class="site-row-info"><strong>'+escapeHtml(x.name)+'</strong><small>'+escapeHtml(x.address||"Address not added")+'</small></div><span class="employee-status '+(x.is_active?"active":"inactive")+'">'+(x.is_active?"Active":"Inactive")+'</span></div><div class="site-row-meta"><span>GPS: '+Number(x.latitude).toFixed(6)+', '+Number(x.longitude).toFixed(6)+'</span><strong>'+Number(x.geofence_radius_m)+' m radius</strong></div><div class="site-row-actions"><a target="_blank" rel="noopener" href="https://www.google.com/maps?q='+encodeURIComponent(x.latitude+","+x.longitude)+'">View map ↗</a><button class="employee-edit" type="button" data-edit-site="'+escapeHtml(x.id)+'">Edit site</button><button class="employee-delete" type="button" data-delete-site="'+escapeHtml(x.id)+'">Delete site</button></div></article>').join("");
 target.querySelectorAll("[data-edit-site]").forEach(b=>b.addEventListener("click",()=>editSite(b.dataset.editSite)));
 target.querySelectorAll("[data-delete-site]").forEach(b=>b.addEventListener("click",()=>deleteSite(b.dataset.deleteSite)));
}
async function deleteSite(id){
 const site=siteRows.find(row=>row.id===id);if(!site)return;
 if(!confirm('Delete the work site "'+site.name+'"? This cannot be undone. Existing attendance records will not be deleted.'))return;
 const {data,error}=await window.ksSupabase.from("locations").delete().eq("id",id).select("id").maybeSingle();
 if(error){setNotice("Could not delete site: "+error.message+" If attendance or employee records use this site, deactivate it instead.","error");return;}
 if(!data){setNotice("Site was not deleted. Check your Admin permissions.","error");return;}
 setNotice("Site deleted successfully.","success");
 await loadSites();
}
function clearSiteForm(){
 const form=document.getElementById("siteForm");if(!form)return;
 form.reset();document.getElementById("siteId").value="";document.getElementById("siteRadius").value="200";document.getElementById("siteActive").checked=true;document.getElementById("siteFormTitle").textContent="Add work site";document.getElementById("siteSave").textContent="Save site";const n=document.getElementById("siteNotice");n.textContent="";n.className="auth-message";
}
function editSite(id){
 const x=siteRows.find(row=>row.id===id);if(!x)return;
 document.getElementById("siteId").value=x.id;document.getElementById("siteName").value=x.name;document.getElementById("siteAddress").value=x.address||"";document.getElementById("siteLatitude").value=x.latitude;document.getElementById("siteLongitude").value=x.longitude;document.getElementById("siteRadius").value=x.geofence_radius_m;document.getElementById("siteActive").checked=!!x.is_active;document.getElementById("siteFormTitle").textContent="Edit work site";document.getElementById("siteSave").textContent="Update site";document.getElementById("siteFormTitle").scrollIntoView({behavior:"smooth",block:"center"});
}
async function captureSiteGps(){
 const button=document.getElementById("siteUseGps"),notice=document.getElementById("siteNotice");
 if(!navigator.geolocation){notice.textContent="GPS is not supported by this browser.";notice.className="auth-message error";return;}
 button.disabled=true;button.textContent="Getting GPS location…";notice.textContent="";
 navigator.geolocation.getCurrentPosition(position=>{
  document.getElementById("siteLatitude").value=position.coords.latitude.toFixed(7);
  document.getElementById("siteLongitude").value=position.coords.longitude.toFixed(7);
  notice.textContent="GPS captured. Accuracy: approximately "+Math.round(position.coords.accuracy)+" m. Verify that you are physically at the correct site.";
  notice.className="auth-message";button.disabled=false;button.textContent="◎ Use my current GPS location";
 },error=>{
  const messages={1:"Location permission was denied. Allow location access in your browser settings.",2:"GPS location is unavailable. Turn on device Location and try again.",3:"GPS request timed out. Move outdoors and retry."};
  notice.textContent=messages[error.code]||"Could not read GPS location.";notice.className="auth-message error";button.disabled=false;button.textContent="◎ Use my current GPS location";
 },{enableHighAccuracy:true,timeout:25000,maximumAge:0});
}
async function saveSite(event){
 event.preventDefault();
 const button=document.getElementById("siteSave"),notice=document.getElementById("siteNotice"),id=document.getElementById("siteId").value;
 const payload={name:document.getElementById("siteName").value.trim(),address:document.getElementById("siteAddress").value.trim()||null,latitude:Number(document.getElementById("siteLatitude").value),longitude:Number(document.getElementById("siteLongitude").value),geofence_radius_m:Number(document.getElementById("siteRadius").value),is_active:document.getElementById("siteActive").checked};
 if(!payload.name||!Number.isFinite(payload.latitude)||payload.latitude < -90||payload.latitude > 90||!Number.isFinite(payload.longitude)||payload.longitude < -180||payload.longitude > 180||!Number.isInteger(payload.geofence_radius_m)||payload.geofence_radius_m<25||payload.geofence_radius_m>2000){notice.textContent="Check the site name, valid GPS coordinates and radius (25–2,000 m).";notice.className="auth-message error";return;}
 button.disabled=true;button.textContent="Saving…";notice.textContent="";
 const result=id?await window.ksSupabase.from("locations").update(payload).eq("id",id).select("id").maybeSingle():await window.ksSupabase.from("locations").insert(payload).select("id").maybeSingle();
 button.disabled=false;button.textContent=id?"Update site":"Save site";
 if(result.error){notice.textContent="Save failed: "+result.error.message;notice.className="auth-message error";return;}
 if(!result.data){notice.textContent="No site was changed. Check that you are signed in as an active Admin or HR user.";notice.className="auth-message error";return;}
 notice.textContent=id?"Site updated successfully.":"Site registered successfully.";notice.className="auth-message";
 clearSiteForm();await loadSites();
}

function metricCard(label,value,caption,icon){return '<article class="admin-metric"><span class="metric-icon">'+icon+'</span><div><small>'+label+'</small><strong>'+value+'</strong><span>'+caption+'</span></div></article>';}
async function fetchCount(query){
 const {count,error}=await query;
 return error?{value:"—",error:error.message}:{value:count??0,error:null};
}
let reportData={attendance:[],employees:[],sites:[],accounts:[],materials:[],documents:[]};
function renderReports(){
 const month=currentPayrollMonth();
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">MANAGEMENT INTELLIGENCE</p><h1>Reports & Analytics</h1><p class="muted">Monthly operational, workforce, inventory and finance overview.</p></div><span class="date-chip">Live reports</span></div><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">▥</span><div><strong>Report period</strong><small>Choose a month to refresh all summaries</small></div></div><button class="refresh-button" id="reportsRefresh">↻ Refresh</button></div><div class="employee-form"><label for="reportsMonth">Report month</label><input id="reportsMonth" type="month" value="'+month+'"><p class="auth-message" id="reportsNotice" aria-live="polite">Loading report data…</p></div><div id="reportsMetrics" class="admin-metrics"></div></section><section class="attendance-panel" style="margin-top:18px"><div class="panel-heading"><div><span class="panel-icon">◷</span><div><strong>Attendance by work site</strong><small>Clock records in selected month</small></div></div></div><div id="reportsAttendance" class="employee-list"><div class="metric-loading">Loading attendance…</div></div></section><section class="attendance-panel" style="margin-top:18px"><div class="panel-heading"><div><span class="panel-icon">₹</span><div><strong>Financial summary by category</strong><small>Income and expenses recorded in Accounts</small></div></div></div><div id="reportsFinance" class="employee-list"><div class="metric-loading">Loading finance…</div></div></section><section class="attendance-panel" style="margin-top:18px"><div class="panel-heading"><div><span class="panel-icon">▤</span><div><strong>Materials movement</strong><small>Received, issued, returned and adjusted</small></div></div></div><div id="reportsMaterials" class="employee-list"><div class="metric-loading">Loading materials…</div></div></section><div class="employee-actions"><button class="primary-button" id="reportsCsv">Export monthly report CSV</button></div><div class="notice"><span>i</span><div><strong>Report notes</strong><p>Reports summarize records currently saved in the app. They do not replace verified payroll, statutory filings, audited financial statements or physical stock counts. Missing records are not assumed to be zero activity outside the selected period.</p></div></div>';
 document.getElementById("reportsRefresh").onclick=loadReports;document.getElementById("reportsMonth").onchange=loadReports;document.getElementById("reportsCsv").onclick=exportReportsCsv;loadReports();
}
async function loadReports(){
 const month=document.getElementById("reportsMonth")?.value||currentPayrollMonth(),bounds=monthBounds(month),notice=document.getElementById("reportsNotice");
 if(!bounds.start||!bounds.end)return;
 notice.textContent="Reading live records…";notice.className="auth-message";
 const [attendance,employees,sites,accounts,materials,documents]=await Promise.all([
  window.ksSupabase.from("attendance_logs").select("employee_id,location_id,work_date,status,total_minutes").gte("work_date",bounds.start).lte("work_date",bounds.end).limit(5000),
  window.ksSupabase.from("employees").select("id,employee_code,full_name,employment_status").neq("employment_status","left").limit(2000),
  window.ksSupabase.from("locations").select("id,name").limit(500),
  window.ksSupabase.from("account_transactions").select("transaction_type,category,amount,transaction_date").gte("transaction_date",bounds.start).lte("transaction_date",bounds.end).limit(5000),
  window.ksSupabase.from("material_transactions").select("item_id,location_id,transaction_type,quantity,transaction_date").gte("transaction_date",bounds.start).lte("transaction_date",bounds.end).limit(5000),
  window.ksSupabase.from("document_records").select("document_type,status,document_date").gte("document_date",bounds.start).lte("document_date",bounds.end).limit(5000)
 ]);
 const failed=[attendance,employees,sites,accounts,materials,documents].find(x=>x.error);
 if(failed){notice.textContent="Could not load reports: "+failed.error.message;notice.className="auth-message error";return;}
 reportData={attendance:attendance.data||[],employees:employees.data||[],sites:sites.data||[],accounts:accounts.data||[],materials:materials.data||[],documents:documents.data||[]};
 const a=reportData.attendance,inc=reportData.accounts.filter(x=>x.transaction_type==="income").reduce((n,x)=>n+Number(x.amount),0),exp=reportData.accounts.filter(x=>x.transaction_type==="expense").reduce((n,x)=>n+Number(x.amount),0),hours=a.reduce((n,x)=>n+Number(x.total_minutes||0),0)/60;
 const active=reportData.employees.filter(x=>x.employment_status==="active").length;
 document.getElementById("reportsMetrics").innerHTML=metricCard("ACTIVE EMPLOYEES",active,"People records","♙")+metricCard("ATTENDANCE RECORDS",a.length,"Selected month","◷")+metricCard("WORK HOURS",hours.toFixed(1),"Recorded duration","◴")+metricCard("INCOME RECEIVED","₹"+inc.toLocaleString("en-IN",{maximumFractionDigits:2}),"Selected month","↙")+metricCard("EXPENSES PAID","₹"+exp.toLocaleString("en-IN",{maximumFractionDigits:2}),"Selected month","↗")+metricCard("NET CASH MOVEMENT","₹"+(inc-exp).toLocaleString("en-IN",{maximumFractionDigits:2}),"Income less expenses","₹");
 const siteMap=new Map(reportData.sites.map(x=>[x.id,x.name])),empMap=new Map(reportData.employees.map(x=>[x.id,x.full_name]));
 const siteGroups=new Map();for(const x of a){const key=x.location_id||"none";if(!siteGroups.has(key))siteGroups.set(key,{count:0,people:new Set(),minutes:0});const g=siteGroups.get(key);g.count++;if(x.employee_id)g.people.add(x.employee_id);g.minutes+=Number(x.total_minutes||0);}
 document.getElementById("reportsAttendance").innerHTML=siteGroups.size?[...siteGroups].map(([id,g])=>'<article class="employee-row"><div class="employee-info"><strong>'+escapeHtml(siteMap.get(id)||"Unassigned site")+'</strong><small>'+g.people.size+' employees · '+g.count+' attendance entries</small></div><strong>'+((g.minutes/60).toFixed(1))+' hrs</strong></article>').join(""):'<div class="empty-employees"><strong>No attendance records</strong><p>No clock records were found for this month.</p></div>';
 const cats=new Map();for(const x of reportData.accounts){const k=x.transaction_type+"|"+x.category;cats.set(k,(cats.get(k)||0)+Number(x.amount));}
 document.getElementById("reportsFinance").innerHTML=cats.size?[...cats].sort((x,y)=>y[1]-x[1]).map(([k,v])=>{const [type,cat]=k.split("|");return '<article class="employee-row"><div class="employee-info"><strong>'+escapeHtml(cat)+'</strong><small>'+(type==="income"?"Income":"Expense")+'</small></div><strong>₹'+v.toLocaleString("en-IN",{maximumFractionDigits:2})+'</strong></article>';}).join(""):'<div class="empty-employees"><strong>No financial entries</strong><p>Use Accounts & Expenses to record transactions.</p></div>';
 const mat=new Map();for(const x of reportData.materials){mat.set(x.transaction_type,(mat.get(x.transaction_type)||0)+Number(x.quantity));}
 document.getElementById("reportsMaterials").innerHTML=mat.size?[...mat].map(([type,qty])=>'<article class="employee-row"><div class="employee-info"><strong>'+escapeHtml(type.replace(/_/g," "))+'</strong><small>Quantity movement (units may differ by item)</small></div><strong>'+qty.toLocaleString("en-IN",{maximumFractionDigits:2})+'</strong></article>').join(""):'<div class="empty-employees"><strong>No material movements</strong><p>No stock transactions were recorded this month.</p></div>';
 notice.textContent="Updated for "+month+". "+reportData.documents.length+" documents found; "+reportData.materials.length+" material movements.";notice.className="auth-message success";
}
function exportReportsCsv(){
 const month=document.getElementById("reportsMonth")?.value||currentPayrollMonth(),rows=[["KS Electro Solutions - Monthly Report",month],[],["Attendance by site","Entries","Employees","Hours"]];
 const sites=new Map(reportData.sites.map(x=>[x.id,x.name])),groups=new Map();for(const x of reportData.attendance){const k=x.location_id||"none";if(!groups.has(k))groups.set(k,{count:0,people:new Set(),minutes:0});const g=groups.get(k);g.count++;if(x.employee_id)g.people.add(x.employee_id);g.minutes+=Number(x.total_minutes||0);}
 for(const [id,g] of groups)rows.push([sites.get(id)||"Unassigned site",g.count,g.people.size,(g.minutes/60).toFixed(2)]);
 rows.push([],["Finance category","Type","Amount INR"]);const cats=new Map();for(const x of reportData.accounts){const k=x.transaction_type+"|"+x.category;cats.set(k,(cats.get(k)||0)+Number(x.amount));}for(const [k,v] of cats){const [type,cat]=k.split("|");rows.push([cat,type,v]);}
 rows.push([],["Material movement","Quantity"]);const mat=new Map();for(const x of reportData.materials)mat.set(x.transaction_type,(mat.get(x.transaction_type)||0)+Number(x.quantity));for(const [k,v] of mat)rows.push([k,v]);
 rows.push([],["Documents created",reportData.documents.length],["Active employees",reportData.employees.filter(x=>x.employment_status==="active").length]);
 const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n"),blob=new Blob(["\\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="KS-Monthly-Reports-"+month+".csv";a.click();URL.revokeObjectURL(url);
}

async function renderDashboard(){
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const who=escapeHtml(currentAdmin?.full_name||currentAdmin?.email||"Administrator");
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">ADMINISTRATION / OVERVIEW</p><h1>Master Dashboard</h1><p class="muted">Welcome back, '+who+'. Your live business overview.</p></div><span class="date-chip">'+new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric"}).format(new Date())+'</span></div><div class="admin-banner"><div><span class="hero-kicker">KS ELECTRO SOLUTIONS · ADMIN</span><h2>One workspace.<br>Every operation.</h2><p>Manage your people, sites and attendance from one secure place.</p></div><div class="admin-banner-mark">KS</div></div><div class="section-heading"><div><p class="eyebrow">LIVE DATABASE SUMMARY</p><h2>Today&#39;s operations</h2></div><button class="refresh-button" id="refreshDashboard">↻ Refresh</button></div><div class="admin-metrics" id="adminMetrics"><div class="metric-loading">Loading live records from your database…</div></div><div class="section-heading"><div><p class="eyebrow">QUICK ACCESS</p><h2>Business modules</h2></div></div><div class="module-grid"><button class="module-card" data-go="attendance"><span class="module-icon orange">◷</span><strong>Attendance</strong><small>GPS clock-in/out and site tracking</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="employees"><span class="module-icon purple">♙</span><strong>Employees & HR</strong><small>People, roles & employee records</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="payroll"><span class="module-icon green">₹</span><strong>Payroll</strong><small>Salary, payslips & payroll reports</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="projects"><span class="module-icon blue">▦</span><strong>Projects & Sites</strong><small>Project progress and site operations</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="materials"><span class="module-icon amber">▤</span><strong>Materials</strong><small>Stock, issue and receiving records</small><span class="card-arrow">↗</span></button><button class="module-card" data-go="documents"><span class="module-icon pink">▧</span><strong>Documents & Forms</strong><small>Generate company documents</small><span class="card-arrow">↗</span></button></div><div class="notice"><span>✓</span><div><strong>Secure Admin session</strong><p>Signed in as '+escapeHtml(currentAdmin?.email||"Admin")+'. Summary values are read from the new KS Supabase database; zero means no records have been entered yet.</p></div></div>';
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
 contentRoot.innerHTML='<div class="welcome-row"><div><p class="eyebrow">PEOPLE OPERATIONS</p><h1>Attendance</h1><p class="muted">GPS-based site attendance and daily time records.</p></div><span class="date-chip">'+escapeHtml(today)+'</span></div><div class="attendance-grid"><section class="attendance-panel attendance-main"><div class="panel-heading"><div><span class="panel-icon">⌖</span><div><strong>Location verification</strong><small>GPS check before attendance punch</small></div></div><span class="status-pill pending" id="gpsState">Not checked</span></div><div class="gps-reading" id="gpsReading"><span class="gps-symbol">◎</span><strong>Location not checked</strong><p>Allow location access to check your current GPS position.</p></div><button class="primary-button gps-button" id="checkGps">Check my location</button><div class="rule-note">Geofence rule: within 200 metres of the assigned work site. GPS accuracy and location-jump checks will be enforced by the attendance service.</div></section><section class="attendance-panel"><div class="panel-heading"><div><span class="panel-icon">◷</span><div><strong>Today&#39;s attendance</strong><small>Admin view preview</small></div></div></div><div class="punch-state"><span class="muted">Current status</span><strong>Read-only overview</strong><small>Employee clock-in/out is not yet connected to the app.</small></div><div class="punch-actions"><button class="punch-button" disabled>Clock In</button><button class="punch-button secondary" disabled>Clock Out</button></div><p class="disabled-note">Employee GPS and private selfie punches are available in the employee portal for controlled testing. This Admin page remains a read-only preview while supervisor reporting is built.</p></section></div><div class="section-heading"><div><p class="eyebrow">ATTENDANCE FEATURES</p><h2>Module build checklist</h2></div></div><div class="attendance-features"><div><b>01</b><strong>GPS & 200 m geofence</strong><small>Location permission, accuracy and distance verification</small></div><div><b>02</b><strong>Selfie verification</strong><small>Camera capture with time and employee watermark</small></div><div><b>03</b><strong>Daily attendance</strong><small>Present, absent, half-day, holiday and shift rules</small></div><div><b>04</b><strong>Supervisor dashboard</strong><small>Site-wise live attendance and correction approvals</small></div><div><b>05</b><strong>Overtime & payroll</strong><small>Location-wise OT and monthly paid-day calculations</small></div><div><b>06</b><strong>History & exports</strong><small>Date filters, monthly summaries, PDF and Excel</small></div></div><div class="notice"><span>!</span><div><strong>Development preview only</strong><p>This GPS button tests browser location permission only. It does not save attendance or send location to a server. No clock-in/out record can be created yet.</p></div></div><button class="text-back" id="backHome">← Back to Master Dashboard</button>';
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
function openPayrollDirect(){
 if(!currentAdmin){renderSignIn();return;}
 document.getElementById("pageCrumb").textContent="/ Payroll";
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page==="payroll"));
 document.getElementById("sidebar").classList.remove("open");
 location.hash="payroll";
 renderPayroll();
}
window.addEventListener("click",e=>{
 let b=null;
 const path=typeof e.composedPath==="function"?e.composedPath():[];
 for(const node of path){if(node instanceof Element&&node.matches("[data-page],[data-go]")){b=node;break;}}
 if(!b){const target=e.target instanceof Element?e.target:e.target?.parentElement;b=target?.closest?.("[data-page],[data-go]")||null;}
 if(!b)return;
 const page=b.dataset.page||b.dataset.go;
 if(!page)return;
 e.preventDefault();
 e.stopImmediatePropagation();
 try{showPage(page);}
 catch(err){console.error("KS navigation error:",err);contentRoot.innerHTML='<div class="notice"><strong>Could not open '+escapeHtml(pageNames[page]||page)+'</strong><p>'+escapeHtml(err?.message||err)+'</p><button class="primary-button" onclick="location.reload()">Reload app</button></div>';}
},true);
document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("avatarButton").addEventListener("click",signOutAdmin);
document.getElementById("year").textContent=new Date().getFullYear();
if(!window.ksSupabase){renderSignIn("Supabase client did not load. Check your internet connection and reload.");}
else{
 window.ksSupabase.auth.getSession().then(({data,error})=>{if(error)renderSignIn(error.message);else if(location.hash.includes("type=recovery"))renderPasswordReset();else loadSignedInUser(data.session?.user||null);});
 window.ksSupabase.auth.onAuthStateChange((event,session)=>{if(event==="PASSWORD_RECOVERY"){renderPasswordReset();return;}if(event==="SIGNED_IN"&&session?.user)loadSignedInUser(session.user);if(event==="SIGNED_OUT"){currentAdmin=null;currentEmployee=null;if(!location.hash.includes("type=recovery"))renderSignIn("You have signed out.");}});
}
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
