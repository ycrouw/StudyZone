// ============================================================
//  STUDYZONE PRO — app.js
// ============================================================

// ── UTILS ─────────────────────────────────────────────────────
const $ = (s,ctx=document) => ctx.querySelector(s);
const $$ = (s,ctx=document) => [...ctx.querySelectorAll(s)];
const pad = n => String(n).padStart(2,'0');
const now = () => new Date();

const store = {
  get:(k,def=null)=>{ try{const v=localStorage.getItem(k);return v!=null?JSON.parse(v):def}catch{return def}},
  set:(k,v)=>{ try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
};

function showToast(msg,dur=3000){
  const t=$('#toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),dur);
}

// ── SIDEBAR / NAVIGATION ───────────────────────────────────────
let sidebarOpen = true;

function setupNav(){
  const toggle = $('#sidebarToggle');
  const sidebar = $('#sidebar');
  const main = $('.main-content');
  const topbar = $('.topbar');

  toggle.addEventListener('click',()=>{
    sidebarOpen = !sidebarOpen;
    sidebar.classList.toggle('collapsed',!sidebarOpen);
    main.classList.toggle('expanded',!sidebarOpen);
    topbar.classList.toggle('expanded',!sidebarOpen);
    // mobile
    if(window.innerWidth<=640) sidebar.classList.toggle('mobile-open',sidebarOpen);
  });

  $$('.nav-item').forEach(btn => {
    btn.addEventListener('click',()=>{
      const page = btn.dataset.page;
      navigateTo(page);
      $$('.nav-item').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      if(window.innerWidth<=640){ sidebarOpen=false; sidebar.classList.remove('mobile-open'); }
    });
  });

  // dcard goto links
  $$('.dcard-link[data-goto]').forEach(a=>{
    a.addEventListener('click',()=>navigateTo(a.dataset.goto));
  });
}

const PAGE_TITLES = {
  dashboard:'Dashboard', timer:'Cronômetro de Estudo', notes:'Bloco de Notas',
  tasks:'Gerenciador de Tarefas', schedule:'Cronograma Semanal', goals:'Metas de Estudo',
  subjects:'Minhas Matérias', flashcards:'Flashcards', calculator:'Calculadora Científica',
  mindmap:'Mapa Mental', music:'Sons de Foco', history:'Histórico', stats:'Estatísticas'
};

function navigateTo(page){
  $$('.page').forEach(p=>p.classList.remove('active'));
  const el = $(`#page-${page}`);
  if(el) el.classList.add('active');
  $('#topbarTitle').textContent = PAGE_TITLES[page]||page;
  if(page==='stats') renderStatsPage();
  if(page==='dashboard') renderDashboard();
}

// ── CLOCK / DATE ───────────────────────────────────────────────
function updateClock(){
  const t = now();
  const timeStr = t.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const dateStr = t.toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'}).toUpperCase();
  const el = $('#sidebarClock'); if(el) el.textContent = timeStr;
  const dt = $('#topbarDate'); if(dt) dt.textContent = dateStr;
}
setInterval(updateClock,1000); updateClock();

// ── XP / STREAK ────────────────────────────────────────────────
let appStats = store.get('sz2_stats',{date:'',mins:0,tasks:0,sessions:0,pomodoros:0,cards:0,xp:0,streak:0,lastDate:''});

function checkDay(){
  const today = now().toDateString();
  if(appStats.date !== today){
    const yesterday = new Date(Date.now()-86400000).toDateString();
    if(appStats.lastDate===yesterday) appStats.streak=(appStats.streak||0)+1;
    else if(appStats.lastDate!==today) appStats.streak=1;
    appStats.lastDate=today; appStats.date=today;
    appStats.mins=0; appStats.tasks=0; appStats.sessions=0; appStats.pomodoros=0; appStats.cards=0; appStats.xp=0;
    store.set('sz2_stats',appStats);
  }
}
checkDay();

function addXP(n){
  appStats.xp=(appStats.xp||0)+n;
  const pct=Math.min(100,((appStats.xp||0)/200)*100);
  $('#xpFill').style.width=pct+'%';
  $('#xpVal').textContent=appStats.xp;
  store.set('sz2_stats',appStats);
}
function updateStatsUI(){
  $('#xpFill').style.width=Math.min(100,((appStats.xp||0)/200)*100)+'%';
  $('#xpVal').textContent=appStats.xp||0;
  $('#streakDays').textContent=appStats.streak||0;
}
updateStatsUI();

// ── QUICK TIMER (dashboard) ────────────────────────────────────
let qtRunning=false,qtElapsed=0,qtInterval=null,qtStartTs=0,qtLimit=0;

function qtRender(){
  const h=Math.floor(qtElapsed/3600),m=Math.floor((qtElapsed%3600)/60),s=qtElapsed%60;
  $('#qtDisplay').textContent=`${pad(h)}:${pad(m)}:${pad(s)}`;
  if(qtLimit>0){
    const pct=(qtElapsed/qtLimit)*100;
    if(pct>=100){ qtStop(); showToast('⏰ Tempo do preset finalizado!'); }
  }
}

function qtStop(){
  if(!qtRunning) return;
  clearInterval(qtInterval); qtRunning=false;
  $('#qtStart').disabled=false; $('#qtPause').disabled=true;
  const mins=Math.floor(qtElapsed/60);
  if(qtElapsed>=10){
    if(mins>0){ appStats.mins+=mins; appStats.sessions++; appStats.xp=(appStats.xp||0)+mins; store.set('sz2_stats',appStats); updateStatsUI(); }
    addHistEntry($('#qtSubject').value||'Sessão de estudo',qtElapsed);
    addXP(5);
  }
  qtElapsed=0; qtLimit=0; qtRender();
}

$('#qtStart').addEventListener('click',()=>{
  if(qtRunning) return;
  qtRunning=true; qtStartTs=Date.now()-qtElapsed*1000;
  qtInterval=setInterval(()=>{ qtElapsed=Math.floor((Date.now()-qtStartTs)/1000); qtRender(); },500);
  $('#qtStart').disabled=true; $('#qtPause').disabled=false;
});
$('#qtPause').addEventListener('click',()=>{
  clearInterval(qtInterval); qtRunning=false;
  $('#qtStart').disabled=false; $('#qtPause').disabled=true;
  const mins=Math.floor(qtElapsed/60);
  if(mins>0){ appStats.mins+=mins; appStats.sessions++; store.set('sz2_stats',appStats); updateStatsUI(); }
  addHistEntry($('#qtSubject').value||'Sessão de estudo',qtElapsed);
  qtElapsed=0; qtRender();
});
$('#qtStop').addEventListener('click',qtStop);

$$('.preset-btn[data-min]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const min=parseInt(btn.dataset.min);
    qtLimit=min*60; qtElapsed=0; qtRender();
    if(!qtRunning){
      qtRunning=true; qtStartTs=Date.now();
      qtInterval=setInterval(()=>{ qtElapsed=Math.floor((Date.now()-qtStartTs)/1000); qtRender(); },500);
      $('#qtStart').disabled=true; $('#qtPause').disabled=false;
    }
    showToast(`⏱ Timer de ${min} minutos iniciado!`);
  });
});

// ── STOPWATCH (timer page) ────────────────────────────────────
let swR=false,swE=0,swI=null,swTs=0,laps=[];

function swRender(){ 
  const h=Math.floor(swE/3600),m=Math.floor((swE%3600)/60),s=swE%60;
  $('#swDisplay').textContent=`${pad(h)}:${pad(m)}:${pad(s)}`;
}

$('#swStart').addEventListener('click',()=>{
  if(swR) return; swR=true; swTs=Date.now()-swE*1000;
  swI=setInterval(()=>{ swE=Math.floor((Date.now()-swTs)/1000); swRender(); },500);
  $('#swStart').disabled=true; $('#swPause').disabled=false; $('#swLap').disabled=false;
});
$('#swPause').addEventListener('click',()=>{
  clearInterval(swI); swR=false;
  $('#swStart').disabled=false; $('#swPause').disabled=true;
  const mins=Math.floor(swE/60);
  if(mins>0){ appStats.mins+=mins; appStats.sessions++; store.set('sz2_stats',appStats); updateStatsUI(); addXP(mins); }
  addHistEntry($('#swSubject').value||'Estudo livre',swE);
  refreshTimerSide();
});
$('#swReset').addEventListener('click',()=>{
  clearInterval(swI); swR=false; swE=0; laps=[];
  $('#swStart').disabled=false; $('#swPause').disabled=true; $('#swLap').disabled=true;
  swRender(); renderLaps();
});
$('#swLap').addEventListener('click',()=>{
  laps.push(swE);
  renderLaps();
});

