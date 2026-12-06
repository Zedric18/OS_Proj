const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fs=p=>p.length<=2?"":p.length<=4?"l2":p.length<=7?"l3":"l4";
const WORD={hit:"HIT",load:"FAULT",replace:"FAULT, REPLACE"};
function pref(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null}

/* ---------- light / dark ---------- */
let tp=pref("lru-theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
function theme(){const r=document.documentElement;r.dataset.theme=tp;r.style.colorScheme=tp;$("#mode").dataset.on=tp;$("#mode").setAttribute("aria-checked",tp==="dark")}
$("#mode").onclick=()=>{tp=tp==="dark"?"light":"dark";pref("lru-theme",tp);theme()};
$("#sz").oninput=()=>document.documentElement.style.setProperty("--sz",$("#sz").value/100);
const speedNames={1:"1× Slow",2:"2× Steady",3:"3× Normal",4:"4× Fast",5:"5× Very fast"};
function updateSpeedLabel(){$("#speedValue").textContent=speedNames[$("#spd").value]||"3× Normal"}
$("#spd").oninput=updateSpeedLabel;
let tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),1800)}

/* ---------- LRU simulation ---------- */
let ref=[],N=0,steps=[],pos=0,busy=false,playing=false,gen=0;
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const dur=()=>[0,2000,1400,900,550,300][$("#spd").value]*(reduce?.3:1);
function simulate(){steps=[];let fr=Array(N).fill(null),f=0,h=0;
  ref.forEach((p,t)=>{const idx=fr.findIndex(x=>x&&x.page===p);let type,victim=null,slot;
    if(idx>=0){type="hit";slot=idx;h++}
    else{f++;const e=fr.findIndex(x=>!x);
      if(e>=0){type="load";slot=e}else{let m=0;fr.forEach((x,i)=>{if(x.last<fr[m].last)m=i});slot=m;victim={...fr[m]};type="replace"}}
    const prev=fr.map(x=>x&&{...x});fr[slot]={page:p,last:t+1};
    steps.push({t:t+1,p,type,slot,victim,prev,fr:fr.map(x=>x&&{...x}),f,h})})}

function exp(s){const P=`“${esc(s.p)}”`,now=s.fr.map(x=>x?esc(x.page):"empty").join(", ");let m;
  if(s.type==="hit")m=`Page ${P} is requested. The system checks every frame and finds it in Frame ${s.slot+1}, so this is a page hit. Nothing is loaded or removed. Its last-used time is updated to ${s.t}, which makes it the most recently used page.`;
  else if(s.type==="load")m=`Page ${P} is requested but it is not in any frame, so a page fault occurs. Frame ${s.slot+1} is still empty, so the page is simply loaded there and no page needs to be removed. Its last-used time is ${s.t}.`;
  else m=`Page ${P} is requested but it is not in any frame, so a page fault occurs. All frames are full, so one page must be removed. LRU compares the last-used times: ${s.prev.map(x=>`“${esc(x.page)}” at ${x.last}`).join(", ")}. The smallest time is page “${esc(s.victim.page)}” at ${s.victim.last}, meaning it has gone unused the longest. It is removed from Frame ${s.slot+1} and ${P} is loaded in its place with last-used time ${s.t}.`;
  return m+` Frames now: ${now}.`}
function cap(s){if(!s)return steps.length?"Press Next step or Play.":"Ready. Choose an example or enter pages and press Enter.";const P=`“${esc(s.p)}”`;
  return s.type==="hit"?`${P} found in Frame ${s.slot+1}.`:s.type==="load"?`${P} loaded into empty Frame ${s.slot+1}.`:`${P} replaces “${esc(s.victim.page)}” in Frame ${s.slot+1}.`}

