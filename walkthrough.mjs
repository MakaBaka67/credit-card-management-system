export const GUIDE_KEY="cardatlas-guide-seen-v1";
export const STEPS=[
  {
    "title": "Welcome to CardAtlas",
    "body": "Explore the portfolio overview, statement period and reference date, plus ten workflow shortcuts. Only sample records are used. Do not enter actual card, banking or financial information.",
    "selector": "nav [data-view=\"dashboard\"]"
  },
  {
    "title": "Explore cards and limits",
    "body": "Open Card registry for the three sample aliases and masked endings. Limits & usage calculates sample outstanding balances and limit ratios across the example periods; not a credit score or credit advice.",
    "selector": "nav [data-view=\"cards\"]"
  },
  {
    "title": "Review statements and charges",
    "body": "Choose a statement period, open Statements to see charges, included fees and simulated entries, or Transaction register to search sample merchants and filter by card/category.",
    "selector": "nav [data-view=\"statements\"]"
  },
  {
    "title": "Inspect due reminders",
    "body": "In Due reminders, adjust the reference date to see cleared, upcoming, due and overdue examples. No messages, alarms or background reminders are sent.",
    "selector": "nav [data-view=\"reminders\"]"
  },
  {
    "title": "Record a simulated entry",
    "body": "Choose December 2026 and a reference date on or after the last sample charge, select an example card, then enter an amount within its sample outstanding balance. Only a local record changes; no actual money moves.",
    "selector": "nav [data-view=\"payments\"]"
  },
  {
    "title": "Explore recurring flags, fees and points",
    "body": "Open Recurring flags to toggle a sample charge marker. Fees & points summarizes arbitrary sample charges and illustrative points; no subscriptions, actual benefits or financial services are involved.",
    "selector": "nav [data-view=\"recurring\"]"
  },
  {
    "title": "Analyze reports and history",
    "body": "Open Reports & export to view category totals and download sample CSV with integer cents. Activity history filters local activity; Restore sample records restores the sample data.",
    "selector": "nav [data-view=\"reports\"]"
  }
];

/** Stores only whether this quick guide has been dismissed. No personal information. */
export function initWalkthrough(doc=document, store=globalThis.localStorage) {
  const byId=id=>doc.getElementById(id);
  const dialog=byId("walkthrough-dialog"), opener=byId("walkthrough-open");
  if(!dialog || !opener || typeof dialog.showModal!=="function") return null;
  let index=0,returnFocus=opener;
  const markSeen=()=>{try{store?.setItem(GUIDE_KEY,"seen");}catch{/* optional browser storage */}};
  const render=()=>{
    const step=STEPS[index];
    byId("walkthrough-step").textContent=`Quick guide · Step ${index+1} of ${STEPS.length}`;
    byId("walkthrough-title").textContent=step.title;
    byId("walkthrough-body").textContent=step.body;
    byId("walkthrough-progress").style.width=`${(index+1)/STEPS.length*100}%`;
    byId("walkthrough-back").disabled=index===0;
    byId("walkthrough-next").textContent=index===STEPS.length-1?"Finish":"Next";
  };
  const open=()=>{index=0;returnFocus=opener;render();if(!dialog.open)dialog.showModal();byId("walkthrough-next").focus();};
  const close=()=>{markSeen();if(dialog.open)dialog.close();};
  opener.addEventListener("click",open);
  byId("walkthrough-close").addEventListener("click",close);
  byId("walkthrough-skip").addEventListener("click",close);
  byId("walkthrough-back").addEventListener("click",()=>{if(index>0){index--;render();}});
  byId("walkthrough-next").addEventListener("click",()=>{if(index===STEPS.length-1){close();return;}index++;render();});
  byId("walkthrough-explore").addEventListener("click",()=>{
    const target=doc.querySelector(STEPS[index].selector);
    if(target)returnFocus=target;
    close();
    if(target){const menu=byId("workspace-menu");if(target.closest?.("#workspace-nav")&&menu?.getAttribute("aria-expanded")==="false")menu.click();target.click();target.focus();}
  });
  dialog.addEventListener("cancel",event=>{event.preventDefault();close();});
  dialog.addEventListener("close",()=>{markSeen();returnFocus.focus();});
  let seen=false;try{seen=store?.getItem(GUIDE_KEY)==="seen";}catch{/* still open for current visit */}
  if(!seen){if(doc.getElementById('workspace-shell')?.hidden&&typeof doc.addEventListener==='function')doc.addEventListener('workspace:enter',open,{once:true});else open();}
  return {open,close};
}
if(typeof document!=="undefined"){
  let storage;try{storage=globalThis.localStorage;}catch{/* optional */}
  initWalkthrough(document,storage??null);
}
