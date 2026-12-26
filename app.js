(() => {
"use strict";
const cfg = window.MYFINANCE_CONFIG || {};
const $ = id => document.getElementById(id);
const CATEGORIES = ["Carro","Pais","Investimento","Jantar/Almoço","Fim de Semana","Extras","Euromilhões","Apostas","Encomendas","Vodafone","Cabelo","Ginasio","Outros"];
const ICONS = {"Carro":"🚗","Pais":"👨‍👩‍👧","Investimento":"📈","Jantar/Almoço":"🍽️","Fim de Semana":"🎉","Extras":"✨","Euromilhões":"🎟️","Apostas":"🎯","Encomendas":"📦","Vodafone":"📱","Cabelo":"💈","Ginasio":"🏋️","Outros":"📁"};
const fmt = n => new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(Number(n)||0);
const today = new Date();
const monthKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
const monthDate = key => { const [y,m]=key.split("-").map(Number); return new Date(y,m-1,1); };
const monthName = d => new Intl.DateTimeFormat("pt-PT",{month:"long",year:"numeric"}).format(d);
let client, user=null, rows=[], selectedMonth=monthKey(today), activeTab="home";
const PREF_KEY="myfinance_preferences_v1";
const DEFAULT_PREFS={theme:"auto",accent:"#174a86"};
let prefs={...DEFAULT_PREFS};
try{prefs={...DEFAULT_PREFS,...JSON.parse(localStorage.getItem(PREF_KEY)||"{}")};}catch(_e){}
let colorSchemeMedia=null;

function toast(msg, bad=false){ const el=$("toast"); el.textContent=msg; el.className="toast show"+(bad?" error":""); setTimeout(()=>el.className="toast",3200); }
function setAuthMessage(msg,bad=false){$("authMessage").textContent=msg;$("authMessage").className="message"+(bad?" error":"");}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function money(n){return Number(n)||0;}
function currentRows(){return rows.filter(r=>String(r.data||"").slice(0,7)===selectedMonth);}
function totals(list){const income=list.filter(x=>x.tipo==="receita").reduce((s,x)=>s+money(x.valor),0);const expense=list.filter(x=>x.tipo==="despesa").reduce((s,x)=>s+money(x.valor),0);return {income,expense,balance:income-expense,remaining:Math.max(0,income-expense)};}

async function init(){
 if(!window.supabase || !cfg.supabaseUrl || !cfg.supabaseKey){setAuthMessage("Configuração do Supabase em falta.",true);return;}
 client=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey);
 const {data:{session}}=await client.auth.getSession();
 if(session?.user) await enterApp(session.user);
 client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>session?.user?enterApp(session.user):showAuth(),0);});
}
function showAuth(){$("authView").hidden=false;$("appView").hidden=true;user=null;rows=[];}
async function enterApp(u){user=u;$("authView").hidden=true;$("appView").hidden=false;const remotePrefs=u.user_metadata?.myfinance_preferences;if(remotePrefs&&typeof remotePrefs==="object"){prefs={...DEFAULT_PREFS,...remotePrefs};try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}catch(_e){}}applyAppearance();renderSettings();await loadRows();renderAll();}
async function loadRows(){
 const {data,error}=await client.from("movimentos_novo").select("*").order("data",{ascending:false}).limit(5000);
 if(error){toast("Erro ao carregar movimentos: "+error.message,true);return;}
 rows=data||[];
}
async function refresh(){await loadRows();renderAll();}
function renderAll(){renderMonth();renderCategories();renderSummary();renderRecent();renderMovements();renderAnnual();}
function renderMonth(){$("monthLabel").textContent=monthName(monthDate(selectedMonth));}
function renderCategories(){
 $("categoryGrid").innerHTML=CATEGORIES.map(c=>`<button class="category-item" data-category="${escapeHtml(c)}"><span>${ICONS[c]||"📁"}</span><small>${escapeHtml(c)}</small></button>`).join("");
 $("movementCategory").innerHTML=CATEGORIES.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
 $("annualCategory").innerHTML='<option value="">Todas as categorias</option>'+CATEGORIES.map(c=>`<option>${escapeHtml(c)}</option>`).join("");
}
function renderSummary(){
 const t=totals(currentRows()), denominator=t.income>0?t.income:(t.expense>0?t.expense:1);
 const expensePct=Math.min(100,t.expense/denominator*100), remainingPct=Math.max(0,100-expensePct);
 $("donut").style.background=`conic-gradient(#c62828 0% ${expensePct}%, #14532d ${expensePct}% 100%)`;
 $("balanceValue").textContent=fmt(t.balance);$("balanceValue2").textContent=fmt(t.balance);
 $("expenseValue").textContent=fmt(t.expense);$("expenseValue2").textContent=fmt(t.expense);
 $("remainingValue").textContent=fmt(t.remaining);$("incomeValue").textContent=fmt(t.income);
}
function movementHTML(r,actions=true){
 const sign=r.tipo==="receita"?"+":"−";
 return `<article class="movement"><div class="movement-main"><strong>${escapeHtml(r.descricao)}</strong><small>${escapeHtml(r.categoria||"")} ${r.subcategoria?"· "+escapeHtml(r.subcategoria):""} · ${escapeHtml(r.data||"")}</small></div><b class="${r.tipo}">${sign} ${fmt(r.valor)}</b>${actions?`<button class="icon-action edit" data-id="${r.id}" title="Editar">✎</button><button class="icon-action delete" data-id="${r.id}" title="Apagar">×</button>`:""}</article>`;
}
function renderRecent(){const list=currentRows().slice(0,5);$("recentList").innerHTML=list.length?list.map(r=>movementHTML(r,false)).join():'<p class="empty">Ainda não existem movimentos neste mês.</p>';}
function filteredRows(){
 const q=$("searchMovement").value.trim().toLowerCase(), type=$("typeFilter").value, month=$("monthFilter").value;
 return rows.filter(r=>(!q||[r.descricao,r.categoria,r.subcategoria,r.notas].join(" ").toLowerCase().includes(q))&&(!type||r.tipo===type)&&(!month||String(r.data).startsWith(month)));
}
function renderMovements(){
 const list=filteredRows();
 $("movementRows").innerHTML=list.length?list.map(r=>`<tr><td>${escapeHtml(r.data)}</td><td>${escapeHtml(r.categoria||"")}</td><td>${escapeHtml(r.subcategoria||"—")}</td><td>${escapeHtml(r.descricao)}</td><td class="${r.tipo}">${r.tipo==="receita"?"+":"−"} ${fmt(r.valor)}</td><td><button class="icon-action edit" data-id="${r.id}">✎</button><button class="icon-action delete" data-id="${r.id}">×</button></td></tr>`).join(""):'<tr><td colspan="6" class="empty">Sem movimentos para apresentar.</td></tr>';
 $("movementMobileList").innerHTML=list.map(r=>movementHTML(r)).join("");
}
function renderAnnual(yearOverride){
 const year=Number(yearOverride ?? $("annualYear").value)||today.getFullYear();
 const cat=$("annualCategory").value, sub=$("annualSubcategory").value;
 const yearRows=rows.filter(r=>String(r.data).startsWith(String(year))&&r.tipo==="despesa");
 const list=yearRows.filter(r=>(!cat||r.categoria===cat)&&(!sub||r.subcategoria===sub));
 $("annualYearTotal").textContent=fmt(yearRows.reduce((s,r)=>s+money(r.valor),0));
 $("annualExpenseTotal").textContent=fmt(list.reduce((s,r)=>s+money(r.valor),0));
 const months=Array.from({length:12},(_,i)=>({label:new Intl.DateTimeFormat("pt-PT",{month:"short"}).format(new Date(year,i,1)),value:list.filter(r=>Number(String(r.data).slice(5,7))===i+1).reduce((s,r)=>s+money(r.valor),0)}));
 const max=Math.max(1,...months.map(x=>x.value));
 $("annualMonths").innerHTML=months.map(m=>`<div class="bar-row"><span>${m.label}</span><div class="bar-track"><i style="width:${m.value/max*100}%"></i></div><b>${fmt(m.value)}</b></div>`).join("");
 const groups={};list.forEach(r=>groups[r.categoria]=(groups[r.categoria]||0)+money(r.valor));
 $("categoryBreakdown").innerHTML=Object.entries(groups).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="breakdown-row"><span>${escapeHtml(k)}</span><strong>${fmt(v)}</strong></div>`).join("")||'<p class="empty">Sem despesas neste período.</p>';
 const subs=[...new Set(rows.filter(r=>r.categoria===cat&&r.subcategoria).map(r=>r.subcategoria))].sort();
 const old=$("annualSubcategory").value;
 $("annualSubcategory").innerHTML='<option value="">Todas</option>'+subs.map(s=>`<option>${escapeHtml(s)}</option>`).join("");
 if(subs.includes(old))$("annualSubcategory").value=old;
}
function openDialog(type="despesa",r=null){
 $("movementForm").reset();$("movementId").value=r?.id||"";$("dialogTitle").textContent=r?"Editar movimento":"Novo movimento";
 $("movementType").value=r?.tipo||type;$("movementCategory").value=r?.categoria||CATEGORIES[0];
 $("movementSubcategory").value=r?.subcategoria||"";$("movementDescription").value=r?.descricao||"";
 $("movementAmount").value=r?.valor??"";$("movementDate").value=r?.data||new Date().toISOString().slice(0,10);
 $("movementNotes").value=r?.notas||"";$("formMessage").textContent="";
 $("movementDialog").showModal();
}
async function saveMovement(e){
 e.preventDefault();const id=$("movementId").value;
 const payload={user_id:user.id,tipo:$("movementType").value,categoria:$("movementCategory").value,subcategoria:$("movementSubcategory").value.trim()||null,descricao:$("movementDescription").value.trim(),valor:Number($("movementAmount").value),data:$("movementDate").value,notas:$("movementNotes").value.trim()||null};
 if(!payload.descricao||!payload.data||!(payload.valor>0))return;
 $("saveMovement").disabled=true;
 const result=id?await client.from("movimentos_novo").update(payload).eq("id",id).eq("user_id",user.id):await client.from("movimentos_novo").insert(payload);
 $("saveMovement").disabled=false;
 if(result.error){$("formMessage").textContent="Não foi possível guardar: "+result.error.message;return;}
 $("movementDialog").close();toast("Movimento guardado.");await refresh();
}
async function deleteMovement(id){
 if(!confirm("Queres apagar este movimento?"))return;
 const {error}=await client.from("movimentos_novo").delete().eq("id",id).eq("user_id",user.id);
 if(error){toast("Erro ao apagar: "+error.message,true);return;}toast("Movimento apagado.");await refresh();
}
function savePrefs(){
 try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}catch(_e){}
 if(client&&user){
  client.auth.updateUser({data:{...(user.user_metadata||{}),myfinance_preferences:prefs}}).then(({data,error})=>{if(!error&&data?.user)user=data.user;});
 }
}
function effectiveTheme(){
 if(prefs.theme==="dark")return "dark";
 if(prefs.theme==="light")return "light";
 return window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
}
function applyAppearance(){
 document.documentElement.dataset.theme=effectiveTheme();
 document.documentElement.style.setProperty("--primary",prefs.accent||DEFAULT_PREFS.accent);
 document.querySelectorAll("[data-theme-choice]").forEach(b=>b.classList.toggle("selected",b.dataset.themeChoice===prefs.theme));
 document.querySelectorAll("[data-accent]").forEach(b=>b.classList.toggle("selected",b.dataset.accent===prefs.accent));
}
function renderSettings(){
 if(!user)return;
 const email=user.email||"";
 const displayName=user.user_metadata?.full_name||user.user_metadata?.name||"";
 $("profileName").value=displayName;
 $("profileEmail").value=email;
 $("accountEmail").textContent=email||"—";
 const created=user.created_at?new Intl.DateTimeFormat("pt-PT").format(new Date(user.created_at)):"—";
 $("accountCreated").textContent=created;
 applyAppearance();
}
async function saveProfile(e){
 e.preventDefault();
 const name=$("profileName").value.trim();
 $("saveProfile").disabled=true;
 const {data,error}=await client.auth.updateUser({data:{...(user.user_metadata||{}),full_name:name}});
 $("saveProfile").disabled=false;
 if(error){$("profileMessage").textContent="Não foi possível guardar: "+error.message;$("profileMessage").classList.add("error");return;}
 user=data.user||user;
 $("profileMessage").textContent="Perfil atualizado.";$("profileMessage").classList.remove("error");
 toast("Perfil atualizado.");
}
async function changePassword(e){
 e.preventDefault();
 const password=$("newPassword").value, confirmation=$("confirmPassword").value;
 if(password.length<6){$("passwordMessage").textContent="A palavra-passe deve ter pelo menos 6 caracteres.";return;}
 if(password!==confirmation){$("passwordMessage").textContent="As palavras-passe não coincidem.";$("passwordMessage").classList.add("error");return;}
 $("changePasswordBtn").disabled=true;
 const {error}=await client.auth.updateUser({password});
 $("changePasswordBtn").disabled=false;
 if(error){$("passwordMessage").textContent="Não foi possível alterar: "+error.message;$("passwordMessage").classList.add("error");return;}
 $("passwordForm").reset();$("passwordMessage").textContent="Palavra-passe alterada com sucesso.";$("passwordMessage").classList.remove("error");
 toast("Palavra-passe alterada.");
}

function switchTab(tab){
 activeTab=tab;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 ["home","movements","annual","settings"].forEach(x=>$(x+"Tab").hidden=x!==tab);
 $("settingsButton").classList.toggle("active",tab==="settings");
 $("settingsButton").setAttribute("aria-pressed",tab==="settings"?"true":"false");
 if(tab==="movements")renderMovements();if(tab==="annual")renderAnnual();if(tab==="settings")renderSettings();
}

$("authForm").addEventListener("submit",async e=>{e.preventDefault();const {error}=await client.auth.signInWithPassword({email:$("email").value,password:$("password").value});setAuthMessage(error?error.message:"A entrar... ",!!error);});
$("signupBtn").addEventListener("click",async()=>{const {data,error}=await client.auth.signUp({email:$("email").value,password:$("password").value});setAuthMessage(error?error.message:(data.session?"Conta criada.":"Conta criada. Confirma o email para entrares."),!!error);});
$("logoutBtn").addEventListener("click",()=>client.auth.signOut());
$("settingsButton").addEventListener("click",()=>switchTab(activeTab==="settings"?"home":"settings"));
$("profileForm").addEventListener("submit",saveProfile);
$("passwordForm").addEventListener("submit",changePassword);
document.querySelectorAll("[data-theme-choice]").forEach(b=>b.addEventListener("click",()=>{prefs.theme=b.dataset.themeChoice;savePrefs();applyAppearance();}));
document.querySelectorAll("[data-accent]").forEach(b=>b.addEventListener("click",()=>{prefs.accent=b.dataset.accent;savePrefs();applyAppearance();}));
if(window.matchMedia){colorSchemeMedia=window.matchMedia("(prefers-color-scheme: dark)");const onSchemeChange=()=>{if(prefs.theme==="auto")applyAppearance();};if(colorSchemeMedia.addEventListener)colorSchemeMedia.addEventListener("change",onSchemeChange);else if(colorSchemeMedia.addListener)colorSchemeMedia.addListener(onSchemeChange);}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.go)));
$("prevMonth").addEventListener("click",()=>{const d=monthDate(selectedMonth);d.setMonth(d.getMonth()-1);selectedMonth=monthKey(d);renderAll();});
$("nextMonth").addEventListener("click",()=>{const d=monthDate(selectedMonth);d.setMonth(d.getMonth()+1);selectedMonth=monthKey(d);renderAll();});
$("addExpense").addEventListener("click",()=>openDialog("despesa"));$("addIncome").addEventListener("click",()=>openDialog("receita"));$("newMovement").addEventListener("click",()=>openDialog());
$("closeDialog").addEventListener("click",()=>$("movementDialog").close());$("cancelDialog").addEventListener("click",()=>$("movementDialog").close());
$("movementForm").addEventListener("submit",saveMovement);
["searchMovement","typeFilter","monthFilter"].forEach(id=>$(id).addEventListener("input",renderMovements));
$("annualYear").innerHTML=Array.from({length:8},(_,i)=>`<option value="${today.getFullYear()-i}">${today.getFullYear()-i}</option>`).join("");
$("annualYear").value=String(today.getFullYear());
const updateAnnualYear=()=>renderAnnual(Number($("annualYear").value));
$("annualYear").addEventListener("change",updateAnnualYear);
$("annualYear").addEventListener("input",updateAnnualYear);
document.addEventListener("change",e=>{if(e.target && e.target.id==="annualYear") renderAnnual(Number(e.target.value));},true);
$("annualCategory").addEventListener("change",()=>{ $("annualSubcategory").value="";renderAnnual();});
$("annualSubcategory").addEventListener("change",renderAnnual);
document.addEventListener("click",e=>{
 const edit=e.target.closest(".edit"), del=e.target.closest(".delete"), cat=e.target.closest("[data-category]");
 if(edit){const r=rows.find(x=>String(x.id)===edit.dataset.id);if(r)openDialog(r.tipo,r);}
 if(del)deleteMovement(del.dataset.id);
 if(cat){switchTab("movements");$("searchMovement").value=cat.dataset.category;renderMovements();}
});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
init();
})();