function log(n){const L=$("#log");
  if(!n){L.innerHTML=`<li class="ph">${steps.length?"Press Next step or Play. Every step will be explained here.":"Enter your pages and number of frames, then press Enter. Every step will be explained here."}</li>`;return}
  let h=steps.slice(0,n).map(s=>`<li class="${s.t===n?"cur":""}" data-j="${s.t}"><span class="b ${s.type}">${WORD[s.type]}</span><div><b>Step ${s.t}</b><p>${exp(s)}</p></div></li>`).join("");
  if(n===steps.length){const l=steps[n-1];h+=`<li class="sum"><span class="b" style="background:var(--accent);color:var(--on-accent)">SUMMARY</span><div><b>Finished</b><p>${n} requests: <b>${l.f} page faults</b> and ${l.h} hits. Hit ratio ${(l.h/n*100).toFixed(1)}%, fault rate ${(l.f/n*100).toFixed(1)}%.</p></div></li>`}
  L.innerHTML=h;L.scrollTop=L.scrollHeight}

/* recency lane: items stay in the DOM and glide to their new place */
const LW=62,LG=8,laneEls=new Map();
function lane(order){const L=$("#lane");
  for(const [p,el] of laneEls){if(!order.includes(p)){el.style.opacity=0;el.style.transform="scale(.3)";setTimeout(()=>el.remove(),450);laneEls.delete(p)}}
  order.forEach((p,i)=>{let el=laneEls.get(p);
    if(!el){el=document.createElement("div");el.className="li";el.textContent=p;el.title=p;el.style.left=i*(LW+LG)+8+"px";el.style.opacity=0;L.appendChild(el);laneEls.set(p,el);requestAnimationFrame(()=>requestAnimationFrame(()=>el.style.opacity=1))}
    el.style.left=i*(LW+LG)+8+"px";el.classList.toggle("next",i===0&&order.length===N)})}
function clearLane(){laneEls.forEach(e=>e.remove());laneEls.clear()}

function flash(s){const l=$("#lamps").children;[...l].forEach(e=>e.classList.remove("on"));void $("#lamps").offsetWidth;
  l[s.type==="hit"?0:1].classList.add("on");if(s.type==="replace")l[2].classList.add("on")}

function updateRunStatus(){
  const el=$("#runStatus");if(!el)return;
  el.classList.remove("running","done");
  if(playing){el.classList.add("running");el.innerHTML="<i></i> Running"}
  else if(steps.length&&pos>=steps.length){el.classList.add("done");el.innerHTML="<i></i> Completed"}
  else if(pos>0){el.innerHTML="<i></i> Paused"}
  else{el.innerHTML="<i></i> Ready"}
}