function renderLaps(){
  const list=$('#lapList');
  list.innerHTML=laps.map((l,i)=>{
    const h=Math.floor(l/3600),m=Math.floor((l%3600)/60),s=l%60;
    return `<div class="lap-item"><span>Lap ${i+1}</span><span class="lap-time">${pad(h)}:${pad(m)}:${pad(s)}</span></div>`;
  }).reverse().join('');
}

// ── POMODORO ──────────────────────────────────────────────────
let pomR=false,pomFocusing=true,pomCycle=1,pomE=0,pomI=null,pomSessions=0;

function getPomFocus(){ return (parseInt($('#pomFocus').value)||25)*60; }
function getPomShort(){ return (parseInt($('#pomShort').value)||5)*60; }
function getPomLong(){  return (parseInt($('#pomLong').value)||15)*60; }
function getPomLongEvery(){ return parseInt($('#pomLongEvery').value)||4; }

function pomTotal(){ return pomFocusing ? getPomFocus() : (pomCycle%getPomLongEvery()===0?getPomLong():getPomShort()); }

function pomRender(){
  const left=pomTotal()-pomE;
  const m=Math.floor(left/60),s=left%60;
  $('#pomDisplay').textContent=`${pad(m)}:${pad(s)}`;
  $('#pomPhaseBadge').textContent=pomFocusing?'🍅 FOCO':(pomCycle%getPomLongEvery()===0?'😴 PAUSA LONGA':'☕ PAUSA');
  $('#pomCycleNum').textContent=pomCycle; $('#pomSessionCount').textContent=pomSessions;
  const circ=565.5, offset=circ-(circ*(pomE/pomTotal()));
  $('#pomSvgRing').style.strokeDashoffset=Math.max(0,offset);
}

function pomTick(){
  pomE++;
  pomRender();
  if(pomE>=pomTotal()){
    if(pomFocusing){
      pomSessions++; appStats.pomodoros++; appStats.mins+=getPomFocus()/60; store.set('sz2_stats',appStats); updateStatsUI();
      addHistEntry('🍅 Pomodoro',getPomFocus()); addXP(15);
      showToast('🍅 Foco concluído! Hora de pausar.');
      pomFocusing=false;
    } else {
      showToast('☕ Pausa encerrada! Novo ciclo.');
      pomCycle++; pomFocusing=true;
    }
    pomE=0; pomRender();
  }
}

$('#pomStart').addEventListener('click',()=>{
  if(pomR) return; pomR=true;
  pomI=setInterval(pomTick,1000);
  $('#pomStart').disabled=true; $('#pomPause').disabled=false;
});
$('#pomPause').addEventListener('click',()=>{
  clearInterval(pomI); pomR=false;
  $('#pomStart').disabled=false; $('#pomPause').disabled=true;
});
$('#pomReset').addEventListener('click',()=>{
  clearInterval(pomI); pomR=false; pomE=0; pomFocusing=true; pomCycle=1;
  $('#pomStart').disabled=false; $('#pomPause').disabled=true; pomRender();
});
pomRender();

// ── COUNTDOWN ─────────────────────────────────────────────────
let cdR=false,cdLeft=0,cdI=null;

function cdRender(){
  const h=Math.floor(cdLeft/3600),m=Math.floor((cdLeft%3600)/60),s=cdLeft%60;
  $('#cdDisplay').textContent=`${pad(h)}:${pad(m)}:${pad(s)}`;
  $('#cdDisplay').style.color=cdLeft<=10&&cdLeft>0?'var(--red)':'var(--tx1)';
}

$$('.preset-btn[data-cd]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const min=parseInt(btn.dataset.cd);
    cdLeft=min*60; cdRender();
    $('#cdM').value=min; $('#cdH').value=0; $('#cdS').value=0;
  });
});

$('#cdStart').addEventListener('click',()=>{
  if(cdR) return;
  if(!cdLeft){
    const h=parseInt($('#cdH').value)||0,m=parseInt($('#cdM').value)||0,s=parseInt($('#cdS').value)||0;
    cdLeft=h*3600+m*60+s; if(!cdLeft) return;
  }
  cdR=true;
  cdI=setInterval(()=>{
    cdLeft--; cdRender();
    if(cdLeft<=0){ clearInterval(cdI); cdR=false; cdLeft=0; cdRender(); $('#cdStart').disabled=false; $('#cdPause').disabled=true; showToast('⏰ Tempo esgotado!'); }
  },1000);
  $('#cdStart').disabled=true; $('#cdPause').disabled=false; cdRender();
});
$('#cdPause').addEventListener('click',()=>{ clearInterval(cdI); cdR=false; $('#cdStart').disabled=false; $('#cdPause').disabled=true; });
$('#cdReset').addEventListener('click',()=>{ clearInterval(cdI); cdR=false; cdLeft=0; cdRender(); $('#cdStart').disabled=false; $('#cdPause').disabled=true; });

// ── INTERVAL ──────────────────────────────────────────────────
let intR=false,intI=null,intActive2=true,intRound=1,intSec=0;

function intRender(){
  const left=intActive2?(parseInt($('#intActive').value)||30)-intSec:(parseInt($('#intRest').value)||10)-intSec;
  const m=Math.floor(left/60),s=left%60;
  $('#intervalDisplay').textContent=`${pad(m)}:${pad(s)}`;
  $('#intervalPhaseBadge').textContent=intActive2?'⚡ ATIVO':'😮‍💨 DESCANSO';
  $('#intervalPhaseBadge').style.borderColor=intActive2?'var(--green)':'var(--blue)';
  $('#intervalPhaseBadge').style.color=intActive2?'var(--green)':'var(--blue)';
  $('#intCurRound').textContent=intRound;
  $('#intTotalRounds').textContent=$('#intRounds').value;
}

function intTick(){
  intSec++;
  const activeTime=parseInt($('#intActive').value)||30;
  const restTime=parseInt($('#intRest').value)||10;
  const totalRounds=parseInt($('#intRounds').value)||8;
  const curTime=intActive2?activeTime:restTime;
  if(intSec>=curTime){
    intSec=0;
    if(intActive2){ intActive2=false; showToast('😮‍💨 Descanse!'); }
    else {
      intActive2=true; intRound++;
      if(intRound>totalRounds){ clearInterval(intI); intR=false; intRound=1; intSec=0; $('#intStart').disabled=false; $('#intPause').disabled=true; showToast('✅ Intervalo finalizado!'); intRender(); return; }
      showToast('⚡ Próxima rodada!');
    }
  }
  intRender();
}

$('#intStart').addEventListener('click',()=>{
  if(intR) return; intR=true; intI=setInterval(intTick,1000);
  $('#intStart').disabled=true; $('#intPause').disabled=false; intRender();
});
$('#intPause').addEventListener('click',()=>{ clearInterval(intI); intR=false; $('#intStart').disabled=false; $('#intPause').disabled=true; });
$('#intReset').addEventListener('click',()=>{ clearInterval(intI); intR=false; intSec=0; intRound=1; intActive2=true; $('#intStart').disabled=false; $('#intPause').disabled=true; intRender(); });
intRender();

// Timer tabs
$$('.ttab').forEach(tab=>{
  tab.addEventListener('click',()=>{
    $$('.ttab').forEach(t=>t.classList.remove('active')); tab.classList.add('active');
    $$('.tpanel').forEach(p=>p.classList.remove('active'));
    $(`#tpanel-${tab.dataset.ttab}`).classList.add('active');
  });
});

// ── HISTORY ───────────────────────────────────────────────────
let histData = store.get('sz2_hist',[]);

function addHistEntry(subject,secs){
  histData.unshift({id:Date.now(),subject:subject||'Estudo',secs,time:now().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),date:now().toDateString(),dateStr:now().toLocaleDateString('pt-BR')});
  if(histData.length>100) histData.pop();
  store.set('sz2_hist',histData);
  refreshTimerSide();
}

