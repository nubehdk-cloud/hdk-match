import {loadAppData} from './app-data.js';
import {isPast,nextUpdate} from './schedule.js';
const STORAGE_KEY='hdk-match-no-convocados-v1';
function readOmissions(){try{const x=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');return new Set(Array.isArray(x)?x.filter(v=>typeof v==='string'):[])}catch{return new Set()}}
const omissions=readOmissions();
function saveOmissions(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify([...omissions]));return true}catch{window.alert('No se pudo guardar la selección en este navegador.');return false}}
const omissionKey=(id,person)=>JSON.stringify([id,person]);
const fixturePart=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
const fixtureKey=(g,p)=>g.sourceId&&g.round&&g.home&&g.away?JSON.stringify(['fixture-26-27',fixturePart(g.sourceId),fixturePart(g.round),fixturePart(g.home),fixturePart(g.away),p]):null;
const keysFor=(g,p)=>[omissionKey(g.id,p),fixtureKey(g,p)].filter(Boolean);
const isOmitted=(g,p)=>keysFor(g,p).some(k=>omissions.has(k));
function migrateOmissions(games){let changed=false;for(const g of games||[])for(const p of g.players||[])if(isOmitted(g,p))for(const k of keysFor(g,p))if(!omissions.has(k)){omissions.add(k);changed=true;}if(changed)saveOmissions();}
const availablePlayers=g=>(g.players||[]).filter(p=>!isOmitted(g,p));
const state={person:'all',sport:'all',place:'all',data:null};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>String(s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const pumas=g=>g.sport==='line'&&g.players?.includes('gaston')&&String(g.sourceId||'').endsWith('_pumas');
const rozas=g=>g.sport==='line'&&g.players?.includes('andres')&&g.official;
const isHome=g=>g.place?g.place==='home':pumas(g)?norm(g.home).includes('PUMAS'):g.sport==='ice'?['LA NEVERA','MAJADAHONDA'].some(x=>norm(g.home).includes(x)):norm(g.home).includes('LAS ROZAS');
const fmt=d=>new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',weekday:'short',day:'numeric',month:'short'}).format(new Date(`${d}T12:00:00Z`));
const stamp=d=>d?new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(d)):'Sin fecha registrada';
const whenText=g=>!g.date?'Fecha y hora pendientes':g.endDate?`${fmt(g.date)} – ${fmt(g.endDate)}${g.time?` · ${g.time}`:''}`:g.time?`${fmt(g.date)} · ${g.time}${g.endTime?`–${g.endTime}`:''}`:`${fmt(g.date)} · Hora pendiente`;
const playerName=p=>p==='gaston'?'Gastón':'Andrés';
const names=g=>availablePlayers(g).map(playerName).join(' + ')||'Sin convocados';
const playerButtons=(g,removed=false)=>{
 if(g.special||!g.official)return '';
 const players=removed?(g.players||[]).filter(p=>isOmitted(g,p)):availablePlayers(g);
 return players.map(p=>`<button class="convocation-btn ${removed?'restore-btn':'remove-btn'}" data-action="${removed?'restore':'remove'}" data-game="${esc(g.id)}" data-player="${esc(p)}" type="button">${removed?'↩ Recuperar':'✕ No convocado'}${g.players.length>1?' · '+playerName(p):''}</button>`).join('');
};
const icon=g=>g.sport==='ice'?'🧊':'🛼';
const matchesFilters=g=>!isPast(g)&&(state.sport==='all'||g.sport===state.sport)&&(state.place==='all'||(state.place==='home'?isHome(g):!isHome(g)));
const filtered=()=>[...(state.data?.games||[])].filter(g=>matchesFilters(g)&&(state.person==='all'?g.special||availablePlayers(g).length>0:g.players?.includes(state.person)&&(g.special||availablePlayers(g).includes(state.person)))).sort((a,b)=>`${a.date||'9999'}T${a.time||'23:59'}`.localeCompare(`${b.date||'9999'}T${b.time||'23:59'}`));
function card(g){
  const matchup=g.special&&!g.home&&!g.away?`<div class="teams" style="grid-template-columns:1fr"><div style="text-align:center">${esc(g.title||g.competition)}</div></div>`:`<div class="teams"><div class="h">${esc(g.home)}</div><div class="dash">—</div><div>${esc(g.away)}</div></div>`;
  const excluded=(g.players||[]).filter(p=>isOmitted(g,p)).map(playerName);
  const note=[g.requiresCallup?'Sujeto a convocatoria.':'',g.note||'',excluded.length?'No convocado: '+excluded.join(' y ')+'.':''].filter(Boolean).join(' ');
  return `<article class="card${pumas(g)?' pumas':rozas(g)?' rozas':g.sport==='ice'?' hielo':''}"><div class="meta"><div><div class="tags">${g.special?'📅 Evento':icon(g)} ${esc(g.competition)} · ${esc(names(g))}${g.round?` · ${esc(g.round)}`:''}</div><div class="when">${esc(whenText(g))}</div></div><div class="where">${isHome(g)?'CASA':'FUERA'}</div></div>${matchup}${g.venue?`<div class="venue">📍 ${esc(g.venue)}</div>`:''}${note?`<div class="note">${esc(note)}</div>`:''}${playerButtons(g)?`<div class="convocation-actions">${playerButtons(g)}</div>`:''}</article>`;
}
function render(){
  if(!state.data)return;
  const list=filtered(),dated=list.filter(g=>g.date),pending=list.filter(g=>!g.date),first=dated[0];
  const officialWarning=state.data.officialStatus?.ok===false?'<div class="error">No se pudo cargar la actualización guardada de partidos. Pulsa Recargar datos.</div>':'';
  const calendarWarning=state.data.calendarStatus?.ok===false?'<div class="error">No se pudieron cargar AROK y las tecnificaciones. Pulsa Recargar datos.</div>':'';
  const next=first?`<section class="next"><div class="eyebrow">${first.special?'Siguiente evento':'Siguiente partido oficial'}</div><div class="nextline"><div class="nextmatch">${icon(first)} ${esc(first.special&&!first.home&&!first.away?first.title||first.competition:`${first.home} — ${first.away}`)}</div><div class="nextwhen">${esc(whenText(first))}</div></div></section>`:'';
  const cards=dated.length?`<div class="list">${dated.map(card).join('')}</div>`:'<div class="empty">No hay partidos ni eventos próximos con estos filtros.</div>';
  const pendingCards=pending.length?`<h2 class="pending-title">Partidos con fecha pendiente</h2><div class="list">${pending.map(card).join('')}</div>`:'';
  const removed=[...(state.data.games||[])].filter(g=>!g.special&&g.official&&matchesFilters(g)&&(state.person==='all'?(g.players||[]).some(p=>isOmitted(g,p)):g.players?.includes(state.person)&&isOmitted(g,state.person)));
  const removedHTML=removed.length?`<details class="removed-section"><summary>No convocados (${removed.length} partidos) · recuperar</summary><div class="list">${removed.map(g=>`<article class="card"><div class="tags">${esc(g.competition)} · ${esc(whenText(g))}</div><div class="teams"><div class="h">${esc(g.home)}</div><div class="dash">—</div><div>${esc(g.away)}</div></div><div class="convocation-actions">${playerButtons(g,true)}</div></article>`).join('')}</div></details>`:'';
  const statuses=(state.data.status||[]).map(s=>`<div class="statusrow"><span>${esc(s.label)}</span><span>${esc(stamp(s.lastSuccessAt))}</span></div>`).join('');
  $('#app').innerHTML=`<section class="schedule" aria-label="Actualización semanal"><strong>Actualización semanal · jueves a las 12:00</strong><div>Próxima: ${esc(fmt(nextUpdate().slice(0,10)))} · 12:00</div><div class="sub">Abrir o recargar la app no consulta las federaciones.</div><div class="actions"><button class="linkbtn" id="reload">Recargar datos</button></div></section>${officialWarning}${calendarWarning}${next}${cards}${pendingCards}${removedHTML}<details open><summary>Última actualización por fuente</summary>${statuses}<div class="foot">AROK y tecnificaciones se conservan desde Google Calendar.</div></details>`;
  $('#reload').addEventListener('click',load);
  $$('#app [data-action][data-game][data-player]').forEach(button=>button.addEventListener('click',()=>{
    const game=(state.data?.games||[]).find(g=>g.id===button.dataset.game),person=button.dataset.player;
    if(!game||!game.official||!game.players?.includes(person))return;
    const keys=keysFor(game,person),before=new Set(omissions),removing=button.dataset.action==='remove';
    if(removing){
      if(!window.confirm(`¿Confirmas que ${playerName(person)} NO jugará ${game.home} – ${game.away} (${whenText(game)})?\n\nSe ocultará de su agenda. Podrás recuperarlo en «No convocados».`))return;
      for(const key of keys)omissions.add(key);
    }else for(const key of keys)omissions.delete(key);
    if(!saveOmissions()){omissions.clear();for(const key of before)omissions.add(key);return;}
    render();
  }));
}
let activeLoad=null;
function load(){
  if(activeLoad)return activeLoad;
  $('#app').innerHTML='<div class="loading">Cargando la última actualización…</div>';
  activeLoad=loadAppData().then(data=>{state.data=data;migrateOmissions(data.games);render()}).catch(()=>{
    $('#app').innerHTML='<div class="error">No se pudo cargar HDK Match.<div class="actions"><button class="linkbtn" id="retry">Volver a cargar</button></div></div>';
    $('#retry').addEventListener('click',load);
  }).finally(()=>{activeLoad=null});
  return activeLoad;
}
function bind(group,key,attr){$$(group+' .chip').forEach(b=>b.addEventListener('click',()=>{state[key]=b.dataset[attr];$$(group+' .chip').forEach(x=>x.classList.toggle('active',x===b));render()}))}
bind('#people','person','person');bind('#sports','sport','sport');bind('#place','place','place');
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').then(reg=>reg.update()).catch(()=>{});
load();