function render(){
  const cur=pos?steps[pos-1].fr:Array(N).fill(null),last=pos?steps[pos-1]:null,sh=steps.slice(0,pos);
  let lru=-1;if(N&&cur.every(Boolean)){lru=0;cur.forEach((x,i)=>{if(x.last<cur[lru].last)lru=i})}
  $("#refs").innerHTML=ref.length?ref.map((p,i)=>`<button class="tok ${i<pos?"t-"+steps[i].type:""} ${i===pos?"cur":""}" data-i="${i}">${esc(p)}</button>`).join(""):`<span class="empty">Your page requests will appear here.</span>`;
  $("#prog").style.width=(ref.length?pos/ref.length*100:0)+"%";
  $("#frames").innerHTML=N?cur.map((x,i)=>{const ch=last&&last.slot===i;
    return `<div class="slot ${ch?"s-"+last.type+" pulse":""}"><span class="fl">Frame ${i+1}</span>${x?`<div class="card"><b class="${fs(x.page)}">${esc(x.page)}</b><small>time ${x.last}</small></div>`:`<span class="empty">empty</span>`}${i===lru?`<span class="badge">LRU</span>`:""}</div>`}).join(""):`<span class="empty">Your frames will appear here after you enter your pages and press Enter.</span>`;
  lane(cur.filter(Boolean).sort((a,b)=>a.last-b.last).map(x=>x.page));
  $("#tray").innerHTML=sh.filter(s=>s.victim).slice(-14).map(s=>`<div class="chip" title="Removed at step ${s.t}">${esc(s.victim.page)}</div>`).join("")||`<span class="empty">nothing removed yet</span>`;
  const f=last?last.f:0,h=last?last.h:0,rc=sh.filter(s=>s.type==="replace").length;
  $("#lamps").innerHTML=[["hit","HIT",h,last&&last.type==="hit"],["load","FAULT",f,last&&last.type!=="hit"],["replace","REPLACE",rc,last&&last.type==="replace"]].map(([c,w,n,a])=>`<div class="lamp ${c} ${a?"on":""}"><b>${n}</b><span>${w}</span></div>`).join("");
  $("#cap").innerHTML=cap(last);owlSay(last);
  $("#stats").innerHTML=[["Hit ratio",pos?(h/pos*100).toFixed(1)+"%":"-"],["Fault rate",pos?(f/pos*100).toFixed(1)+"%":"-"],["Progress",`${pos} of ${ref.length}`]].map(([a,b])=>`<div class="stat"><b>${b}</b><span>${a}</span></div>`).join("");
  let t=`<tr><th class="l">Step</th>${sh.map((s,i)=>`<th data-j="${s.t}" class="${i===pos-1?"cur":""}">${s.t}</th>`).join("")}</tr><tr><th class="l">Page</th>${sh.map((s,i)=>`<td class="${i===pos-1?"cur":""}">${esc(s.p)}</td>`).join("")}</tr>`;
  for(let r=0;r<N;r++)t+=`<tr><th class="l">Frame ${r+1}</th>${sh.map((s,i)=>`<td class="${s.slot===r?s.type:""} ${i===pos-1?"cur":""}">${s.fr[r]?esc(s.fr[r].page):"-"}</td>`).join("")}</tr>`;
  t+=`<tr><th class="l">Result</th>${sh.map(s=>`<td class="res ${s.type}">${s.type==="hit"?"HIT":s.type==="load"?"FAULT":"REPLACE"}</td>`).join("")}</tr>`;
  $("#tl").innerHTML=t;const w=$(".tw");w.scrollLeft=w.scrollWidth;
  $("#play").textContent=playing?"Pause":"Play";
  $("#next").disabled=$("#end").disabled=pos>=steps.length;$("#back").disabled=$("#reset").disabled=pos===0;
  log(pos);updateRunStatus()}

async function go(){
  if(busy||pos>=steps.length)return;busy=true;const g=gen,s=steps[pos],d=dur();
  const tok=$("#refs").children[pos];tok.classList.add("cur");tok.scrollIntoView({inline:"center",block:"nearest",behavior:"smooth"});
  const F=$("#frames"),sl=F.children[s.slot];
  for(const k of [...F.children]){k.classList.add("scan");await wait(Math.min(d*.12,200));k.classList.remove("scan");if(g!==gen)return}
  log(pos+1);flash(s);$("#cap").innerHTML=cap(s);owlSay(s);$("#info").textContent="";
  if(s.type==="hit"){sl.classList.add("s-hit","pulse");await wait(d)}
  else{
    if(s.type==="replace"){sl.classList.add("victim");await wait(d*.7);if(g!==gen)return;
      const c=sl.querySelector(".card"),a=c.getBoundingClientRect(),b=$("#tray").getBoundingClientRect();
      await c.animate([{transform:"none",opacity:1},{transform:`translate(${b.left+b.width/2-a.left-a.width/2}px,${b.top+b.height/2-a.top-a.height/2}px) scale(.35) rotate(25deg)`,opacity:.2}],{duration:d,easing:"ease-in",fill:"forwards"}).finished;
      if(g!==gen)return;c.remove()}
    const a=tok.getBoundingClientRect(),b=sl.getBoundingClientRect(),fl=document.createElement("div");
    const cw=Math.min(b.width-10,parseFloat(getComputedStyle(F).getPropertyValue("--cw"))||72)||72;
    const col=s.type==="load"?"fault":"rep";
    fl.className="card fly";fl.style.cssText=`width:${cw}px;height:${cw}px;left:${b.left+b.width/2-cw/2}px;top:${b.top+b.height/2-cw/2+3}px;background:var(--${col});color:var(--on-${col});border-color:var(--ink)`;
    fl.innerHTML=`<b class="${fs(s.p)}">${esc(s.p)}</b><small style="color:inherit">time ${s.t}</small>`;document.body.appendChild(fl);
    await fl.animate([{transform:`translate(${a.left+a.width/2-b.left-b.width/2}px,${a.top+a.height/2-b.top-b.height/2}px) scale(.4) rotate(-20deg)`,opacity:.6},{transform:"none",opacity:1}],{duration:d,easing:"cubic-bezier(.3,.9,.3,1.2)"}).finished;
    fl.remove();if(g!==gen)return}
  pos++;busy=false;render();if(pos===steps.length)toast("Finished. See the summary at the bottom.")}