function durStr(secs){ const m=Math.floor(secs/60),s=secs%60; return m>0?`${m}m ${s}s`:`${s}s`; }

let histFilter='all';
function renderHistPage(){
  const list=$('#histListEl');
  let data=histData;
  const today=now().toDateString();
  const weekAgo=new Date(Date.now()-7*86400000);
  if(histFilter==='today') data=histData.filter(h=>h.date===today);
  else if(histFilter==='week') data=histData.filter(h=>new Date(h.date)>=weekAgo);
  if(!data.length){ list.innerHTML='<p class="empty-hint" style="padding:30px;text-align:center">Nenhuma sessão registrada.</p>'; return; }
  list.innerHTML=data.map(h=>`
    <div class="hist-item">
      <div><div class="hist-sub">${h.subject}</div><div class="hist-meta">${h.dateStr||''} · ${h.time}</div></div>
      <div class="hist-dur">${durStr(h.secs)}</div>
    </div>`).join('');
}

$$('.filter-btn[data-hf]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    $$('.filter-btn[data-hf]').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active'); histFilter=btn.dataset.hf; renderHistPage();
  });
});
$('#histClearBtn').addEventListener('click',()=>{ histData=[]; store.set('sz2_hist',histData); renderHistPage(); refreshTimerSide(); showToast('Histórico limpo.'); });

function refreshTimerSide(){
  const sp=$('#tspHistory'); if(!sp) return;
  const today=now().toDateString();
  const todayHist=histData.filter(h=>h.date===today);
  sp.innerHTML=todayHist.slice(0,6).map(h=>`
    <div class="tsp-hist-item"><span class="tsp-hist-sub">${h.subject}</span><span class="tsp-hist-dur">${durStr(h.secs)}</span></div>`).join('')||'<p class="empty-hint">Sem sessões hoje.</p>';
  const todayMins=todayHist.reduce((a,h)=>a+Math.floor(h.secs/60),0);
  $('#tspMins').textContent=todayMins+'min';
  $('#tspSessions').textContent=todayHist.length;
  $('#tspPomodoros').textContent=appStats.pomodoros||0;
}
refreshTimerSide();

// ── NOTES ─────────────────────────────────────────────────────
let notes2 = store.get('sz2_notes',[]);
let activeNote2Id = notes2.length ? notes2[0].id : null;

function saveNote2(){
  if(!activeNote2Id) return;
  const idx=notes2.findIndex(n=>n.id===activeNote2Id); if(idx<0) return;
  notes2[idx].title=$('#noteBigTitle').value||'Sem título';
  notes2[idx].body=$('#noteContentArea').innerHTML;
  notes2[idx].tags=$('#noteTagsInput').value;
  notes2[idx].updated=now().toISOString();
  store.set('sz2_notes',notes2);
  $('#noteStatus').textContent='Salvo · '+now().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
}

function loadNote2(id){
  const n=notes2.find(n=>n.id===id); if(!n) return;
  activeNote2Id=id;
  $('#noteBigTitle').value=n.title||'';
  $('#noteContentArea').innerHTML=n.body||'';
  $('#noteTagsInput').value=n.tags||'';
  $('#noteStatus').textContent=n.updated?'Atualizado '+new Date(n.updated).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'—';
  updateNoteWC(); renderNotesSidebar();
}

function updateNoteWC(){
  const txt=$('#noteContentArea').innerText||'';
  const words=txt.trim().split(/\s+/).filter(Boolean).length;
  $('#noteWordCount').textContent=words+' palavras';
  $('#noteCharCount2').textContent=txt.length+' chars';
}

function renderNotesSidebar(search=''){
  const list=$('#notesSidebarList'); if(!list) return;
  const filtered=notes2.filter(n=>!search||n.title.toLowerCase().includes(search.toLowerCase()));
  list.innerHTML=filtered.map(n=>`
    <div class="note-sb-item ${n.id===activeNote2Id?'active':''}" data-id="${n.id}">
      <div class="note-sb-title">${n.title||'Sem título'}</div>
      <div class="note-sb-date">${n.updated?new Date(n.updated).toLocaleDateString('pt-BR'):''}</div>
      ${n.tags?`<div class="note-sb-tags">${n.tags.split(',').map(t=>`<span class="note-tag">${t.trim()}</span>`).join('')}</div>`:''}
    </div>`).join('');
  $$('.note-sb-item',list).forEach(el=>{
    el.addEventListener('click',()=>{ saveNote2(); loadNote2(Number(el.dataset.id)); });
  });
}

$('#noteNew').addEventListener('click',()=>{
  saveNote2();
  const n={id:Date.now(),title:'Nova Nota',body:'',tags:'',updated:now().toISOString()};
  notes2.unshift(n); store.set('sz2_notes',notes2); loadNote2(n.id); addXP(2); showToast('📝 Nova nota criada!');
});
$('#noteSave').addEventListener('click',()=>{ saveNote2(); showToast('💾 Nota salva!'); });
$('#notesSearch').addEventListener('input',e=>renderNotesSidebar(e.target.value));
$('#noteContentArea').addEventListener('input',updateNoteWC);
setInterval(saveNote2,30000);

$$('.rbar-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const cmd=btn.dataset.cmd, val=btn.dataset.val||null;
    document.execCommand(cmd,false,val); $('#noteContentArea').focus();
  });
});
$('#fontSizeSelect').addEventListener('change',e=>{ document.execCommand('fontSize',false,e.target.value); $('#noteContentArea').focus(); });

if(!notes2.length){
  const welcome={id:Date.now(),title:'🎯 Bem-vindo ao StudyZone Pro',body:`<h2>Olá, estudante!</h2><p>Este é seu bloco de notas pessoal. Use-o para anotar conceitos, criar resumos e muito mais.</p><ul><li>Use a barra de formatação acima</li><li>Crie múltiplas notas na barra lateral</li><li>Busque notas pelo título</li></ul>`,tags:'boas-vindas',updated:now().toISOString()};
  notes2.push(welcome); store.set('sz2_notes',notes2); activeNote2Id=welcome.id;
}
renderNotesSidebar(); if(activeNote2Id) loadNote2(activeNote2Id);

// ── TASKS (Kanban) ────────────────────────────────────────────
let tasks2 = store.get('sz2_tasks',[]);

function addTask2(){
  const text=$('#tasksMainInput').value.trim(); if(!text) return;
  tasks2.push({id:Date.now(),text,priority:$('#tasksPriority').value,category:$('#tasksCategory').value,due:$('#tasksDueDate').value,status:'todo'});
  store.set('sz2_tasks',tasks2); $('#tasksMainInput').value=''; renderTasks2(); addXP(2);
}
$('#tasksAddBtn').addEventListener('click',addTask2);
$('#tasksMainInput').addEventListener('keydown',e=>{ if(e.key==='Enter') addTask2(); });

function renderTasks2(){
  ['todo','doing','done'].forEach(status=>{
    const col=$(`#col${status.charAt(0).toUpperCase()+status.slice(1)}`);
    const filtered=tasks2.filter(t=>t.status===status);
    $(`#colCount${status.charAt(0).toUpperCase()+status.slice(1)}`).textContent=filtered.length;
    col.innerHTML=filtered.map(t=>`
      <div class="task-card" data-id="${t.id}">
        <div class="task-card-text">${t.text}</div>
        <div class="task-card-meta">
          <span class="task-priority-badge ${t.priority}">${t.priority==='high'?'🔴 Alta':t.priority==='medium'?'🟡 Média':'🟢 Baixa'}</span>
          <span class="task-cat-badge">${t.category}</span>
          ${t.due?`<span class="task-due">📅 ${t.due}</span>`:''}
        </div>
        <div class="task-card-actions">
          ${status!=='todo'?`<button class="tc-btn" data-action="back" data-id="${t.id}">◀</button>`:''}
          ${status!=='done'?`<button class="tc-btn" data-action="next" data-id="${t.id}">▶</button>`:''}
          <button class="tc-btn del" data-action="del" data-id="${t.id}">🗑</button>
        </div>
      </div>`).join('');
    $$('.tc-btn',col).forEach(btn=>{
      btn.addEventListener('click',e=>{
        e.stopPropagation();
        const id=Number(btn.dataset.id),action=btn.dataset.action;
        const t=tasks2.find(t=>t.id===id); if(!t) return;
        if(action==='next'){
          const nx={todo:'doing',doing:'done'}[t.status];
          if(nx){ t.status=nx; if(nx==='done'){ appStats.tasks++; store.set('sz2_stats',appStats); updateStatsUI(); addXP(10); } }
        } else if(action==='back'){
          const bk={done:'doing',doing:'todo'}[t.status]; if(bk) t.status=bk;
        } else if(action==='del'){
          tasks2=tasks2.filter(x=>x.id!==id);
        }
        store.set('sz2_tasks',tasks2); renderTasks2();
      });
    });
  });
}
renderTasks2();

