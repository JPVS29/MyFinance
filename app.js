(() => {
"use strict";
const cfg = window.MYFINANCE_CONFIG || {};
const $ = id => document.getElementById(id);
const CATEGORIES = ["Carro","Pais","Investimento","Jantar/Almoço","Fim de Semana","Extras","Euromilhões","Apostas","Encomendas","Vodafone","Cabelo","Ginasio","Outros"];
const ICONS = {"Receitas":"💰","Carro":"🚗","Pais":"👨‍👩‍👧","Investimento":"📈","Jantar/Almoço":"🍽️","Fim de Semana":"🎉","Extras":"✨","Euromilhões":"🎟️","Apostas":"🎯","Encomendas":"📦","Vodafone":"📱","Cabelo":"💈","Ginasio":"🏋️","Outros":"📁"};
// Cores fixas por categoria. O verde fica reservado à receita/saldo positivo.
const CATEGORY_COLORS = {
 "Carro":"#3b82f6", "Pais":"#f59e0b", "Investimento":"#8b5cf6",
 "Jantar/Almoço":"#ef4444", "Fim de Semana":"#ec4899", "Extras":"#14b8a6",
 "Euromilhões":"#a855f7", "Apostas":"#f97316", "Encomendas":"#06b6d4",
 "Vodafone":"#64748b", "Cabelo":"#d946ef", "Ginasio":"#84cc16", "Outros":"#94a3b8"
};
const fmt = n => new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(Number(n)||0);
const today = new Date();
const monthKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
const monthDate = key => { const [y,m]=key.split("-").map(Number); return new Date(y,m-1,1); };
const monthName = d => new Intl.DateTimeFormat("pt-PT",{month:"long",year:"numeric"}).format(d);
let client, user=null, rows=[], selectedMonth=monthKey(today), activeTab="home", categoriesExpanded=false, monthlyChartVisible=false, annualChartVisible=false;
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
function renderAll(){renderMonth();renderCategories();renderSummary();renderMovements();renderMonthlyAnalysis();renderAnnual();}
function renderMonth(){
 const label=monthName(monthDate(selectedMonth));
 $("monthLabel").textContent=label;
 $("monthlyMonthLabel").textContent=label;
}
function rankedCategories(){
 const counts=new Map(CATEGORIES.map(c=>[c,0]));
 rows.forEach(r=>{if(counts.has(r.categoria))counts.set(r.categoria,counts.get(r.categoria)+1);});
 return CATEGORIES.map((category,index)=>({category,index,count:counts.get(category)||0}))
  .sort((a,b)=>b.count-a.count||a.index-b.index).map(x=>x.category);
}
function categoryButtons(list){
 return list.map(c=>`<button class="category-item" data-category="${escapeHtml(c)}"><span>${ICONS[c]||"📁"}</span><small>${escapeHtml(c)}</small></button>`).join("");
}
function renderCategories(){
 const ordered=rankedCategories(), popular=ordered.slice(0,5), remaining=ordered.slice(5);
 const movementCategory=$("movementCategory").value;
 const movementCategoryFilter=$("movementCategoryFilter").value;
 const annualCategory=$("annualCategory").value;
 $("categoryGrid").innerHTML=categoryButtons(popular);
 $("moreCategories").innerHTML=categoryButtons(remaining);
 $("moreCategories").hidden=!categoriesExpanded;
 $("categoryExpand").setAttribute("aria-expanded",categoriesExpanded?"true":"false");
 $("categoryExpand").setAttribute("aria-label",categoriesExpanded?"Ocultar restantes categorias":"Ver restantes categorias");
 $("categoryExpand").title=categoriesExpanded?"Ocultar categorias":"Ver restantes categorias";
 $("categoryExpand").textContent=categoriesExpanded?"‹":"›";
 $("movementCategory").innerHTML='<option value="" selected disabled>Seleciona uma categoria</option>'+CATEGORIES.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
 if(CATEGORIES.includes(movementCategory))$("movementCategory").value=movementCategory;
 $("movementCategoryFilter").innerHTML='<option value="">Todas as categorias</option>'+CATEGORIES.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
 if(CATEGORIES.includes(movementCategoryFilter))$("movementCategoryFilter").value=movementCategoryFilter;
 $("annualCategory").innerHTML='<option value="">Todas as categorias</option>'+CATEGORIES.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
 if(CATEGORIES.includes(annualCategory))$("annualCategory").value=annualCategory;
 updateSubcategoryVisibility(false);
}
function colorForCategory(category){if(category==="Saldo")return "#14532d";if(category==="Receitas")return "#16834d";return CATEGORY_COLORS[category]||CATEGORY_COLORS.Outros;}
function categoryExpenseGroups(list){
 const groups={};
 (list||[]).filter(r=>r.tipo==="despesa").forEach(r=>{
  const category=CATEGORIES.includes(r.categoria)?r.categoria:"Outros";
  groups[category]=(groups[category]||0)+money(r.valor);
 });
 return groups;
}
function totalYearForGroups(groups){return Object.values(groups).reduce((sum,value)=>sum+money(value),0);}
// Gráfico financeiro: as despesas ocupam a parte gasta da receita e o verde representa o saldo restante.
// Quando as despesas ultrapassam as receitas, o círculo passa a representar 100% das despesas e o défice é indicado na legenda.
function drawIncomeExpenseDonut(donutId,totalId,legendId,expenseGroups,incomeValue,expenseValue){
 const donut=$(donutId), totalEl=$(totalId), legend=$(legendId);
 const income=Math.max(0,money(incomeValue));
 const expense=Math.max(0,money(expenseValue));
 const expenseEntries=Object.entries(expenseGroups||{}).filter(([,value])=>money(value)>0).sort((a,b)=>b[1]-a[1]);
 const balance=income-expense;
 const denominator=income>expense?income:expense;
 const entries=expenseEntries.slice();
 if(balance>0)entries.push(["Saldo",balance]);
 totalEl.textContent=fmt(expense);
 if(!entries.length||denominator<=0){
  donut.style.background="conic-gradient(var(--chart-empty, #e5e7eb) 0% 100%)";
  legend.innerHTML='<p class="empty">Ainda não existem receitas ou despesas neste período.</p>';
  return;
 }
 let cursor=0;
 const stops=[];
 entries.forEach(([category,value],index)=>{
  const start=cursor;
  const end=index===entries.length-1?100:Math.min(100,cursor+money(value)/denominator*100);
  stops.push(`${colorForCategory(category)} ${start}% ${end}%`);
  cursor=end;
 });
 donut.style.background=`conic-gradient(${stops.join(",")})`;
 legend.innerHTML=entries.map(([category,value])=>{
  const pct=Math.round(money(value)/denominator*100);
  const label=category==="Saldo"?"Saldo restante":category;
  const icon=category==="Saldo"?"💚":(ICONS[category]||"📁");
  return `<div class="chart-legend-row"><span><i class="category-color-dot" style="background:${colorForCategory(category)}"></i>${icon} ${escapeHtml(label)}</span><strong>${fmt(value)} <small>${pct}%</small></strong></div>`;
 }).join("");
 if(balance<0){
  legend.innerHTML+=`<div class="finance-chart-alert"><span>Despesas acima das receitas</span><strong>${fmt(Math.abs(balance))}</strong></div>`;
 }else if(income===0&&expense>0){
  legend.innerHTML+='<div class="finance-chart-alert"><span>Sem receitas registadas neste período</span></div>';
 }
}
function drawCategoryDonut(donutId,totalId,legendId,groups,totalOverride){
 const donut=$(donutId), totalEl=$(totalId), legend=$(legendId);
 const entries=Object.entries(groups||{}).filter(([,value])=>money(value)>0).sort((a,b)=>b[1]-a[1]);
 const total=Number.isFinite(totalOverride)?totalOverride:totalYearForGroups(groups||{});
 totalEl.textContent=fmt(total);
 if(!entries.length||total<=0){
  donut.style.background="conic-gradient(var(--chart-empty, #e5e7eb) 0% 100%)";
  legend.innerHTML='<p class="empty">Sem movimentos para apresentar no gráfico.</p>';
  return;
 }
 let cursor=0;
 const stops=[];
 entries.forEach(([category,value])=>{
  const start=cursor;
  cursor+=money(value)/total*100;
  stops.push(`${colorForCategory(category)} ${start}% ${cursor}%`);
 });
 donut.style.background=`conic-gradient(${stops.join(",")})`;
 legend.innerHTML=entries.map(([category,value])=>{
  const pct=Math.round(money(value)/total*100);
  return `<div class="chart-legend-row"><span><i class="category-color-dot" style="background:${colorForCategory(category)}"></i>${ICONS[category]||"📁"} ${escapeHtml(category)}</span><strong>${fmt(value)} <small>${pct}%</small></strong></div>`;
 }).join("");
}
function updateSubcategoryVisibility(clearIfHidden=false){
 const category=$("movementCategory").value;
 const incomeMode=$("movementForm").dataset.mode==="income";
 const hidden=incomeMode||category==="Pais"||category==="Euromilhões";
 $("movementSubcategoryField").hidden=hidden;
 $("movementSubcategory").disabled=hidden;
 if(hidden&&clearIfHidden)$("movementSubcategory").value="";
}
function configureMovementForm(incomeMode){
 const form=$("movementForm");
 form.dataset.mode=incomeMode?"income":"expense";
 // O formulário de despesa é exclusivo para despesas: não mostrar nem permitir alterar o tipo.
 $("movementTypeField").hidden=true;
 $("movementType").value=incomeMode?"receita":"despesa";
 $("movementType").disabled=true;
 $("movementCategoryField").hidden=incomeMode;
 $("movementCategory").disabled=incomeMode;
 $("movementCategory").required=!incomeMode;
 $("expenseItemsField").hidden=incomeMode;
 $("movementDescriptionField").hidden=incomeMode;
 $("movementDescription").disabled=incomeMode;
 $("movementAmountLabel").textContent=incomeMode?"Valor (€) *":"Valor total (€) *";
 $("movementAmount").readOnly=false;
 $("incomeDescriptionField").hidden=!incomeMode;
 $("incomeDescription").disabled=!incomeMode;
 $("incomeDescription").required=incomeMode;
 // Nas receitas não existe campo de data: a data atual é atribuída automaticamente ao guardar.
 $("movementDateField").hidden=incomeMode;
 $("movementDate").disabled=incomeMode;
 $("movementTimeField").hidden=incomeMode;
 $("movementIncludeTime").disabled=incomeMode;
 $("movementTime").disabled=incomeMode;
 $("movementTimeValueField").hidden=incomeMode||!$("movementIncludeTime").checked;
 $("movementNotes").required=false;
 $("movementNotesLabel").textContent="Notas (opcional)";
 $("movementFormHint").textContent=incomeMode
  ?"Para registar uma receita, escolhe Ordenado ou Outras e indica o valor. As notas são opcionais."
  :"Só a categoria e o valor são obrigatórios. Podes adicionar artigos para calcular automaticamente o valor total, ou introduzir o valor manualmente.";
 $("movementAmountHelp").textContent=incomeMode
  ?"Indica o valor da receita."
  :"Podes introduzir o valor manualmente ou adicionar artigos para calcular o total.";
 if(incomeMode){
  $("movementCategory").value="";
  $("movementSubcategory").value="";
  $("movementDate").value=localDateKey();
 }else{
  $("movementType").value="despesa";
 }
 updateSubcategoryVisibility(false);
}

function renderSummary(){
 const list=currentRows(), t=totals(list);
 const groups=categoryExpenseGroups(list);
 drawIncomeExpenseDonut("donut", "homeChartTotal", "homeCategoryLegend", groups, t.income, t.expense);
 $("homeChartTotal").textContent=fmt(t.expense);
 $("balanceValue2").textContent=fmt(t.balance);
 $("expenseValue2").textContent=fmt(t.expense);
 $("incomeValue").textContent=fmt(t.income);
}
function movementDateLabel(r){
 const date=escapeHtml(r.data||"");
 const time=r.hora?String(r.hora).slice(0,5):"";
 return date+(time?" · "+escapeHtml(time):"");
}
let viewingMovementId=null;
function expenseItemSummary(items){
 return (Array.isArray(items)?items:[]).map(item=>String(item?.nome||"").trim()).filter(Boolean).join(", ");
}
function normalizeExpenseItems(items){
 if(!Array.isArray(items))return [];
 return items.map(item=>({nome:String(item?.nome??item?.name??"").trim(),quantidade:Number(item?.quantidade??item?.quantity??1),valor:Number(item?.valor??item?.price??0)})).filter(item=>item.nome&&Number.isFinite(item.quantidade)&&item.quantidade>0&&Number.isFinite(item.valor)&&item.valor>0);
}
function movementFreeDescription(r){
 const text=String(r?.descricao||"");
 const summary=expenseItemSummary(r?.itens);
 const fallbackValues=[summary,String(r?.categoria||""),String(r?.subcategoria||"")].filter(Boolean);
 return fallbackValues.includes(text)?"":text;
}
function renderExpenseItems(items=[]){
 const list=$("expenseItemsList");
 const safeItems=Array.isArray(items)?items:[];
 list.innerHTML=safeItems.map((item,index)=>`<div class="expense-item-row" data-item-row="${index}">
  <label><span>Artigo</span><input data-item-name maxlength="100" value="${escapeHtml(item?.nome??item?.name??"")}" placeholder="Ex.: Café" autocomplete="off"></label>
  <label><span>Quantidade</span><input data-item-quantity type="number" min="1" step="1" value="${item?.quantidade??item?.quantity??1}" inputmode="numeric"></label>
  <label><span>Preço un. (€)</span><input data-item-price type="number" min="0.01" step="0.01" value="${item?.valor??item?.price??""}" placeholder="0,00" inputmode="decimal"></label>
  <div class="expense-item-line-total"><small>Total</small><strong data-line-total>—</strong></div>
  <button class="icon-action delete-item" data-remove-expense-item type="button" title="Remover artigo" aria-label="Remover artigo">×</button>
 </div>`).join("");
 recalculateExpenseTotal();
}
function collectExpenseItems(){
 const rows=[...$("expenseItemsList").querySelectorAll(".expense-item-row")];
 const entered=rows.map(row=>({
  nome:row.querySelector("[data-item-name]").value.trim(),
  rawQuantidade:row.querySelector("[data-item-quantity]").value.trim(),
  quantidade:Number(row.querySelector("[data-item-quantity]").value),
  rawValor:row.querySelector("[data-item-price]").value.trim(),
  valor:Number(row.querySelector("[data-item-price]").value)
 })).filter(item=>item.nome||item.rawValor);
 const invalid=entered.some(item=>!item.nome||!item.rawValor||!Number.isFinite(item.quantidade)||item.quantidade<1||!Number.isInteger(item.quantidade)||!Number.isFinite(item.valor)||item.valor<=0);
 const items=entered.filter(item=>item.nome&&item.rawValor&&Number.isFinite(item.quantidade)&&item.quantidade>=1&&Number.isInteger(item.quantidade)&&Number.isFinite(item.valor)&&item.valor>0).map(({nome,quantidade,valor})=>({nome,quantidade,valor:Number(valor.toFixed(2))}));
 return {items,invalid};
}
function recalculateExpenseTotal(){
 const amountInput=$("movementAmount");
 if(!amountInput||$("movementForm").dataset.mode==="income")return;
 const rows=[...$("expenseItemsList").querySelectorAll(".expense-item-row")];
 rows.forEach(row=>{
  const quantity=Number(row.querySelector("[data-item-quantity]").value);
  const price=Number(row.querySelector("[data-item-price]").value);
  const valid=Number.isInteger(quantity)&&quantity>0&&Number.isFinite(price)&&price>0;
  const target=row.querySelector("[data-line-total]");
  if(target)target.textContent=valid?fmt(quantity*price):"—";
 });
 const {items,invalid}=collectExpenseItems();
 const hasEntered=rows.some(row=>row.querySelector("[data-item-name]").value.trim()||row.querySelector("[data-item-price]").value.trim());
 if(hasEntered){
  amountInput.dataset.itemsActive="true";
  amountInput.readOnly=true;
  if(invalid){amountInput.value="";$("movementAmountHelp").textContent="Completa o artigo, a quantidade e o preço unitário de cada linha.";}
  else{
   const total=items.reduce((sum,item)=>sum+item.quantidade*item.valor,0);
   amountInput.value=total.toFixed(2);
   $("movementAmountHelp").textContent="Total calculado automaticamente: quantidade × preço unitário.";
  }
 }else{
  if(amountInput.dataset.itemsActive==="true")amountInput.value="";
  delete amountInput.dataset.itemsActive;
  amountInput.readOnly=false;
  $("movementAmountHelp").textContent="Podes introduzir o valor manualmente ou adicionar artigos para calcular o total.";
 }
}
function movementDetailField(label,value,wide=false){
 return `<div class="movement-detail-field${wide?" movement-detail-wide":""}"><small>${escapeHtml(label)}</small><div>${escapeHtml(value??"—")}</div></div>`;
}
function openMovementView(id){
 const r=rows.find(item=>String(item.id)===String(id));
 if(!r)return;
 viewingMovementId=String(r.id);
 const typeLabel=r.tipo==="receita"?"Receita":"Despesa";
 $("movementViewTitle").textContent=`Detalhes da ${r.tipo==="receita"?"receita":"despesa"}`;
 const fields=[
  movementDetailField("Tipo",typeLabel),
  movementDetailField("Valor",fmt(r.valor)),
  movementDetailField("Categoria",r.categoria||"—"),
  movementDetailField("Subcategoria",r.subcategoria||"—"),
  movementDetailField("Artigos",Array.isArray(r.itens)&&r.itens.length?r.itens.map(item=>{const qty=Number(item.quantidade??item.quantity??1);const unit=Number(item.valor??item.price);return `${item.nome||item.name||"Artigo"} — ${qty} × ${fmt(unit)} = ${fmt(qty*unit)}`;}).join("\n"):"Sem artigos discriminados.",true),
  movementDetailField("Descrição livre",movementFreeDescription(r)||"—",true),
  movementDetailField("Data",r.data||"—"),
  movementDetailField("Hora",r.hora?String(r.hora).slice(0,5):"Não indicada"),
  movementDetailField("Notas",r.notas||"Sem notas adicionadas.",true)
 ];
 $("movementViewContent").innerHTML=fields.join("");
 $("movementViewDialog").showModal();
}
function movementHTML(r,actions=true,clickable=false){
 const sign=r.tipo==="receita"?"+":"−";
 const viewAttrs=clickable?`data-view-id="${escapeHtml(r.id)}" tabindex="0" aria-label="Ver detalhes de ${escapeHtml(r.descricao)}"` : "";
 return `<article class="movement${clickable?" movement-clickable":""}" ${viewAttrs}><div class="movement-main"><strong>${escapeHtml(r.descricao)}</strong><small>${escapeHtml(r.categoria||"")} ${r.subcategoria?"· "+escapeHtml(r.subcategoria):""} · ${movementDateLabel(r)}</small></div><b class="${r.tipo}">${sign} ${fmt(r.valor)}</b>${actions?`<button class="icon-action edit" data-id="${r.id}" title="Editar" aria-label="Editar movimento">✎</button><button class="icon-action delete" data-id="${r.id}" title="Apagar" aria-label="Apagar movimento">×</button>`:""}</article>`;
}
function filteredRows(){
 const category=$("movementCategoryFilter").value;
 const type=$("typeFilter").value, month=$("monthFilter").value;
 return rows.filter(r=>(!category||r.categoria===category)&&(!type||r.tipo===type)&&(!month||String(r.data).startsWith(month)));
}
function renderMovements(){
 const list=filteredRows();
 $("movementRows").innerHTML=list.length?list.map(r=>`<tr data-view-id="${escapeHtml(r.id)}" tabindex="0" aria-label="Ver detalhes de ${escapeHtml(r.descricao)}"><td>${movementDateLabel(r)}</td><td>${escapeHtml(r.categoria||"")}</td><td>${escapeHtml(r.subcategoria||"—")}</td><td>${escapeHtml(r.descricao)}</td><td class="${r.tipo}">${r.tipo==="receita"?"+":"−"} ${fmt(r.valor)}</td><td><button class="icon-action edit" data-id="${r.id}" title="Editar" aria-label="Editar movimento">✎</button><button class="icon-action delete" data-id="${r.id}" title="Apagar" aria-label="Apagar movimento">×</button></td></tr>`).join(""):'<tr><td colspan="6" class="empty">Sem movimentos para apresentar.</td></tr>';
 $("movementMobileList").innerHTML=list.map(r=>movementHTML(r,true,true)).join("");
}
function renderMonthlyAnalysis(){
 const list=currentRows(), t=totals(list);
 $("monthlyTotals").innerHTML=[
  {label:"Receitas",value:t.income,kind:"income"},
  {label:"Despesas",value:t.expense,kind:"expense"},
  {label:"Saldo",value:t.balance,kind:"balance"}
 ].map(x=>`<div class="monthly-stat ${x.kind}"><small>${x.label}</small><strong>${fmt(x.value)}</strong></div>`).join("");
 const groups=categoryExpenseGroups(list);
 const ordered=Object.entries(groups).sort((a,b)=>b[1]-a[1]);
 $("monthlyCategoryBreakdown").innerHTML=ordered.length?ordered.map(([category,value])=>{
  const pct=t.expense>0?Math.round(value/t.expense*100):0;
  const color=colorForCategory(category);
  return `<button type="button" class="monthly-category-row monthly-category-clickable" data-category="${escapeHtml(category)}" data-analysis-month-category="true" aria-label="Ver movimentos de ${escapeHtml(category)} neste mês"><span class="monthly-category-heading"><span><i class="category-color-dot" style="background:${color}"></i>${ICONS[category]||"📁"} ${escapeHtml(category)}</span><strong>${fmt(value)} <small>${pct}%</small></strong></span><span class="bar-track"><i style="width:${pct}%;background:${color}"></i></span></button>`;
 }).join(""):'<p class="empty">Ainda não existem despesas neste mês.</p>';
 drawCategoryDonut("monthlyDonut","monthlyChartTotal","monthlyChartLegend",groups,t.expense);
 $("monthlyChartPanel").hidden=!monthlyChartVisible;
 $("monthlyChartToggle").textContent=monthlyChartVisible?"Ocultar gráfico":"▥ Analisar gráfico";
 $("monthlyChartToggle").setAttribute("aria-expanded",monthlyChartVisible?"true":"false");
}
function renderAnnual(yearOverride){
 const year=Number(yearOverride ?? $("annualYear").value)||today.getFullYear();
 const cat=$("annualCategory").value;
 const allYearRows=rows.filter(r=>String(r.data||"").startsWith(String(year)));
 const yearExpenseRows=allYearRows.filter(r=>r.tipo==="despesa");
 const yearIncomeRows=allYearRows.filter(r=>r.tipo==="receita");
 const list=yearExpenseRows.filter(r=>!cat||r.categoria===cat);
 const totalYear=yearExpenseRows.reduce((sum,r)=>sum+money(r.valor),0);
 const totalIncome=yearIncomeRows.reduce((sum,r)=>sum+money(r.valor),0);
 // O investimento é uma parcela das despesas anuais e não é descontado novamente do saldo.
 const totalInvestment=yearExpenseRows.filter(r=>r.categoria==="Investimento").reduce((sum,r)=>sum+money(r.valor),0);
 const annualBalance=totalIncome-totalYear;
 $("annualYearTotal").textContent=fmt(totalYear);
 $("annualIncomeTotal").textContent=fmt(totalIncome);
 $("annualInvestmentTotal").textContent=fmt(totalInvestment);
 $("annualBalanceTotal").textContent=fmt(annualBalance);
 $("annualBalanceCard").classList.toggle("negative",annualBalance<0);
 const months=Array.from({length:12},(_,i)=>({label:new Intl.DateTimeFormat("pt-PT",{month:"short"}).format(new Date(year,i,1)),value:list.filter(r=>Number(String(r.data).slice(5,7))===i+1).reduce((sum,r)=>sum+money(r.valor),0)}));
 const max=Math.max(1,...months.map(x=>x.value));
 $("annualMonths").innerHTML=months.map(m=>`<div class="bar-row"><span>${m.label}</span><div class="bar-track"><i style="width:${m.value/max*100}%"></i></div><b>${fmt(m.value)}</b></div>`).join("");
 const groups=categoryExpenseGroups(list);
 const ordered=Object.entries(groups).sort((a,b)=>b[1]-a[1]);
 $("categoryBreakdown").innerHTML=ordered.map(([category,value])=>`<div class="breakdown-row"><span><i class="category-color-dot" style="background:${colorForCategory(category)}"></i>${ICONS[category]||"📁"} ${escapeHtml(category)}</span><strong>${fmt(value)}</strong></div>`).join("")||'<p class="empty">Sem despesas neste período.</p>';
 const annualAllGroups=categoryExpenseGroups(yearExpenseRows);
 drawIncomeExpenseDonut("annualDonut","annualChartTotal","annualChartLegend",annualAllGroups,totalIncome,totalYear);
 $("annualChartPanel").hidden=!annualChartVisible;
 $("annualChartToggle").textContent=annualChartVisible?"Ocultar gráfico":"▥ Analisar gráfico";
 $("annualChartToggle").setAttribute("aria-expanded",annualChartVisible?"true":"false");
}
function localDateKey(date=new Date()){
 return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
function localTimeKey(date=new Date()){
 return `${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`;
}
function openDialog(type="",r=null){
 $("movementForm").reset();
 delete $("movementAmount").dataset.itemsActive;
 $("movementId").value=r?.id||"";
 const incomeMode=(r?.tipo||type)==="receita";
 $("dialogTitle").textContent=r?"Editar movimento":(incomeMode?"Adicionar receita":"Adicionar Despesa");
 $("movementType").value=r?.tipo||type||"";
 $("movementCategory").value=r?.categoria||"";
 $("movementSubcategory").value=r?.subcategoria||"";
 $("movementDescription").value=incomeMode?"":movementFreeDescription(r);
 $("incomeDescription").value=incomeMode?(r?( ["Ordenado","Outras"].includes(r.descricao)?r.descricao:"Outras" ):"Ordenado"):"";
 $("movementAmount").value=r?.valor??"";
 $("movementDate").value=r?.data||localDateKey();
 const savedTime=r?.hora?String(r.hora).slice(0,5):"";
 $("movementIncludeTime").checked=!!savedTime;
 $("movementTime").value=savedTime||localTimeKey();
 $("movementTimeValueField").hidden=!savedTime;
 $("movementNotes").value=r?.notas||"";
 $("formMessage").textContent="";
 configureMovementForm(incomeMode);
 renderExpenseItems(incomeMode?[]:(Array.isArray(r?.itens)?r.itens:(r?[]:[{}])));
 $("movementDialog").showModal();
}
async function saveMovement(e){
 e.preventDefault();
 const id=$("movementId").value;
 const incomeMode=$("movementForm").dataset.mode==="income";
 const category=incomeMode?"Receitas":$("movementCategory").value;
 const subcategory=incomeMode?"":$("movementSubcategory").value.trim();
 const itemState=incomeMode?{items:[],invalid:false}:collectExpenseItems();
 if(!incomeMode&&!category){$("formMessage").textContent="Seleciona uma categoria.";return;}
 if(itemState.invalid){$("formMessage").textContent="Completa o artigo, a quantidade e o preço unitário de todas as linhas adicionadas.";return;}
 const items=itemState.items;
 const computedTotal=items.reduce((sum,item)=>sum+item.quantidade*item.valor,0);
 const amount=items.length?Number(computedTotal.toFixed(2)):Number($("movementAmount").value);
 if(!(amount>0)||!Number.isFinite(amount)){$("formMessage").textContent="Indica um valor superior a zero ou adiciona artigos com preço.";return;}
 const incomeDescription=$("incomeDescription").value;
 const notes=$("movementNotes").value.trim();
 if(incomeMode&&!incomeDescription){$("formMessage").textContent="Seleciona Ordenado ou Outras.";return;}
 const freeDescription=incomeMode?incomeDescription:$("movementDescription").value.trim();
 const articlesSummary=expenseItemSummary(items);
 const description=incomeMode?incomeDescription:(freeDescription||articlesSummary||subcategory||category);
 // Para "Ordenado", usar o dia 1 do mês/ano da receita que está a ser editada.
 // Numa nova receita, usar o dia 1 do mês atual. Para "Outras", preservar a data existente
 // ou usar a data de hoje quando se trata de uma nova receita.
 const existingMovement=id?rows.find(row=>String(row.id)===String(id)):null;
 const todayKey=localDateKey();
 const incomeBaseDate=existingMovement?.data || todayKey;
 const incomeDate=incomeDescription==="Ordenado"
  ? `${incomeBaseDate.slice(0,7)}-01`
  : incomeBaseDate;
 const payload={
  user_id:user.id,
  tipo:incomeMode?"receita":"despesa",
  categoria:category,
  subcategoria:subcategory||null,
  descricao:description,
  valor:amount,
  data:incomeMode?incomeDate:($("movementDate").value||localDateKey()),
  notas:notes||null,
  itens:incomeMode||!items.length?null:items
 };
 if(!incomeMode&&$("movementIncludeTime").checked){
  payload.hora=$("movementTime").value||localTimeKey();
 }else if(existingMovement?.hora){
  // Permite retirar a hora de um movimento que já a tenha guardada.
  payload.hora=null;
 }
 $("saveMovement").disabled=true;
 try{
  const result=id?await client.from("movimentos_novo").update(payload).eq("id",id).eq("user_id",user.id):await client.from("movimentos_novo").insert(payload);
  if(result.error){
   const hourWasRequested=!incomeMode&&$("movementIncludeTime").checked;
   if(/itens|column/i.test(result.error.message)&&/does not exist|schema cache|could not find/i.test(result.error.message)){
    $("formMessage").textContent="Para guardar os artigos, executa primeiro o ficheiro SUPABASE_ITENS.sql no SQL Editor do Supabase.";
   }else{
    $("formMessage").textContent=hourWasRequested&&/hora|column/i.test(result.error.message)
     ?"Para guardar a hora, executa primeiro a atualização SUPABASE_HORA.sql no Supabase."
     :"Não foi possível guardar: "+result.error.message;
   }
   return;
  }
  $("movementDialog").close();toast("Movimento guardado.");await refresh();
 }catch(err){$("formMessage").textContent="Não foi possível guardar: "+(err?.message||"erro desconhecido");}
 finally{$("saveMovement").disabled=false;}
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
 const theme=effectiveTheme();
 document.documentElement.dataset.theme=theme;
 document.documentElement.style.setProperty("--primary",prefs.accent||DEFAULT_PREFS.accent);
 const themeColor=document.querySelector('meta[name="theme-color"]');
 if(themeColor)themeColor.setAttribute("content",theme==="dark"?"#111214":(prefs.accent||DEFAULT_PREFS.accent));
 document.querySelectorAll("[data-theme-choice]").forEach(b=>b.classList.toggle("selected",b.dataset.themeChoice===prefs.theme));
 document.querySelectorAll("[data-accent]").forEach(b=>b.classList.toggle("selected",b.dataset.accent===prefs.accent));
}
function ageFromBirthDate(value){
 if(!value)return null;
 const parts=value.split("-").map(Number);
 if(parts.length!==3||parts.some(n=>!Number.isFinite(n)))return null;
 const [year,month,day]=parts, now=new Date();
 const born=new Date(year,month-1,day);
 if(born.getFullYear()!==year||born.getMonth()!==month-1||born.getDate()!==day||born>now)return null;
 let age=now.getFullYear()-year;
 if(now.getMonth()<month-1||(now.getMonth()===month-1&&now.getDate()<day))age--;
 return age;
}
function updateProfileAge(){
 const age=ageFromBirthDate($("profileBirthDate").value);
 $("profileAge").textContent=age===null?"Por indicar":`${age} ${age===1?"ano":"anos"}`;
}
function renderSettings(){
 if(!user)return;
 const email=user.email||"";
 const metadata=user.user_metadata||{};
 const displayName=metadata.full_name||metadata.name||"";
 $("profileName").value=displayName;
 $("profileEmail").value=email;
 $("profileBirthDate").value=metadata.birth_date||"";
 $("profileBirthDate").max=localDateKey();
 $("accountEmail").textContent=email||"—";
 const created=user.created_at?new Intl.DateTimeFormat("pt-PT").format(new Date(user.created_at)):"—";
 $("accountCreated").textContent=created;
 updateProfileAge();
 applyAppearance();
}
async function saveProfile(e){
 e.preventDefault();
 const name=$("profileName").value.trim();
 const birthDate=$("profileBirthDate").value;
 if(birthDate&&ageFromBirthDate(birthDate)===null){$("profileMessage").textContent="Indica uma data de nascimento válida, que não seja futura.";$("profileMessage").classList.add("error");return;}
 $("saveProfile").disabled=true;
 const {data,error}=await client.auth.updateUser({data:{...(user.user_metadata||{}),full_name:name,birth_date:birthDate||null}});
 $("saveProfile").disabled=false;
 if(error){$("profileMessage").textContent="Não foi possível guardar: "+error.message;$("profileMessage").classList.add("error");return;}
 user=data.user||user;
 $("profileMessage").textContent="Perfil atualizado.";$("profileMessage").classList.remove("error");
 updateProfileAge();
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
 ["home","movements","monthly","annual","settings"].forEach(x=>$(x+"Tab").hidden=x!==tab);
 $("settingsButton").classList.toggle("active",tab==="settings");
 $("settingsButton").setAttribute("aria-pressed",tab==="settings"?"true":"false");
 if(tab==="movements")renderMovements();
 if(tab==="monthly"){renderMonth();renderMonthlyAnalysis();}
 if(tab==="annual")renderAnnual();
 if(tab==="settings")renderSettings();
}

$("authForm").addEventListener("submit",async e=>{e.preventDefault();const {error}=await client.auth.signInWithPassword({email:$("email").value,password:$("password").value});setAuthMessage(error?error.message:"A entrar... ",!!error);});
$("signupBtn").addEventListener("click",async()=>{const {data,error}=await client.auth.signUp({email:$("email").value,password:$("password").value});setAuthMessage(error?error.message:(data.session?"Conta criada.":"Conta criada. Confirma o email para entrares."),!!error);});
$("logoutBtn").addEventListener("click",()=>client.auth.signOut());
$("settingsButton").addEventListener("click",()=>switchTab(activeTab==="settings"?"home":"settings"));
$("profileForm").addEventListener("submit",saveProfile);
$("profileBirthDate").addEventListener("input",updateProfileAge);
$("profileBirthDate").addEventListener("change",updateProfileAge);
$("passwordForm").addEventListener("submit",changePassword);
$("categoryExpand").addEventListener("click",()=>{categoriesExpanded=!categoriesExpanded;renderCategories();});
document.querySelectorAll("[data-theme-choice]").forEach(b=>b.addEventListener("click",()=>{prefs.theme=b.dataset.themeChoice;savePrefs();applyAppearance();}));
document.querySelectorAll("[data-accent]").forEach(b=>b.addEventListener("click",()=>{prefs.accent=b.dataset.accent;savePrefs();applyAppearance();}));
if(window.matchMedia){colorSchemeMedia=window.matchMedia("(prefers-color-scheme: dark)");const onSchemeChange=()=>{if(prefs.theme==="auto")applyAppearance();};if(colorSchemeMedia.addEventListener)colorSchemeMedia.addEventListener("change",onSchemeChange);else if(colorSchemeMedia.addListener)colorSchemeMedia.addListener(onSchemeChange);}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.go)));
function moveSelectedMonth(amount){const d=monthDate(selectedMonth);d.setMonth(d.getMonth()+amount);selectedMonth=monthKey(d);renderAll();}
$("prevMonth").addEventListener("click",()=>moveSelectedMonth(-1));
$("nextMonth").addEventListener("click",()=>moveSelectedMonth(1));
$("monthlyPrevMonth").addEventListener("click",()=>moveSelectedMonth(-1));
$("monthlyNextMonth").addEventListener("click",()=>moveSelectedMonth(1));
$("addExpense").addEventListener("click",()=>openDialog("despesa"));$("addIncome").addEventListener("click",()=>openDialog("receita"));$("newMovement").addEventListener("click",()=>openDialog());
$("closeDialog").addEventListener("click",()=>$("movementDialog").close());$("cancelDialog").addEventListener("click",()=>$("movementDialog").close());
$("closeMovementView").addEventListener("click",()=>$("movementViewDialog").close());
$("closeMovementViewX").addEventListener("click",()=>$("movementViewDialog").close());
$("editMovementFromView").addEventListener("click",()=>{const r=rows.find(x=>String(x.id)===viewingMovementId);$("movementViewDialog").close();if(r)openDialog(r.tipo,r);});
$("movementForm").addEventListener("submit",saveMovement);
$("addExpenseItem").addEventListener("click",()=>{
 const {items,invalid}=collectExpenseItems();
 const list=$("expenseItemsList");
 const row=document.createElement("div");
 row.className="expense-item-row";
 row.innerHTML=`<label><span>Artigo</span><input data-item-name maxlength="100" placeholder="Ex.: Café" autocomplete="off"></label><label><span>Quantidade</span><input data-item-quantity type="number" min="1" step="1" value="1" inputmode="numeric"></label><label><span>Preço un. (€)</span><input data-item-price type="number" min="0.01" step="0.01" placeholder="0,00" inputmode="decimal"></label><div class="expense-item-line-total"><small>Total</small><strong data-line-total>—</strong></div><button class="icon-action delete-item" data-remove-expense-item type="button" title="Remover artigo" aria-label="Remover artigo">×</button>`;
 list.appendChild(row);
 recalculateExpenseTotal();
 row.querySelector("[data-item-name]").focus();
});
$("expenseItemsList").addEventListener("input",e=>{
 if(e.target.matches("[data-item-name],[data-item-quantity],[data-item-price]"))recalculateExpenseTotal();
});
$("expenseItemsList").addEventListener("click",e=>{
 const button=e.target.closest("[data-remove-expense-item]");
 if(!button)return;
 button.closest(".expense-item-row")?.remove();
 recalculateExpenseTotal();
});
$("movementIncludeTime").addEventListener("change",()=>{
 const enabled=$("movementIncludeTime").checked;
 if(enabled)$("movementTime").value=localTimeKey();
 $("movementTimeValueField").hidden=!enabled;
});
["movementCategoryFilter","typeFilter","monthFilter"].forEach(id=>$(id).addEventListener("input",renderMovements));
["movementCategoryFilter","typeFilter","monthFilter"].forEach(id=>$(id).addEventListener("change",renderMovements));
$("annualYear").innerHTML=Array.from({length:8},(_,i)=>`<option value="${today.getFullYear()-i}">${today.getFullYear()-i}</option>`).join("");
$("annualYear").value=String(today.getFullYear());
const updateAnnualYear=()=>renderAnnual(Number($("annualYear").value));
$("annualYear").addEventListener("change",updateAnnualYear);
$("annualYear").addEventListener("input",updateAnnualYear);
document.addEventListener("change",e=>{if(e.target && e.target.id==="annualYear") renderAnnual(Number(e.target.value));},true);
$("annualCategory").addEventListener("change",()=>renderAnnual());
$("movementCategory").addEventListener("change",()=>updateSubcategoryVisibility(true));
$("monthlyChartToggle").addEventListener("click",()=>{monthlyChartVisible=!monthlyChartVisible;renderMonthlyAnalysis();});
$("annualChartToggle").addEventListener("click",()=>{annualChartVisible=!annualChartVisible;renderAnnual();});
document.addEventListener("click",e=>{
 const edit=e.target.closest(".edit"), del=e.target.closest(".delete"), view=e.target.closest("[data-view-id]"), cat=e.target.closest("[data-category]");
 if(edit){e.preventDefault();e.stopPropagation();const r=rows.find(x=>String(x.id)===edit.dataset.id);if(r)openDialog(r.tipo,r);return;}
 if(del){e.preventDefault();e.stopPropagation();deleteMovement(del.dataset.id);return;}
 if(view){openMovementView(view.dataset.viewId);return;}
 if(cat){
  switchTab("movements");
  $("movementCategoryFilter").value=cat.dataset.category;
  if(cat.dataset.analysisMonthCategory==="true"){$("typeFilter").value="despesa";$("monthFilter").value=selectedMonth;}
  else{$("typeFilter").value="";$("monthFilter").value="";}
  renderMovements();
 }
});
document.addEventListener("keydown",e=>{
 if(e.key!=="Enter"&&e.key!==" ")return;
 const view=e.target.closest?.("[data-view-id]");
 if(!view||e.target.closest(".edit,.delete"))return;
 e.preventDefault();openMovementView(view.dataset.viewId);
});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
init();
})();