async function play(){playing=true;render();
  if(pos>=steps.length){pos=0;gen++;busy=false;render()}
  while(playing&&pos<steps.length){await go();await wait(dur()*.35)}
  playing=false;render()}
function halt(){playing=false;gen++;busy=false;document.querySelectorAll(".fly").forEach(e=>e.remove())}
function jump(k){halt();pos=Math.max(0,Math.min(steps.length,k));render()}

function load(){
  const w=$("#seq").value.split(/[\s,;]+/).filter(Boolean);
  if(!w.length){toast("Type at least one page first");$("#seq").focus();return false}
  if(w.length>40||w.some(x=>x.length>20)){toast("Use up to 40 pages, 20 characters each");return false}
  const fn=parseInt($("#nf").value);if(!fn||fn<1){toast("Enter how many frames (1 to 20)");$("#nf").focus();return false}
  halt();clearLane();ref=w;N=Math.min(20,fn);$("#nf").value=N;simulate();pos=0;render();return true}
$("#rnd").onclick=()=>{if(!$("#nf").value)$("#nf").value=3;const pool=Math.random()<.5?"0123456789".split(""):["cat","dog","bird","fish","owl","bee","ant"];$("#seq").value=Array.from({length:16},()=>pool[Math.floor(Math.random()*7)]).join(" ");load()};
$("#pre").onchange=e=>{if(!e.target.value)return;const[s,n]=e.target.value.split("|");$("#seq").value=s;$("#nf").value=n;load()};
$("#fm").onclick=()=>{$("#nf").value=Math.max(1,(+$("#nf").value||3)-1);load()};
$("#fp").onclick=()=>{$("#nf").value=Math.min(20,(+$("#nf").value||2)+1);load()};
$("#add").onkeydown=e=>{if(e.key!=="Enter")return;const v=e.target.value.trim().split(/\s+/)[0];if(!v)return;if(!N){toast("Enter pages and press Enter first");return}
  ref.push(v);$("#seq").value=ref.join(" ");e.target.value="";simulate();render();toast(`Added “${v}”`)};
$("#refs").onclick=e=>{const b=e.target.closest(".tok");if(b)jump(+b.dataset.i)};
$("#tl").onclick=e=>{const h=e.target.closest("[data-j]");if(h)jump(+h.dataset.j)};
$("#log").onclick=e=>{const h=e.target.closest("li[data-j]");if(h)jump(+h.dataset.j)};
$("#frames").addEventListener("click",e=>{const sl=e.target.closest(".slot");if(!sl||busy)return;
  const i=[...$("#frames").children].indexOf(sl),cur=pos?steps[pos-1].fr:[],x=cur[i];
  if(!x){$("#info").textContent=`Frame ${i+1} is empty. It is used first when a page fault happens.`;return}
  const L=cur.filter(Boolean).sort((a,b)=>b.last-a.last),r=L.indexOf(x);
  $("#info").innerHTML=`Frame ${i+1} holds “${esc(x.page)}”, last used at time ${x.last}. Recency rank ${r+1} of ${L.length}${r===0?" (most recently used)":""}${cur.every(Boolean)&&r===L.length-1?". It is the LRU page, so it will be removed next.":"."}`});