// Dash quick task
function addDashTask(){
  const text=$('#dashTaskInput').value.trim(); if(!text) return;
  tasks2.push({id:Date.now(),text,priority:'medium',category:'study',due:'',status:'todo'});
  store.set('sz2_tasks',tasks2); $('#dashTaskInput').value=''; renderDashboard(); renderTasks2();
}
$('#dashTaskAdd').addEventListener('click',addDashTask);
$('#dashTaskInput').addEventListener('keydown',e=>{ if(e.key==='Enter') addDashTask(); });

// ── SCHEDULE ──────────────────────────────────────────────────
let schedData = store.get('sz2_sched',[]);
const DAYS=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];

$('#schedAddBtn').addEventListener('click',()=>$('#schedFormBox').classList.toggle('hidden'));
$('#sfCancel').addEventListener('click',()=>$('#schedFormBox').classList.add('hidden'));
$('#sfSave').addEventListener('click',()=>{
  const sub=$('#sfSubject').value.trim(); if(!sub){ showToast('Insira o nome da matéria!'); return; }
  schedData.push({id:Date.now(),day:$('#sfDay').value,start:$('#sfStart').value,end:$('#sfEnd').value,subject:sub,teacher:$('#sfTeacher').value,color:$('#sfColor').value});
  store.set('sz2_sched',schedData); renderSched(); $('#schedFormBox').classList.add('hidden'); $('#sfSubject').value=''; showToast('📅 Aula adicionada!');
});

function renderSched(){
  const grid=$('#schedWeekGrid');
  grid.innerHTML=DAYS.map(day=>{
    const slots=schedData.filter(s=>s.day===day).sort((a,b)=>a.start.localeCompare(b.start));
    return `<div class="sched-day-col">
      <div class="sched-day-label">${day.substring(0,3)}</div>
      ${slots.map(s=>`<div class="sched-slot" style="border-left-color:${s.color}">
        <button class="sched-slot-del" data-id="${s.id}">✕</button>
        <span class="sched-slot-time">${s.start}–${s.end}</span>
        <span class="sched-slot-sub">${s.subject}</span>
        ${s.teacher?`<div class="sched-slot-teacher">${s.teacher}</div>`:''}
      </div>`).join('')}
    </div>`;
  }).join('');
  $$('.sched-slot-del',grid).forEach(btn=>{
    btn.addEventListener('click',()=>{ schedData=schedData.filter(s=>s.id!==Number(btn.dataset.id)); store.set('sz2_sched',schedData); renderSched(); });
  });
}
renderSched();

// ── GOALS ─────────────────────────────────────────────────────
let goals = store.get('sz2_goals',[]);

$('#goalAddBtn').addEventListener('click',()=>$('#goalsAddBox').classList.toggle('hidden'));
$('#goalCancelBtn').addEventListener('click',()=>$('#goalsAddBox').classList.add('hidden'));
$('#goalSaveBtn').addEventListener('click',()=>{
  const title=$('#goalTitle').value.trim(); if(!title){ showToast('Descreva a meta!'); return; }
  goals.push({id:Date.now(),title,type:$('#goalType').value,target:parseFloat($('#goalTarget').value)||1,metric:$('#goalMetric').value,deadline:$('#goalDeadline').value,progress:0});
  store.set('sz2_goals',goals); renderGoals(); $('#goalsAddBox').classList.add('hidden'); $('#goalTitle').value=''; showToast('🎯 Meta criada!'); addXP(5);
});

function renderGoals(){
  const grid=$('#goalsGrid'); if(!grid) return;
  if(!goals.length){ grid.innerHTML='<p class="empty-hint" style="padding:20px">Nenhuma meta criada ainda.</p>'; return; }
  grid.innerHTML=goals.map(g=>{
    const pct=Math.min(100,Math.round((g.progress/g.target)*100));
    return `<div class="goal-card">
      <div class="goal-card-top">
        <div class="goal-card-name">${g.title}</div>
        <span class="goal-type-badge">${g.type}</span>
      </div>
      <div class="goal-progress-bar-track"><div class="goal-progress-bar-fill" style="width:${pct}%"></div></div>
      <div class="goal-progress-meta">
        <span>${g.progress} / ${g.target} ${g.metric}</span>
        <span class="goal-progress-pct">${pct}%</span>
      </div>
      ${g.deadline?`<div style="font-family:var(--mono);font-size:.65rem;color:var(--tx3)">📅 Prazo: ${g.deadline}</div>`:''}
      <div class="goal-card-actions">
        <button class="goal-btn add-prog" data-id="${g.id}">+1 progresso</button>
        <button class="goal-btn del" data-id="${g.id}">🗑</button>
      </div>
    </div>`;
  }).join('');
  $$('.goal-btn.add-prog',grid).forEach(btn=>{
    btn.addEventListener('click',()=>{
      const g=goals.find(g=>g.id===Number(btn.dataset.id)); if(!g) return;
      g.progress=Math.min(g.target,g.progress+1);
      if(g.progress>=g.target){ showToast('🏆 Meta alcançada!'); addXP(20); }
      store.set('sz2_goals',goals); renderGoals();
    });
  });
  $$('.goal-btn.del',grid).forEach(btn=>{
    btn.addEventListener('click',()=>{ goals=goals.filter(g=>g.id!==Number(btn.dataset.id)); store.set('sz2_goals',goals); renderGoals(); });
  });
}
renderGoals();

// ── SUBJECTS ──────────────────────────────────────────────────
let subjects = store.get('sz2_subjects',[]);

$('#subjAddBtn').addEventListener('click',()=>$('#subjAddBox').classList.toggle('hidden'));
$('#subjCancelBtn').addEventListener('click',()=>$('#subjAddBox').classList.add('hidden'));
$('#subjSaveBtn').addEventListener('click',()=>{
  const name=$('#subjName').value.trim(); if(!name){ showToast('Insira o nome!'); return; }
  subjects.push({id:Date.now(),name,teacher:$('#subjTeacher').value,hoursWeek:parseInt($('#subjHoursWeek').value)||4,color:$('#subjColor').value,difficulty:$('#subjDifficulty').value,studiedMins:0});
  store.set('sz2_subjects',subjects); renderSubjects(); $('#subjAddBox').classList.add('hidden'); $('#subjName').value=''; showToast('📚 Matéria adicionada!');
});

function renderSubjects(){
  const grid=$('#subjectsGrid'); if(!grid) return;
  if(!subjects.length){ grid.innerHTML='<p class="empty-hint" style="padding:20px">Nenhuma matéria cadastrada.</p>'; return; }
  grid.innerHTML=subjects.map(s=>`
    <div class="subj-card" style="border-top-color:${s.color}">
      <div class="subj-card-top">
        <div class="subj-card-name">${s.name}</div>
        <span class="subj-diff-badge ${s.difficulty}">${s.difficulty==='easy'?'😊 Fácil':s.difficulty==='medium'?'😐 Médio':'😤 Difícil'}</span>
      </div>
      ${s.teacher?`<div class="subj-teacher">👤 ${s.teacher}</div>`:''}
      <div class="subj-hours">📚 ${s.hoursWeek}h / semana &nbsp;|&nbsp; ⏱ ${Math.round((s.studiedMins||0)/60*10)/10}h estudadas</div>
      <div class="subj-card-actions">
        <button class="subj-study-btn" data-id="${s.id}" data-name="${s.name}">▶ Estudar</button>
        <button class="subj-del-btn" data-id="${s.id}">🗑</button>
      </div>
    </div>`).join('');
  $$('.subj-study-btn',grid).forEach(btn=>{
    btn.addEventListener('click',()=>{
      navigateTo('timer');
      $$('.nav-item').forEach(b=>{b.classList.toggle('active',b.dataset.page==='timer');});
      setTimeout(()=>{ const f=$('#swSubject'); if(f) f.value=btn.dataset.name; },100);
      showToast(`⏱ Estudando: ${btn.dataset.name}`);
    });
  });
  $$('.subj-del-btn',grid).forEach(btn=>{
    btn.addEventListener('click',()=>{ subjects=subjects.filter(s=>s.id!==Number(btn.dataset.id)); store.set('sz2_subjects',subjects); renderSubjects(); });
  });
}
renderSubjects();

