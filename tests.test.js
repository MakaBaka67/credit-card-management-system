import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {CARDS,PERIODS,initialState,loadState,transactions,statement,statementRows,utilization,dueStatus,setReference,selectPeriod,recordPayment,toggleRecurring,categoryTotals,exportTransactions,parseCents,validDate,periodForDate,dashboardCharts} from "./model.js";
test("calendar and period dates reject impossible values",()=>{
 for(const d of ["2026-02-29","2026-13-12","2026-12-32","2026-1-01","not a date"])assert.equal(validDate(d),false);
 assert.equal(validDate("2028-02-29"),true);
 assert.equal(periodForDate("2026-12-31").id,"2026-12");
 assert.throws(()=>periodForDate("2026-02-30"));
 assert.throws(()=>setReference(initialState(),"2027-04-01"));
});
test("exact amounts reject invalid cent precision and bounds",()=>{
 assert.equal(parseCents("12.01"),1201); assert.equal(parseCents("0.01"),1);
 for(const input of ["-1","0","1.234","1e2","abc","1000000.01",""])assert.throws(()=>parseCents(input));
});
test("all sample period statements reconcile exact cents, fees and points",()=>{
 const state=initialState();
 for(const p of PERIODS)for(const r of statementRows(state,p.id)){
  assert.equal(r.outstanding,r.charges-r.paid);
  assert.ok(r.fees<=r.charges);assert.ok(r.outstanding>=0);assert.ok(Number.isSafeInteger(r.outstanding));
 }
 const item=statement(state,"CARD-B","2026-12");
 assert.equal(item.charges,20599);
 assert.equal(item.fees,800);
 assert.equal(item.points,197);
});
test("utilization ratio and statements balance across all fixed periods",()=>{
 const state=initialState();
 for(const card of CARDS){
  const u=utilization(state,card.id);
  assert.equal(u.balance,PERIODS.reduce((s,p)=>s+statement(state,card.id,p.id).outstanding,0));
  assert.equal(u.available,u.limit-u.balance);
  assert.equal(u.percent,Math.round(u.balance*10000/u.limit)/100);
 }
 assert.throws(()=>utilization(state,"bad"));
});
test("due date statuses include cleared, overdue, due today, and due soon",()=>{
 const state=initialState();
 assert.equal(dueStatus(state,"CARD-A","2026-10").kind,"cleared");
 assert.equal(dueStatus(state,"CARD-A","2026-11").kind,"overdue");
 assert.equal(dueStatus(setReference(state,"2027-01-20"),"CARD-A","2026-12").label,"Due today");
 assert.equal(dueStatus(setReference(state,"2027-01-14"),"CARD-A","2026-12").kind,"soon");
});
test("simulated payment locks bounds and preserves other statements",()=>{
 const state=initialState(), after=recordPayment(state,"CARD-A","2026-12",1001);
 assert.equal(statement(after,"CARD-A","2026-12").outstanding,statement(state,"CARD-A","2026-12").outstanding-1001);
 assert.deepEqual(statement(after,"CARD-B","2026-12"),statement(state,"CARD-B","2026-12"));
 assert.throws(()=>recordPayment(state,"CARD-A","2026-12",0));
 assert.throws(()=>recordPayment(state,"CARD-A","2026-12",9999999));
 assert.throws(()=>recordPayment(state,"CARD-A","2026-12",2.5));
 assert.throws(()=>recordPayment(state,"CARD-A","2026-12",100,"2026-12-31"));
 assert.throws(()=>recordPayment(setReference(state,"2026-12-01"),"CARD-A","2026-12",100));
 assert.throws(()=>recordPayment(state,"bad","2026-12",100));
 assert.equal(state.payments.length,4);
});
test("recurring flags affect only local flags, category reporting and export remain exact",()=>{
 const state=initialState(),after=toggleRecurring(state,"TX-08");
 assert.equal(transactions(after).find(t=>t.id==="TX-08").recurring,true);
 assert.equal(transactions(state).find(t=>t.id==="TX-08").recurring,false);
 assert.deepEqual(statementRows(after),statementRows(state));
 assert.equal(categoryTotals(after).reduce((s,r)=>s+r.cents,0),statementRows(after).reduce((s,r)=>s+r.charges,0));
 const csv=exportTransactions(after);assert.match(csv,/amount_cents,recurring_flag/);assert.match(csv,/"12500","true"/);
 assert.throws(()=>toggleRecurring(state,"missing"));
});
test("storage validates records, preserves valid changes and resets tampering",()=>{
 let state=toggleRecurring(recordPayment(initialState(),"CARD-A","2026-12",1001),"TX-08");
 state=setReference(selectPeriod(state,"2026-11"),"2026-11-01");
 assert.deepEqual(loadState(JSON.stringify(state)),state);
 assert.deepEqual(loadState("invalid"),initialState());
 const forged=structuredClone(state);forged.payments.at(-1).cents=99999999;
 assert.deepEqual(loadState(JSON.stringify(forged)),initialState());
});
test("static assets and app controls exist; no full-number or bank credential fields",()=>{
 const html=readFileSync(new URL("./index.html",import.meta.url),"utf8"), js=readFileSync(new URL("./app.js",import.meta.url),"utf8");
 for(const match of js.matchAll(/\$\("([\w-]+)"\)/g))assert.ok(html.includes(`id="${match[1]}"`),match[1]);
 assert.match(html,/href="mark.svg"/);assert.match(html,/type="module" src="app.js"/);
 assert.doesNotMatch(html,/<input[^>]+(?:card-number|cvv|password|bank-account)/i);
});
test("entry module wires ten workflows, filters, demo payment, flag, history and reset via simulated DOM",async()=>{
 class E{constructor(id){this.id=id;this.value="";this.innerHTML="";this.textContent="";this.hidden=false;this.dataset={};this.events={};}addEventListener(n,f){this.events[n]=f;}setAttribute(){}removeAttribute(){}emit(event,target=this){this.events[event]?.({target,preventDefault(){}});}}
 const html=readFileSync(new URL("./index.html",import.meta.url),"utf8");
 const elements=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E(m[1])]));
 const views=["dashboard","cards","usage","statements","transactions","reminders","payments","recurring","rewards","reports","history"].map(id=>elements.get(id));
 const nav=views.map(v=>Object.assign(new E(v.id),{dataset:{view:v.id}})),brand=new E("brand");
 let persisted,downloaded;
 const old=Object.fromEntries(["document","localStorage","window"].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const put=(key,value)=>Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 put("document",{getElementById:id=>elements.get(id),querySelector:()=>brand,querySelectorAll:s=>s===".view"?views:nav,body:{appendChild(){}},createElement:()=>({click(){downloaded=this;},remove(){}})});
 put("localStorage",{getItem:()=>null,setItem:(_,v)=>persisted=v});put("window",{confirm:()=>true});
 const oldTimeout=globalThis.setTimeout,oldClear=globalThis.clearTimeout;globalThis.setTimeout=()=>0;globalThis.clearTimeout=()=>{};
 const $=id=>elements.get(id),go=id=>$("dashboard").emit("click",{closest:()=>({dataset:{jump:id}})});
 try{
  await import("./app.js?smoke");
  assert.equal(($("quick").innerHTML.match(/data-jump=/g)||[]).length,10);assert.equal(($("card-insights").innerHTML.match(/insight-card/g)||[]).length,3);assert.match($("card-insights").innerHTML,/Statement reconciliation/);
  go("cards");assert.match($("card-list").innerHTML,/Aurora Demo/);
  go("usage");assert.match($("usage-output").innerHTML,/Illustrative difference/);
  go("statements");assert.match($("statement-output").innerHTML,/Sample fee included/);
  go("transactions");$("tx-category").value="Groceries";$("tx-category").emit("change");
  assert.match($("tx-output").innerHTML,/Example Market/);assert.doesNotMatch($("tx-output").innerHTML,/Orbit Stream Demo/);
  go("reminders");assert.match($("reminder-output").innerHTML,/overdue/);
  go("payments");$("payment-amount").value="-1";$("payment-form").emit("submit");assert.match($("payment-error").textContent,/positive/);
  $("payment-amount").value="10.01";$("payment-form").emit("submit");assert.match($("payment-list").innerHTML,/\$10.01/);
  assert.equal(statement(loadState(persisted),"CARD-A","2026-12").paid,1001);go("dashboard");assert.match($("card-insights").innerHTML,/\$10.01/);
  go("recurring");$("recurring-output").emit("click",{closest:()=>({dataset:{flag:"TX-08"}})});assert.equal(loadState(persisted).flags["TX-08"],true);
  go("rewards");assert.match($("reward-output").innerHTML,/Illustrative points/);
  go("reports");assert.match($("report-output").innerHTML,/Groceries/);$("export").emit("click");
  assert.equal(downloaded.download,"cardatlas-sample-2026-12.csv");assert.match(await (await fetch(downloaded.href)).text(),/amount_cents/);URL.revokeObjectURL(downloaded.href);
  go("history");$("history-filter").value="flag";$("history-filter").emit("change");assert.match($("history-output").innerHTML,/TX-08/);assert.doesNotMatch($("history-output").innerHTML,/PAY-05/);
  $("reset").emit("click");assert.deepEqual(loadState(persisted),initialState());
 }finally{for(const [key,d] of Object.entries(old)){if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key];}globalThis.setTimeout=oldTimeout;globalThis.clearTimeout=oldClear;}
});

test("dashboard charts reconcile sample charges and due counts, update after a simulated entry",()=>{
 const state=initialState(),chart=dashboardCharts(state);
 assert.equal(chart.selected.paid+chart.selected.outstanding,chart.selected.charges);
 assert.equal(chart.due.reduce((sum,row)=>sum+row.value,0),CARDS.length*PERIODS.length);
 const next=dashboardCharts(recordPayment(state,"CARD-A","2026-12",1001));
 assert.equal(next.selected.paid,chart.selected.paid+1001);
 assert.equal(next.selected.outstanding,chart.selected.outstanding-1001);
 assert.equal(next.usage[0].balance,chart.usage[0].balance-1001);
});