$("#play").onclick=()=>playing?(playing=false,render()):play();
$("#next").onclick=()=>{playing=false;go()};
$("#back").onclick=()=>jump(pos-1);
$("#reset").onclick=()=>jump(0);
$("#end").onclick=()=>jump(steps.length);
["#seq","#nf"].forEach(s=>$(s).addEventListener("keydown",e=>{if(e.key==="Enter")load()}));
document.addEventListener("keydown",e=>{const t=e.target.tagName;if(t==="INPUT"||t==="SELECT"||t==="BUTTON")return;
  if(e.key===" "){e.preventDefault();$("#play").click()}else if(e.key==="ArrowRight")$("#next").click();else if(e.key==="ArrowLeft")$("#back").click()});
/* ---------- night owl: eyes follow the cursor ---------- */
const owl=$("#owl"),ow=$("#owlwrap"),say=$("#owlsay"),eyes=[...owl.querySelectorAll(".eye")];
let px=innerWidth/2,py=innerHeight/2,raf=0,owlKey="",owlT;
function look(){raf=0;const r=ow.getBoundingClientRect(),sc=owl.getBoundingClientRect().width/120;
  const tilt=Math.max(-7,Math.min(7,(px-(r.left+r.width/2))/innerWidth*14));ow.style.transform=`rotate(${tilt}deg)`;
  const a=tilt*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
  eyes.forEach(g=>{const c=g.querySelector(".o-eye").getBoundingClientRect(),dx=px-(c.left+c.width/2),dy=py-(c.top+c.height/2),
    lx=dx*co+dy*si,ly=-dx*si+dy*co,d=Math.hypot(lx,ly)||1,m=Math.min(6.6,d/sc/6);
    g.querySelector(".pupil").style.transform=`translate(${lx/d*m}px,${ly/d*m}px)`})}
const aim=e=>{px=e.clientX;py=e.clientY;if(!raf)raf=requestAnimationFrame(look)};
addEventListener("pointermove",aim,{passive:true});addEventListener("pointerdown",aim,{passive:true});
document.documentElement.addEventListener("mouseleave",()=>{px=innerWidth/2;py=innerHeight/2;look()});
addEventListener("resize",look);
function owlSay(s){const k=s?s.t+s.type+s.p:"";if(k===owlKey)return;owlKey=k;
  say.textContent=s?(s.type==="hit"?`Hoo-hoo! “${s.p}” is already in memory. HIT!`:s.type==="load"?`Hoot! “${s.p}” takes an empty frame. FAULT.`:`Hoo! Out goes “${s.victim.page}”, unused the longest. FAULT.`):"Hoo! Move your cursor. I am watching it.";
  owl.classList.remove("hit","load","replace");void owl.offsetWidth;if(s)owl.classList.add(s.type);
  clearTimeout(owlT);owlT=setTimeout(()=>owl.classList.remove("hit","load","replace"),1800)}
document.querySelectorAll(".side-link").forEach(a=>a.addEventListener("click",()=>{document.querySelectorAll(".side-link").forEach(x=>x.classList.remove("active"));a.classList.add("active")}));
if("IntersectionObserver" in window){
  const navLinks=[...document.querySelectorAll(".side-link")];
  const sectionObserver=new IntersectionObserver(entries=>{
    const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
    if(!visible)return;
    navLinks.forEach(a=>a.classList.toggle("active",a.getAttribute("href")==="#"+visible.target.id));
  },{rootMargin:"-18% 0px -62% 0px",threshold:[0,.15,.35]});
  ["simulator","requests","results","timeline","about"].forEach(id=>{const el=document.getElementById(id);if(el)sectionObserver.observe(el)});
}
theme();updateSpeedLabel();render();look();