// ── FLASHCARDS ────────────────────────────────────────────────
let fcDecks = store.get('sz2_decks',[]);
let fcStudyDeck=null, fcStudyIdx=0, fcShowing=false, fcHits=0, fcMisses=0;

function fcPopulateDeckSel(){
  const sel=$('#fcDeckSel');
  sel.innerHTML=`<option value="">-- Selecione baralho --</option>`+fcDecks.map(d=>`<option value="${d.id}">${d.name}</option>`).join('');
}

$('#fcAddBtn').addEventListener('click',()=>{ $('#fcAddForm').classList.toggle('hidden'); fcPopulateDeckSel(); });
$('#fcCancelAdd').addEventListener('click',()=>$('#fcAddForm').classList.add('hidden'));

$('#fcSaveCard').addEventListener('click',()=>{
  const q=$('#fcQuestion').value.trim(), a=$('#fcAnswer').value.trim();
  if(!q||!a){ showToast('Preencha pergunta e resposta!'); return; }
  let deckId=parseInt($('#fcDeckSel').value)||0;
  const newDeckName=$('#fcNewDeck').value.trim();
  if(newDeckName){
    const nd={id:Date.now(),name:newDeckName,cards:[]};
    fcDecks.push(nd); deckId=nd.id; fcPopulateDeckSel();
  }
  const deck=fcDecks.find(d=>d.id===deckId);
  if(!deck){ showToast('Selecione ou crie um baralho!'); return; }
  deck.cards.push({id:Date.now(),q,a,hits:0,misses:0});
  store.set('sz2_decks',fcDecks); renderFCDecks();
  $('#fcQuestion').value=''; $('#fcAnswer').value=''; $('#fcNewDeck').value='';
  showToast('🃏 Card adicionado!'); addXP(3);
});

$('#fcStudyBtn').addEventListener('click',()=>{
  if(!fcDecks.length){ showToast('Crie um baralho primeiro!'); return; }
  fcStudyDeck=fcDecks[0]; startFCStudy();
});

function startFCStudy(deck=null){
  fcStudyDeck=deck||fcStudyDeck; if(!fcStudyDeck||!fcStudyDeck.cards.length){ showToast('Baralho vazio!'); return; }
  fcStudyIdx=0; fcHits=0; fcMisses=0; fcShowing=false;
  $('#fcStudyMode').classList.remove('hidden');
  $('#fcAddForm').classList.add('hidden');
  renderFCStudyCard();
}

function renderFCStudyCard(){
  const cards=fcStudyDeck.cards;
  const pct=Math.round((fcStudyIdx/cards.length)*100);
  $('#fcProgressFill').style.width=pct+'%';
  $('#fcProgressLabel').textContent=`Card ${Math.min(fcStudyIdx+1,cards.length)} de ${cards.length}`;
  if(fcStudyIdx>=cards.length){ endFCStudy(); return; }
  const card=cards[fcStudyIdx];
  $('#fcFront').textContent=card.q; $('#fcBack').textContent=card.a;
  $('#fcBack').classList.add('hidden'); fcShowing=false;
  $('#fcEasy').disabled=true; $('#fcMedium').disabled=true; $('#fcHard').disabled=true;
  $('#fcHits').textContent=fcHits; $('#fcMisses').textContent=fcMisses;
}

$('#fcFlip').addEventListener('click',()=>{
  $('#fcBack').classList.toggle('hidden');
  fcShowing=!fcShowing;
  $('#fcEasy').disabled=!fcShowing; $('#fcMedium').disabled=!fcShowing; $('#fcHard').disabled=!fcShowing;
});

$('#fcEasy').addEventListener('click',()=>{ fcStudyDeck.cards[fcStudyIdx].hits++; fcHits++; fcStudyIdx++; appStats.cards++; store.set('sz2_stats',appStats); updateStatsUI(); renderFCStudyCard(); addXP(3); });
$('#fcMedium').addEventListener('click',()=>{ fcStudyIdx++; renderFCStudyCard(); });
$('#fcHard').addEventListener('click',()=>{ fcStudyDeck.cards[fcStudyIdx].misses++; fcMisses++; fcStudyIdx++; renderFCStudyCard(); });
$('#fcEndStudy').addEventListener('click',()=>endFCStudy());

function endFCStudy(){
  store.set('sz2_decks',fcDecks);
  showToast(`✅ Estudo finalizado! Acertos: ${fcHits} | Erros: ${fcMisses}`);
  $('#fcStudyMode').classList.add('hidden'); renderFCDecks();
}

$('#fcCard').addEventListener('click',()=>{ if(!fcShowing){ $('#fcFlip').click(); } });

function renderFCDecks(){
  const area=$('#fcDeckArea'); if(!area) return;
  if(!fcDecks.length){ area.innerHTML='<p class="empty-hint" style="padding:20px">Nenhum baralho criado. Crie flashcards acima!</p>'; return; }
  area.innerHTML=fcDecks.map(d=>`
    <div class="fc-deck-card">
      <div class="fc-deck-name">🃏 ${d.name}</div>
      <div class="fc-deck-count">${d.cards.length} cards</div>
      <div class="fc-card-list">${d.cards.slice(0,3).map(c=>`<div class="fc-card-item"><span>${c.q}</span><button class="fc-card-del" data-deck="${d.id}" data-card="${c.id}">✕</button></div>`).join('')}</div>
      <div class="fc-deck-actions">
        <button class="fc-deck-btn" data-study="${d.id}">▶ Estudar</button>
        <button class="fc-deck-btn" data-del-deck="${d.id}">🗑 Excluir</button>
      </div>
    </div>`).join('');
  $$('.fc-deck-btn[data-study]',area).forEach(btn=>{
    btn.addEventListener('click',()=>{ const d=fcDecks.find(x=>x.id===Number(btn.dataset.study)); if(d) startFCStudy(d); });
  });
  $$('.fc-deck-btn[data-del-deck]',area).forEach(btn=>{
    btn.addEventListener('click',()=>{ fcDecks=fcDecks.filter(d=>d.id!==Number(btn.dataset.delDeck)); store.set('sz2_decks',fcDecks); renderFCDecks(); });
  });
  $$('.fc-card-del',area).forEach(btn=>{
    btn.addEventListener('click',()=>{
      const deck=fcDecks.find(d=>d.id===Number(btn.dataset.deck));
      if(deck) deck.cards=deck.cards.filter(c=>c.id!==Number(btn.dataset.card));
      store.set('sz2_decks',fcDecks); renderFCDecks();
    });
  });
}
renderFCDecks();

// Dash flashcard preview
function renderDashFlash(){
  const wrap=$('#dashFlashWrap'); if(!wrap) return;
  const allCards=fcDecks.flatMap(d=>d.cards.map(c=>({...c,deck:d.name})));
  if(!allCards.length){ wrap.innerHTML='<p class="empty-hint">Nenhum flashcard criado.</p>'; return; }
  const card=allCards[Math.floor(Math.random()*allCards.length)];
  let shown=false;
  wrap.innerHTML=`<div class="dash-flash-card" id="dashFCCard">${card.q}</div><div class="dash-flash-btns"><button class="qbtn qbtn--go" id="dashFCFlip">🔄 Virar</button><button class="qbtn" id="dashFCNext">→ Próximo</button></div>`;
  $('#dashFCFlip').addEventListener('click',()=>{ shown=!shown; $('#dashFCCard').textContent=shown?card.a:card.q; });
  $('#dashFCNext').addEventListener('click',renderDashFlash);
}

// ── CALCULATOR ────────────────────────────────────────────────
let calcExpr='',calcHistory=store.get('sz2_calchist',[]);

function calcRender(){ $('#calcExpr').textContent=calcExpr; }
function calcEval(){
  try{
    let expr=calcExpr.replace(/÷/g,'/').replace(/×/g,'*').replace(/−/g,'-');
    const result=Function('"use strict";return ('+expr+')')();
    const rounded=parseFloat(result.toFixed(10));
    calcHistory.unshift(`${calcExpr} = ${rounded}`);
    if(calcHistory.length>20) calcHistory.pop();
    store.set('sz2_calchist',calcHistory);
    $('#calcResult').textContent=rounded;
    calcExpr=''; calcRender(); renderCalcHistory();
  } catch(e){ $('#calcResult').textContent='Erro'; }
}

$$('.cbtn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const val=btn.dataset.val, action=btn.dataset.action;
    if(val!==undefined){ calcExpr+=val; calcRender(); $('#calcResult').textContent=calcExpr; return; }
    if(action==='AC'){ calcExpr=''; $('#calcResult').textContent='0'; calcRender(); return; }
    if(action==='back'){ calcExpr=calcExpr.slice(0,-1); calcRender(); return; }
    if(action==='eq'){ calcEval(); return; }
    if(action==='sin'){ calcExpr=`Math.sin(${calcExpr||0})`; calcEval(); return; }
    if(action==='cos'){ calcExpr=`Math.cos(${calcExpr||0})`; calcEval(); return; }
    if(action==='tan'){ calcExpr=`Math.tan(${calcExpr||0})`; calcEval(); return; }
    if(action==='log'){ calcExpr=`Math.log10(${calcExpr||0})`; calcEval(); return; }
    if(action==='ln'){  calcExpr=`Math.log(${calcExpr||0})`; calcEval(); return; }
    if(action==='sqrt'){ calcExpr=`Math.sqrt(${calcExpr||0})`; calcEval(); return; }
    if(action==='pow2'){ calcExpr=`Math.pow(${calcExpr||0},2)`; calcEval(); return; }
    if(action==='pow3'){ calcExpr=`Math.pow(${calcExpr||0},3)`; calcEval(); return; }
    if(action==='inv'){  calcExpr=`(1/(${calcExpr||0}))`; calcEval(); return; }
    if(action==='pi'){   calcExpr+=Math.PI; calcRender(); return; }
    if(action==='e'){    calcExpr+=Math.E; calcRender(); return; }
    if(action==='abs'){  calcExpr=`Math.abs(${calcExpr||0})`; calcEval(); return; }
    if(action==='pct'){  calcExpr=`(${calcExpr||0}/100)`; calcEval(); return; }
    if(action==='fact'){ const n=parseInt(calcExpr)||0; let f=1; for(let i=2;i<=n;i++) f*=i; $('#calcResult').textContent=f; calcExpr=''; calcRender(); return; }
  });
});

function renderCalcHistory(){
  const list=$('#calcHistoryList'); if(!list) return;
  list.innerHTML=calcHistory.map(h=>`<div class="calc-hist-item"><span>${h}</span></div>`).join('');
  $$('.calc-hist-item',list).forEach((el,i)=>{
    el.addEventListener('click',()=>{ const parts=calcHistory[i].split(' = '); calcExpr=parts[0]; calcRender(); });
  });
}
renderCalcHistory();

// CONVERTER
const converters={
  length:{fields:['Metros','Centímetros','Quilômetros','Milhas','Pés'],factors:[1,100,0.001,0.000621371,3.28084]},
  mass:{fields:['Quilogramas','Gramas','Libras','Onças','Toneladas'],factors:[1,1000,2.20462,35.274,0.001]},
  temp:{fields:['Celsius','Fahrenheit','Kelvin'],factors:null},
  time:{fields:['Segundos','Minutos','Horas','Dias','Semanas'],factors:[1,1/60,1/3600,1/86400,1/604800]},
  percent:{fields:['Valor','Total','Porcentagem (%)'],factors:null}
};

let convType='length';
function renderConverter(){
  const panel=$('#convPanel'); if(!panel) return;
  const c=converters[convType];
  panel.innerHTML=c.fields.map((f,i)=>`
    <div class="conv-row">
      <label>${f}</label>
      <input class="conv-input" data-idx="${i}" type="number" placeholder="0"/>
      <span class="conv-unit">${['m','cm','km','mi','ft','kg','g','lb','oz','t','s','min','h','d','wk','','','','',''][i]||''}</span>
    </div>`).join('');
  $$('.conv-input',panel).forEach(inp=>{
    inp.addEventListener('input',()=>{
      const val=parseFloat(inp.value)||0, idx=parseInt(inp.dataset.idx);
      if(convType==='temp'){
        const vals=[];
        if(idx===0){ vals[0]=val; vals[1]=val*9/5+32; vals[2]=val+273.15; }
        else if(idx===1){ vals[1]=val; vals[0]=(val-32)*5/9; vals[2]=(val-32)*5/9+273.15; }
        else { vals[2]=val; vals[0]=val-273.15; vals[1]=(val-273.15)*9/5+32; }
        $$('.conv-input',panel).forEach((x,i)=>{ if(x!==inp) x.value=Math.round(vals[i]*1000)/1000||''; });
      } else if(convType==='percent'){
        if(idx===0||idx===1){
          const v=$('.conv-input[data-idx="0"]',panel), t=$('.conv-input[data-idx="1"]',panel), p=$('.conv-input[data-idx="2"]',panel);
          const vv=parseFloat(v.value)||0, tv=parseFloat(t.value)||0;
          if(tv) p.value=Math.round(vv/tv*10000)/100;
        } else {
          const p=parseFloat($('.conv-input[data-idx="2"]',panel).value)||0;
          const t=parseFloat($('.conv-input[data-idx="1"]',panel).value)||0;
          if(t) $('.conv-input[data-idx="0"]',panel).value=Math.round(p/100*t*1000)/1000;
        }
      } else {
        const base=val/c.factors[idx];
        $$('.conv-input',panel).forEach((x,i)=>{ if(x!==inp) x.value=Math.round(base*c.factors[i]*10000)/10000||''; });
      }
    });
  });
}
$$('.conv-tab').forEach(tab=>{
  tab.addEventListener('click',()=>{ $$('.conv-tab').forEach(t=>t.classList.remove('active')); tab.classList.add('active'); convType=tab.dataset.conv; renderConverter(); });
});
renderConverter();

// ── MIND MAP ──────────────────────────────────────────────────
const mmCanvas=$('#mmCanvas');
const mmCtx=mmCanvas?mmCanvas.getContext('2d'):null;
let mmNodes=store.get('sz2_mm',[]);
let mmSelected=null,mmDragging=null,mmDragOx=0,mmDragOy=0;

function mmResize(){
  if(!mmCanvas) return;
  mmCanvas.width=mmCanvas.offsetWidth;
  mmCanvas.height=mmCanvas.offsetHeight;
  mmDraw();
}

function mmDraw(){
  if(!mmCtx) return;
  mmCtx.clearRect(0,0,mmCanvas.width,mmCanvas.height);
  // Draw connections
  mmNodes.forEach(n=>{
    if(n.parent!=null){
      const p=mmNodes.find(x=>x.id===n.parent);
      if(p){
        mmCtx.beginPath(); mmCtx.moveTo(p.x,p.y); mmCtx.lineTo(n.x,n.y);
        mmCtx.strokeStyle='rgba(150,160,190,0.3)'; mmCtx.lineWidth=2; mmCtx.stroke();
      }
    }
  });
  // Draw nodes
  mmNodes.forEach(n=>{
    const r=40;
    mmCtx.beginPath(); mmCtx.arc(n.x,n.y,r,0,Math.PI*2);
    mmCtx.fillStyle=n.id===mmSelected?.id?n.color+'cc':n.color+'66';
    mmCtx.fill();
    mmCtx.strokeStyle=n.id===mmSelected?.id?n.color:'rgba(255,255,255,.15)';
    mmCtx.lineWidth=n.id===mmSelected?.id?3:1.5; mmCtx.stroke();
    mmCtx.fillStyle='#eef0f8'; mmCtx.font='bold 12px Outfit,sans-serif';
    mmCtx.textAlign='center'; mmCtx.textBaseline='middle';
    const words=n.text.split(' '); let line='';
    if(words.length>2){ const mid=Math.ceil(words.length/2); mmCtx.fillText(words.slice(0,mid).join(' '),n.x,n.y-7); mmCtx.fillText(words.slice(mid).join(' '),n.x,n.y+9); }
    else mmCtx.fillText(n.text,n.x,n.y);
  });
}

function mmHitTest(x,y){ return mmNodes.find(n=>Math.hypot(x-n.x,y-n.y)<40)||null; }

if(mmCanvas){
  mmCanvas.addEventListener('mousedown',e=>{
    const r=mmCanvas.getBoundingClientRect();
    const x=e.clientX-r.left,y=e.clientY-r.top;
    const hit=mmHitTest(x,y);
    if(hit){ mmSelected=hit; mmDragging=hit; mmDragOx=x-hit.x; mmDragOy=y-hit.y; }
    else { mmSelected=null; }
    mmDraw();
  });
  mmCanvas.addEventListener('mousemove',e=>{
    if(!mmDragging) return;
    const r=mmCanvas.getBoundingClientRect();
    mmDragging.x=e.clientX-r.left-mmDragOx; mmDragging.y=e.clientY-r.top-mmDragOy;
    mmDraw();
  });
  mmCanvas.addEventListener('mouseup',()=>{ mmDragging=null; store.set('sz2_mm',mmNodes); });
  mmCanvas.addEventListener('dblclick',e=>{
    const r=mmCanvas.getBoundingClientRect();
    const hit=mmHitTest(e.clientX-r.left,e.clientY-r.top);
    if(hit){ const t=prompt('Editar texto:',hit.text); if(t!==null) hit.text=t; store.set('sz2_mm',mmNodes); mmDraw(); }
  });
  window.addEventListener('resize',mmResize);
  setTimeout(mmResize,100);
}

$('#mmAddNode').addEventListener('click',()=>{
  const t=prompt('Texto do nó:','Novo tópico'); if(!t) return;
  const x=100+Math.random()*(mmCanvas.width-200),y=100+Math.random()*(mmCanvas.height-200);
  mmNodes.push({id:Date.now(),text:t,x,y,parent:null,color:$('#mmColor').value});
  store.set('sz2_mm',mmNodes); mmDraw();
});

$('#mmAddChild').addEventListener('click',()=>{
  if(!mmSelected){ showToast('Selecione um nó primeiro!'); return; }
  const t=prompt('Texto do nó filho:','Sub-tópico'); if(!t) return;
  mmNodes.push({id:Date.now(),text:t,x:mmSelected.x+100+Math.random()*60,y:mmSelected.y+80+Math.random()*60,parent:mmSelected.id,color:$('#mmColor').value});
  store.set('sz2_mm',mmNodes); mmDraw();
});

$('#mmDeleteNode').addEventListener('click',()=>{
  if(!mmSelected){ showToast('Selecione um nó!'); return; }
  mmNodes=mmNodes.filter(n=>n.id!==mmSelected.id); mmSelected=null;
  store.set('sz2_mm',mmNodes); mmDraw();
});

$('#mmApplyText').addEventListener('click',()=>{
  if(!mmSelected){ showToast('Selecione um nó!'); return; }
  const t=$('#mmText').value.trim(); if(!t) return;
  mmSelected.text=t; store.set('sz2_mm',mmNodes); mmDraw(); $('#mmText').value='';
});

$('#mmClear').addEventListener('click',()=>{
  if(!confirm('Limpar o mapa mental?')) return;
  mmNodes=[]; mmSelected=null; store.set('sz2_mm',mmNodes); mmDraw();
});

// Init sample mm node if empty
if(mmNodes.length===0){
  mmNodes=[{id:1,text:'Tema Central',x:300,y:200,parent:null,color:'#e8ff47'}];
  store.set('sz2_mm',mmNodes);
}

// ── MUSIC / SOUNDS ────────────────────────────────────────────
const SOUNDS=[
  {id:'rain',icon:'🌧',name:'Chuva',desc:'Chuva suave na janela',freq:200,type:'noise'},
  {id:'fire',icon:'🔥',name:'Fogueira',desc:'Crepitar do fogo',freq:150,type:'fire'},
  {id:'cafe',icon:'☕',name:'Cafeteria',desc:'Ambiente de café',freq:300,type:'cafe'},
  {id:'ocean',icon:'🌊',name:'Oceano',desc:'Ondas do mar',freq:120,type:'wave'},
  {id:'forest',icon:'🌲',name:'Floresta',desc:'Sons da natureza',freq:180,type:'forest'},
  {id:'white',icon:'📻',name:'Ruído Branco',desc:'Foco total',freq:440,type:'white'},
  {id:'space',icon:'🚀',name:'Espaço',desc:'Ambiente futurista',freq:60,type:'space'},
  {id:'keyboard',icon:'⌨️',name:'Teclado',desc:'Sons de digitação',freq:800,type:'click'},
];

let audioCtx=null, audioNodes=[], activeSound=null, musicTimer=null, musicTimerActive=false;

function getAudioCtx(){ if(!audioCtx) audioCtx=new(window.AudioContext||window.webkitAudioContext)(); return audioCtx; }

function createSound(type){
  const ctx=getAudioCtx();
  const nodes=[];
  if(type==='noise'||type==='white'){
    const bufferSize=2*ctx.sampleRate;
    const buffer=ctx.createBuffer(1,bufferSize,ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<bufferSize;i++) data[i]=(Math.random()*2-1)*(type==='white'?0.3:0.2);
    const src=ctx.createBufferSource(); src.buffer=buffer; src.loop=true;
    const gain=ctx.createGain(); gain.gain.value=parseFloat($('#musicVol').value)||0.5;
    const filter=ctx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=type==='noise'?800:3000;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination); src.start();
    nodes.push(src,gain,filter);
  } else {
    const osc=ctx.createOscillator();
    osc.type=type==='space'?'sine':'triangle';
    const base={fire:80,cafe:250,wave:100,forest:160,click:700}[type]||200;
    osc.frequency.value=base;
    const gain=ctx.createGain(); gain.gain.value=0.05;
    const lfo=ctx.createOscillator(); lfo.frequency.value=0.3; lfo.type='sine';
    const lfoGain=ctx.createGain(); lfoGain.gain.value=0.02;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    osc.connect(gain); gain.connect(ctx.destination); osc.start(); lfo.start();
    nodes.push(osc,lfo,gain,lfoGain);
  }
  return nodes;
}

function stopSound(){ audioNodes.forEach(n=>{ try{n.disconnect();if(n.stop)n.stop();}catch(e){} }); audioNodes=[]; }

$('#musicVol').addEventListener('input',e=>{
  audioNodes.forEach(n=>{ if(n.gain) n.gain.value=parseFloat(e.target.value); });
});

$('#musicPlay').addEventListener('click',()=>{
  if(!activeSound){ showToast('Escolha um som!'); return; }
  stopSound(); audioNodes=createSound(activeSound.type);
  $('#musicPlay').textContent='⟳ Tocando'; showToast(`🎵 Tocando: ${activeSound.name}`);
});
$('#musicStop').addEventListener('click',()=>{ stopSound(); $('#musicPlay').textContent='▶ Iniciar'; showToast('⏹ Som pausado.'); });

// Music timer
$('#musicTimerToggle').addEventListener('click',()=>{
  musicTimerActive=!musicTimerActive;
  if(musicTimerActive){
    const mins=parseInt($('#musicTimerMin').value)||25;
    musicTimer=setTimeout(()=>{ stopSound(); showToast('⏰ Temporizador de foco encerrado!'); musicTimerActive=false; $('#musicTimerToggle').textContent='Ativar'; },mins*60000);
    $('#musicTimerToggle').textContent='Cancelar';
    showToast(`⏰ Som para em ${mins} minutos.`);
  } else {
    clearTimeout(musicTimer); $('#musicTimerToggle').textContent='Ativar';
  }
});

function renderMusicGrid(){
  const grid=$('#musicGrid'); if(!grid) return;
  grid.innerHTML=SOUNDS.map(s=>`
    <button class="music-sound-btn ${activeSound?.id===s.id?'active':''}" data-sid="${s.id}">
      <span class="music-sound-icon">${s.icon}</span>
      <span class="music-sound-name">${s.name}</span>
      <span class="music-sound-desc">${s.desc}</span>
    </button>`).join('');
  $$('.music-sound-btn',grid).forEach(btn=>{
    btn.addEventListener('click',()=>{
      activeSound=SOUNDS.find(s=>s.id===btn.dataset.sid);
      $$('.music-sound-btn').forEach(b=>b.classList.remove('active')); btn.classList.add('active');
      $('#musicIconBig').textContent=activeSound.icon;
      $('#musicTrackName').textContent=activeSound.name;
      $('#musicTrackDesc').textContent=activeSound.desc;
    });
  });
}
renderMusicGrid();

// ── STATS PAGE ────────────────────────────────────────────────
function renderStatsPage(){
  const allHist=histData;
  const totalSecs=allHist.reduce((a,h)=>a+h.secs,0);
  const h=Math.floor(totalSecs/3600),m=Math.floor((totalSecs%3600)/60);
  $('#stTotalHours').textContent=`${h}h ${m}min`;
  $('#stStreak').textContent=appStats.streak||0;
  $('#stTasks').textContent=tasks2.filter(t=>t.status==='done').length;
  $('#stFlash').textContent=fcDecks.flatMap(d=>d.cards).reduce((a,c)=>a+c.hits,0);
  $('#stNotes').textContent=notes2.length;
  $('#stPomodoros').textContent=appStats.pomodoros||0;
  drawWeekChart();
  renderSubjDist();
}

function drawWeekChart(){
  const canvas=$('#weekChart'); if(!canvas) return;
  const ctx=canvas.getContext('2d');
  const days=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  const data=Array(7).fill(0);
  const today=new Date();
  histData.forEach(h=>{
    const d=new Date(h.date||h.id);
    const diff=Math.floor((today-d)/(1000*60*60*24));
    if(diff>=0&&diff<7){ const idx=(today.getDay()-diff+7)%7; data[idx]+=Math.floor(h.secs/60); }
  });
  const max=Math.max(...data,1);
  const W=canvas.width,H=canvas.height,PAD=30,barW=(W-PAD*2)/7-8;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#0b0c10'; ctx.fillRect(0,0,W,H);
  data.forEach((val,i)=>{
    const x=PAD+i*((W-PAD*2)/7)+4;
    const barH=((val/max)*(H-PAD*2))||2;
    const y=H-PAD-barH;
    ctx.fillStyle='rgba(232,255,71,0.15)'; ctx.fillRect(x,PAD,barW,H-PAD*2);
    ctx.fillStyle=val>0?'#e8ff47':'#292e3a'; ctx.fillRect(x,y,barW,barH);
    ctx.fillStyle='#555e78'; ctx.font='11px Space Mono,monospace'; ctx.textAlign='center';
    const di=(today.getDay()-i+7)%7;
    ctx.fillText(days[di],x+barW/2,H-8);
    if(val>0){ ctx.fillStyle='#e8ff47'; ctx.font='bold 10px Space Mono,monospace'; ctx.fillText(val+'m',x+barW/2,y-5); }
  });
}

function renderSubjDist(){
  const wrap=$('#subjDistWrap'); if(!wrap) return;
  if(!subjects.length){ wrap.innerHTML='<p class="empty-hint">Cadastre matérias para ver distribuição.</p>'; return; }
  const total=subjects.reduce((a,s)=>a+(s.studiedMins||0),1);
  wrap.innerHTML=subjects.map(s=>{
    const pct=Math.round(((s.studiedMins||0)/total)*100);
    return `<div class="subj-dist-row">
      <span class="subj-dist-name">${s.name}</span>
      <div class="subj-dist-bar-track"><div class="subj-dist-bar-fill" style="width:${pct}%;background:${s.color}"></div></div>
      <span class="subj-dist-pct">${pct}%</span>
    </div>`;
  }).join('');
}

// ── QUOTES ────────────────────────────────────────────────────
const QUOTES=[
  {t:'A educação é a arma mais poderosa para mudar o mundo.',a:'Nelson Mandela'},
  {t:'Investir em conhecimento sempre paga o melhor juro.',a:'Benjamin Franklin'},
  {t:'A disciplina é a ponte entre metas e conquistas.',a:'Jim Rohn'},
  {t:'Concentre-se em progredir, não em ser perfeito.',a:'Simon Sinek'},
  {t:'O segredo para ir adiante é começar.',a:'Mark Twain'},
  {t:'O aprendizado nunca esgota a mente.',a:'Leonardo da Vinci'},
  {t:'Qualquer pessoa que para de aprender é velha, seja aos 20 ou 80 anos.',a:'Henry Ford'},
  {t:'Não é a mais forte das espécies que sobrevive, mas a que melhor se adapta.',a:'Darwin'},
  {t:'A diferença entre o ordinário e o extraordinário é aquele pequeno extra.',a:'Jimmy Johnson'},
  {t:'O sucesso é a soma de pequenos esforços repetidos dia após dia.',a:'Robert Collier'},
  {t:'Grandes resultados requerem grandes ambições.',a:'Heraclitus'},
  {t:'Não deixe que o medo de errar impeça você de tentar.',a:'Michael Jordan'},
];
let lastQi=-1;
function showQuote(){
  let i; do{i=Math.floor(Math.random()*QUOTES.length);}while(i===lastQi); lastQi=i;
  const q=QUOTES[i];
  $('#dashQuoteText').textContent=q.t;
  $('#dashQuoteAuthor').textContent='— '+q.a;
  $('#sidebarQuote').textContent='"'+q.t+'"';
}
showQuote();
$('#dashNewQuote').addEventListener('click',showQuote);

// ── DASHBOARD RENDER ──────────────────────────────────────────
function renderDashboard(){
  checkDay();
  // stats
  const todayHist=histData.filter(h=>h.date===now().toDateString());
  const todayMins=todayHist.reduce((a,h)=>a+Math.floor(h.secs/60),0);
  $('#dash-mins').textContent=todayMins;
  $('#dash-tasks').textContent=tasks2.filter(t=>t.status==='done').length;
  $('#dash-sessions').textContent=todayHist.length;
  $('#dash-cards').textContent=appStats.cards||0;
  // tasks
  const dtl=$('#dashTaskList');
  const pending=tasks2.filter(t=>t.status!=='done').slice(0,5);
  if(!pending.length){ dtl.innerHTML='<p class="empty-hint">Nenhuma tarefa pendente 🎉</p>'; }
  else dtl.innerHTML=pending.map(t=>`<div class="dash-task-item ${t.status==='done'?'done':''}" data-id="${t.id}"><div class="dtask-check ${t.status==='done'?'done':''}"></div><span>${t.text}</span></div>`).join('');
  $$('.dtask-check',dtl).forEach(el=>{
    el.addEventListener('click',()=>{
      const id=Number(el.closest('.dash-task-item').dataset.id);
      const t=tasks2.find(t=>t.id===id); if(!t) return;
      t.status=t.status==='done'?'todo':'done';
      if(t.status==='done'){ appStats.tasks++; store.set('sz2_stats',appStats); updateStatsUI(); addXP(10); }
      store.set('sz2_tasks',tasks2); renderDashboard(); renderTasks2();
    });
  });
  // goals
  const gdl=$('#goalsDashList');
  if(!goals.length) gdl.innerHTML='<p class="empty-hint">Nenhuma meta ainda.</p>';
  else gdl.innerHTML=goals.slice(0,3).map(g=>{
    const pct=Math.min(100,Math.round((g.progress/g.target)*100));
    return `<div class="gdash-item"><div class="gdash-name">${g.title}</div><div class="gdash-bar-track"><div class="gdash-bar-fill" style="width:${pct}%"></div></div><div class="gdash-meta"><span>${g.progress}/${g.target} ${g.metric}</span><span>${pct}%</span></div></div>`;
  }).join('');
  // last note
  const lnp=$('#lastNotePreview');
  if(notes2.length){ const n=notes2[0]; lnp.innerHTML=`<strong>${n.title}</strong><br>${(n.body||'').replace(/<[^>]*>/g,'').slice(0,200)}`; }
  else lnp.innerHTML='<p class="empty-hint">Nenhuma nota ainda.</p>';
  // flash
  renderDashFlash();
}
renderDashboard();

// ── INIT ──────────────────────────────────────────────────────
setupNav();
renderHistPage();