import {teams,roles,goals,news,scenarios,cards,shocks,stages,result} from './engine.js';
import {firebaseConfig,theory} from './config.js';
import {QR} from './qr.js';
const $=s=>document.querySelector(s),app=$('#app'),params=new URLSearchParams(location.search),mode=['host','project'].includes(params.get('mode'))?params.get('mode'):'player';
let room=(params.get('room')||'').toUpperCase(),s,send,prev='',busy=false,proto={},phaseKey='',notice;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pick=(xs,fn)=>xs.map(fn).join(''),opt=(v,label)=>'<option value="'+esc(v)+'">'+esc(label)+'</option>';
const btn=(k,t,n='',primary=false)=>'<button data-k="'+k+'" data-n="'+esc(n)+'" class="'+(primary?'primary':'')+'">'+esc(t)+'</button>';
const field=(id,title,value='',area=false)=>'<label for="'+id+'">'+esc(title)+'</label>'+(area?'<textarea id="'+id+'" maxlength="600">'+esc(value)+'</textarea>':'<input id="'+id+'" value="'+esc(value)+'" maxlength="1000">');
const sel=(id,label,opts)=>'<label for="'+id+'">'+label+'</label><select id="'+id+'">'+opts+'</select>';
const section=(title,body)=>'<section class="box"><h3>'+esc(title)+'</h3>'+body+'</section>';
function say(t){$('#msg').textContent=t;clearTimeout(notice);notice=setTimeout(()=>$('#msg').textContent='',6000)}
const val=id=>$('#'+id)?.value||'',num=id=>Number(val(id));
const activeList=()=>s?.active?.length?s.active:[0,1,2,3];
function can(pref){if(!s?.me)return false;if(pref.includes(s.me.role))return true;const mates=s.roster.filter(x=>x.team===s.me.team);if(mates.some(x=>pref.includes(x.role)))return false;if(mates.some(x=>x.role===0))return s.me.role===0;return true}
const art='<figure><img src="./assets/terminal.webp" alt="Терминал электронной очереди с талоном А-024"></figure>';
function desktopWindow(title, body, cls='') {
  return `<section class="os-window ${cls}" aria-label="${esc(title)}">
    <div class="title-bar">
      <span class="window-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="window-title">${esc(title)}</span>
    </div>
    <div class="window-body">${body}</div>
  </section>`;
}

function landing(){
  app.className = 'login-desktop';
  app.innerHTML = desktopWindow('Вход в систему', `
    <p class="login-label">Практика по Agile и Scrum</p>
    <h1 class="login-heading">ОКНО <mark>№&nbsp;5</mark></h1>
    <p class="login-intro">Запустите онлайн-запись в МФЦ за два спринта.</p>
    <form id="enter" class="login-form">
      <label for="room">Код комнаты</label>
      <input class="room-code" id="room" maxlength="1000" placeholder="ABC123" autocapitalize="characters" spellcheck="false">
      <div class="login-actions">
        <button type="submit" class="primary">Войти в игру</button>
        <a class="btn" href="?mode=host">Пульт ведущего</a>
      </div>
    </form>`);
  $('#enter').onsubmit=e=>{e.preventDefault();const v=val('room').trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(v))return say('Введите шесть букв или цифр с проектора');location.search='?room='+v}}
function url(which,lan=false){const u=new URL(lan&&s?.lan?s.lan:location.href);u.search='';u.searchParams.set('room',room);if(which!=='player')u.searchParams.set('mode',which);return u.href}
const link=(u,t)=>'<a class="btn" target="_blank" rel="noopener" href="'+esc(u)+'">'+esc(t)+'</a>';
function qr(){const canvas=$('canvas');if(!canvas)return;let q=new QR(-1,1);q.addData(url('player',true));q.make();let n=q.getModuleCount(),z=5;canvas.width=canvas.height=(n+8)*z;let c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#112244';for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))c.fillRect((j+4)*z,(i+4)*z,z,z)}
const invitation=()=>'<canvas class="qr" aria-label="QR-код комнаты"></canvas><p>Код комнаты <b class="room-badge">'+room+'</b></p>';
const instructions=['Выберите стол и роль. В команде до пяти человек.','Смотрим теорию на проекторе. Ваше место за столом сохранено.','У вас восемь карт и шесть свободных очков. Сформулируйте цель первой версии.','Соберите версию, проведите минутный Daily и зафиксируйте результат.','Тестировщики проходят сценарий соседней команды. Остальные прогнозируют затруднения и обсуждают отзыв.','Прочитайте данные региона и отзыв. Договоритесь об одном изменении в работе команды.','Предлагайте обмен вслух. На телефонах передавайте по одной карте вслепую. Доступны две сделки и одна проверка.','Уточните цель, учтите форс-мажор и выберите, что отложить.','Доработайте сервис. Новые задачи должны уложиться в четыре очка.','Проверьте чужую версию по сценарию новой цели.','Владелец продукта передаёт голос команды.','Сопоставьте цели, отзывы и итоговые решения.','Что лично вы предложили и что изменилось для посетителя?'];

function renderSlide(idx){
  const slide=theory[idx]||theory[0];
  const pts='<div class="slide-grid'+(slide.points.length<=3?' single-col':'')+'">'+pick(slide.points,([k,v])=>'<div class="slide-point"><b>'+esc(k)+'</b><span>'+esc(v)+'</span></div>')+'</div>';
  const note=slide.note?'<div class="slide-note"><b>Главное:</b> '+esc(slide.note)+'</div>':'';
  const head='<p class="login-label">'+esc(slide.tag)+' · '+(idx+1)+' / '+theory.length+'</p><h1>'+esc(slide.title)+'</h1>'+(slide.lead?'<p class="slide-lead">'+esc(slide.lead)+'</p>':'');
  const body=slide.art?'<div class="hero"><div>'+head+pts+'</div>'+art+'</div>'+note:head+pts+note;
  return desktopWindow('Теория · слайд '+(idx+1)+' из '+theory.length,body,'slide-window');
}

function project(){
  if(s.preview&&s.phase<12)return '<div class=meta>Инструкция к следующему этапу</div><h1>'+stages[s.phase+1]+'</h1><p class=lead>'+instructions[s.phase+1]+'</p>';
  let p=s.phase,act=activeList();
  if(p===0)return '<div class="stage"><span class="meta">Окно № 5 · комната '+room+'</span><span class="timer"></span></div><h2>'+stages[0]+'</h2><p class="lead">'+instructions[0]+'</p><div class="join-board">'+desktopWindow('Вход участников',invitation()+'<p class="join-count">Подключились: <b>'+s.roster.length+'</b></p>','join-qr-window')+desktopWindow('Столы',pick(teams,(t,i)=>'<div class="card"><strong>'+t+'</strong><span>Стол '+t+'</span><b>'+s.roster.filter(x=>x.team===i).length+' / 5</b></div>'))+'</div>';
  if(p===1){let idx=Math.min(s.slide,theory.length-1);return '<div class="stage"><span class="meta">Окно № 5 · комната '+room+'</span><span class="timer"></span></div>'+renderSlide(idx)}
  return '<div class="stage"><span class="meta">Окно № 5 · комната '+room+'</span><span class="timer"></span></div><h2>'+stages[p]+'</h2><p class="lead">'+instructions[p]+'</p>'+(p===4?'<blockquote>'+scenarios[0]+'</blockquote>':'')+([3,4,8,9].includes(p)?'<div class="ticket">Готовность команд · '+act.filter(i=>(p===3||p===8?s.ready[i].v:s.ready[i].review)[p>=8?1:0]).length+' / '+act.length+'</div>':'')+(s.shown?'<blockquote>Команда '+teams[s.spot]+' · '+esc(s.shown)+'</blockquote>':'')+(s.final?standings():'')
}

function standings(){let act=activeList(),sorted=s.final.map((x,i)=>({...x,i})).filter(x=>act.includes(x.i)).sort((a,b)=>b.total-a.total);return section('Результаты команд',pick(sorted,(x,j)=>'<div class="card"><strong>'+teams[x.i]+'</strong><span>'+goals[x.goal]+'<br><small>Игра '+x.base+'/10 · голоса '+x.votes+' · доверие '+x.trust+'</small></span><b>'+x.total+'</b></div>'))+(s.spot>=0?section('Досье команды '+teams[s.spot],'<p>'+goals[s.final[s.spot].goal]+' · '+shocks[s.final[s.spot].shock]+'</p>Стартовая рука: '+names(s.final[s.spot].initial)+'<p>Первая версия: '+names(s.final[s.spot].versions[0])+'</p>Вторая версия: '+names(s.final[s.spot].versions[1])):'')}
const names=ids=>(ids||[]).map(i=>cards[i][0]).join(', ')||'Только базовые возможности';
function join(){return '<h2>Ваш стол</h2><p>Сядьте вместе с командой и выберите свободную роль.</p>'+field('name','Имя',s.me?.name||'')+sel('team','Команда',pick(teams,(t,i)=>opt(i,t+' · '+s.roster.filter(x=>x.team===i).length+'/5')))+sel('role','Роль','')+btn('join','Занять место','',true)}
function updateRoles(){let t=num('team');$('#role').innerHTML=pick(roles,(x,i)=>s.roster.some(m=>m.team===t&&m.role===i)&&!(s.me?.team===t&&s.me?.role===i)?'':opt(i,x))}
function build(){let g=s.group,p=s.phase,r=p>=7?1:0,editable=can([0,2])&&!g.v[r];
return section('Версия '+(r+1),'<p>Обязательные задачи оплачены · вход через Госуслуги (2), согласие (1), региональный отчёт (1).</p>'+(r?'<p>Уже работает: '+names(g.v[0])+'</p>':'')+(editable?field('aim','Цель спринта',g.aim[r])+pick(g.hand.filter(c=>!(g.v[0]||[]).includes(c)),c=>'<label class="card"><input type="checkbox" name="task" value="'+c+'" '+(g.draft[r].includes(c)?'checked':'')+'><span>'+cards[c][0]+'</span><small>'+cards[c][1]+' оч.</small></label>')+'<p class="choice-summary" id="budget"></p>'+(r?field('why','Что откладываем и почему?',g.why,true):'')+'<div class="actions">'+btn('draft','Сохранить выбор')+([3,8].includes(p)?btn('fix','Зафиксировать версию','',true):'')+'</div>':'<p>'+esc(g.aim[r])+'</p><p>'+names(g.v[r]||g.draft[r])+'</p><small>'+ (g.v[r]?'✓ Версия зафиксирована':'Выбор сохраняет сборщик или владелец продукта')+'</small>'+(g.v[r]&&[3,8].includes(p)&&can([0,2])?'<div class="actions">'+btn('unfix','Изменить версию')+'</div>':'')))}
function refreshSummaries() {
  if ($('#budget')) {
    const ids = [...document.querySelectorAll('[name=task]:checked')].map(el => +el.value);
    const cost = ids.reduce((sum, id) => sum + cards[id][1], 0);
    $('#budget').textContent = (val('aim').trim() || 'Цель пока не указана') + ' · ' + names(ids)
      + ' · ' + cost + ' из ' + (s.phase >= 7 ? 4 : 6) + ' очков';
  }
  if ($('#vote-choice')) $('#vote-choice').textContent = 'Выбираете: Команда ' + teams[num('vote')];
  if ($('#review-choice')) $('#review-choice').textContent = 'Оценка ' + val('rating') + ' из 5 · Обходов: '
    + val('bypass') + ' · ' + (val('note').trim() || 'Отзыв пока не заполнен');
  for (const status of document.querySelectorAll('[data-saved-field]')) {
    const input = document.getElementById(status.dataset.savedField);
    status.hidden = !input.defaultValue || input.value.trim() !== input.defaultValue;
  }
}
function savedAnswer(id,label,value,action) {
  return field(id,label,value,true) + '<p class="answer-status" data-saved-field="'+id+'">✓ Ответ сохранён</p>' + btn(id,action);
}
function voteView(partners) {
  if (!partners.length) return '<p>Нет других команд для голосования.</p>';
  if (s.group.vote >= 0) return '<p class="answer-status">✓ Голос отдан за команду '+teams[s.group.vote]+'</p>'+btn('unvote','Изменить голос');
  return sel('vote','Кому отдаёте голос?',pick(partners,i=>opt(i,teams[i])))
    + '<p class="choice-summary" id="vote-choice"></p>'+btn('vote','Зафиксировать голос','',true);
}

function exchange(){let g=s.group,partners=activeList().filter(i=>i!==s.me.team);return section('Биржа · '+g.trades+' / 2 сделок','<p>Карты первой версии остаются в сервисе. До подтверждения видна только команда партнёра.</p>'+(!partners.length?'<p>Нет других активных команд для обмена.</p>':can([3])?sel('give','Какую карту отдаём?',pick(g.hand.filter(c=>!g.v[0].includes(c)),c=>opt(c,cards[c][0])))+sel('partner','Кому предлагаем?',pick(partners,i=>opt(i,teams[i])))+btn('offer','Предложить обмен')+pick(s.incoming,i=>btn('accept','Принять обмен от '+teams[i],i)):'Переговорщик фиксирует сделку на своём телефоне.'))}
function player(){
  if(!s.me)return s.phase<=1?join():'<h2>Составы уже закрыты</h2><p>Вернитесь в браузер, где вы выбрали роль.</p>';
  let m=s.me,g=s.group,p=s.phase,partners=activeList().filter(i=>i!==m.team),slide=theory[Math.min(s.slide,theory.length-1)];
  let note=p===0?'Место сохранено. Ждём остальных участников и старт теории.':p===1?'Сейчас на проекторе: слайд '+(Math.min(s.slide,theory.length-1)+1)+' / '+theory.length+' — '+slide.title+'.':instructions[p];
  return '<div class="stage"><b>Стол '+teams[m.team]+' · '+esc(m.name)+'</b><span class="timer"></span></div><div class="meta">'+roles[m.role]+'</div><h2>'+stages[p]+'</h2><p>'+esc(note)+'</p>'+(p<=1?'<details><summary>Изменить место</summary>'+join()+'</details>':'')+(p>=5?'<div class="ticket"><b>'+goals[g.goal]+'</b><br>'+news[g.goal]+(p>=7?'<br>Форс-мажор · '+shocks[g.shock]+' (2 очка)':'')+'</div>':'')+([2,3,7,8].includes(p)?build():'')+([7,8].includes(p)?section('Мой вклад',savedAnswer('idea','Какое решение предлагаете и почему?',m.idea,'Сохранить предложение')):'')+(s.test?testView():'')+(p>=4&&g.reviews[0]?section('Отзыв о первой версии',esc(g.reviews[0].note)):'')+(p===5?(can([1])?savedAnswer('retro','Что изменим в работе команды?',g.retro,'Сохранить ретроспективу'):esc(g.retro)):'')+(p===6?exchange():'')+(p===10&&can([0])?voteView(partners):'')+(p>=11?standings():'')+(p===12?section('Личная карточка',savedAnswer('reflection','Что вы сделали в своей роли? Что изменили бы?',m.reflection,'Сохранить ответ')):'')+(p>=2?'<details><summary>Наша рука и каталог</summary><p>'+names(g.hand)+'</p>'+pick(cards,(c,i)=>'<div class="card">'+c[0]+'<small>'+c[1]+' оч. · '+(i<3?'универсальная':goals[Math.floor((i-3)/3)])+'</small></div>')+'</details>':'')
}

const appTabs = {home:'Главная', booking:'Запись', ticket:'Талон', helpTab:'Помощь'};
const paths = {
  home:'M3 10l9-7 9 7v10h-6v-7H9v7H3z', booking:'M3 6h18v15H3z M7 3v6m10-6v6M3 11h18',
  ticket:'M3 6h18v4a2 2 0 000 4v4H3v-4a2 2 0 000-4z M15 8v2m0 2v2m0 2v1',
  helpTab:'M4 4h16v13H9l-5 4z M9 9a3 3 0 015 1c-1 1-2 1-2 3m0 1v1',
  docs:'M5 3h10l4 4v14H5z M8 11h8m-8 4h6', phone:'M7 3l3 5-3 2c2 4 3 5 7 7l2-3 5 3c-1 7-7 5-12 1S0 6 7 3z',
  family:'M8 12a4 4 0 100-8 4 4 0 000 8z M2 21v-2a6 6 0 0112 0v2m4-11v8m-4-4h8',
  bell:'M5 17h14l-2-3V9a5 5 0 00-10 0v5z M10 20q2 3 4 0',
  help:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15',
  signal:'M3 19v-3m5 3v-7m5 7V8m5 11V4', battery:'M2 7h17v10H2z M22 10v4 M5 10h10v4H5z'
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
function simButton(action,html,cls='',attrs='') {
  return '<button type="button" class="'+cls+'" data-k="sim" data-n="'+action+'" '+attrs+'>'+html+'</button>';
}
function scenarioPassed(id,q) {
  return !![q.book, q.book&&(q.docs||q.pre||q.help), q.move, q.phone||q.family, q.double&&q.book&&q.arrive][id];
}
function usePrototype(action) {
  const q=proto, has=id=>s.test.cards.includes(id);
  if (Object.hasOwn(appTabs,action)) { q.tab=action; return; }
  switch(action) {
    case 'near': q.branch='Восточное'; q.slot='18:30'; q.tab='booking'; break;
    case 'east': case 'central':
      q.branch=action==='east'?'Восточное':'Центральное'; q.slot=''; break;
    case 'slot': q.branch ||= 'Центральное'; q.slot=q.branch==='Восточное'?'18:30':'16:30'; break;
    case 'book': case 'phone':
      if(action==='phone'){q.phone=true;q.branch='Восточное';q.slot='18:30';}
      q.visit={branch:q.branch, time:q.slot};
      q.book=q.branch==='Восточное'; q.tab='ticket';break;
    case 'move': q.move=true;q.visit.time='19:00';break;
    case 'documents':
      q.panel=q.tab==='helpTab'&&q.panel==='documents'?'':'documents';q.tab='helpTab';
      if(q.panel){if(has(3))q.docs=true;if(has(4))q.pre=true;}break;
    case 'help': case 'faq':
      q.panel=q.tab==='helpTab'&&q.panel===action?'':action;q.tab='helpTab';if(q.panel)q[action]=true;break;
    case 'family': q.family=true;q.tab='booking';break;
    case 'bell': q.remind=true;q.tab=q.visit?'ticket':'booking';break;
    case 'large': case 'passport': case 'income': case 'double': q[action]=!q[action];break;
    case 'arrive': case 'wait': case 'remind': q[action]=true;break;
    default: if(/^rate[1-5]$/.test(action))q.rate=Number(action.slice(-1));
  }
}
function visitHome(q,has) {
  const near=has(1);
  const banner=simButton(near?'near':'booking','<span><small>Запись в МФЦ</small><b>'+(near?'Ближайшее окно':'Онлайн-запись на приём')+'</b>'+(near?'<span>Восточное, завтра 18:30</span>':'')+'</span><i>›</i>','ios-banner');
  const tiles=[[has(3)||has(4),'documents','docs','Документы'],[has(5),'help','help','Справочник'],[has(10),'phone','phone','Позвонить оператору'],[has(11),'family','family','Записать близкого'],[has(14),'faq','helpTab','Частые вопросы']];
  const shortcuts=tiles.filter(([show])=>show).map(([,action,glyph,title])=>simButton(action,'<i>'+icon(glyph)+'</i>'+title,'ios-tile')).join('');
  const steps=[[q.branch,'Выбрано отделение'],[q.visit,'Запись подтверждена']];
  if(has(3)||has(4))steps.push([q.passport&&q.income,'Документы проверены']);
  return banner+(shortcuts?'<div class="ios-tiles">'+shortcuts+'</div>':'')+'<h4>Статус визита</h4><ul class="ios-list">'+steps.map(([ok,title])=>'<li><i class="ios-check">'+(ok?'✓':'')+'</i>'+title+'</li>').join('')+'</ul>';
}
function bookingView(q,has) {
  const branch=q.branch||(has(0)?'':'Центральное');
  const chip=(action,title,on)=>simButton(action,title,'ios-chip','aria-pressed="'+!!on+'"');
  return '<h4>'+(has(0)?'Отделения по услуге':'Общее расписание')+'</h4><div class="ios-panel"><b>Отделение</b><div class="ios-chips">'
    +chip('central','Центральное',branch==='Центральное')+chip('east','Восточное',branch==='Восточное')+'</div>'
    +(branch?'<b>Свободное время · завтра</b><div class="ios-chips">'+chip('slot',branch==='Восточное'?'18:30':'16:30',q.slot)+'</div>':'')
    +(has(12)?chip('double','Добавить вторую услугу к визиту',q.double):'')
    +(has(11)?chip('family',q.family?'Запись для родственника':'Записать родственника',q.family):'')
    +simButton('book','Подтвердить запись','ios-primary',q.slot?'':'disabled')+'</div>';
}
function ticketView(q,has) {
  if(!q.visit)return '<div class="ios-panel"><h4>У вас пока нет талона</h4>'+simButton('booking','Перейти к записи','ios-primary')+'</div>';
  const rows=[[7,'move','Перенести на 19:00','Перенесено на 19:00'],[6,'remind','Включить напоминание','Напоминание включено'],[8,'wait','Встать в лист ожидания','Вы в листе ожидания'],[13,'arrive','Я на месте · отметить прибытие','Прибытие отмечено']];
  const actions=rows.filter(([id])=>has(id)).map(([,act,title,done])=>simButton(act,q[act]?'✓ '+done:title,'ios-row')).join('');
  const stars=has(2)?'<div class="ios-panel"><b>Оценить обслуживание</b><div class="ios-stars">'+[1,2,3,4,5].map(n=>simButton('rate'+n,n<=q.rate?'★':'☆','','aria-label="Оценка '+n+' из 5" aria-pressed="'+(n===q.rate)+'"')).join('')+'</div></div>':'';
  return '<div class="ios-pass"><small>Электронный талон</small><strong>А-024</strong><b>'+esc(q.visit.branch)+' · '+esc(q.visit.time)+'</b><span>Субсидия ЖКУ</span></div>'+actions+stars;
}
function helpView(q,has) {
  const panel=(action,title,body,key=action)=>simButton(action,title+' <span>⌄</span>','ios-row','aria-expanded="'+(q.panel===key)+'"')+(q.panel===key?'<div class="ios-panel">'+body+'</div>':'');
  const documentCheck=(key,title)=>simButton(key,(q[key]?'✓ ':'○ ')+title,'ios-row','aria-pressed="'+!!q[key]+'"');
  const sections=[
    (has(3)||has(4))&&panel('documents','Документы к приёму','<p>Одного паспорта недостаточно. Возьмите также справку о доходах.</p>'+documentCheck('passport','Паспорт')+documentCheck('income','Справка о доходах')),
    has(5)&&panel('help','Справочник услуг','Для субсидии ЖКУ понадобятся паспорт и справка о доходах.'),
    has(14)&&panel('faq','Частые вопросы','Как пройти на приём? Получите талон и дождитесь номера окна на табло.'),
    has(10)&&simButton('phone','Позвонить оператору и записаться','ios-row')
  ].filter(Boolean);
  return '<h4>Помощь</h4>'+(sections.join('')||'<p class="ios-panel">Команда не добавила раздел помощи и подсказки по документам</p>');
}
function phoneView(q,has) {
  const tab=q.tab||'home';
  const screens={home:visitHome,booking:bookingView,ticket:ticketView,helpTab:helpView};
  const nav=Object.entries(appTabs).map(([key,title])=>simButton(key,icon(key)+'<span>'+title+'</span>','ios-tab','aria-current="'+(tab===key?'page':'false')+'"')).join('');
  return '<div class="ios-phone'+(q.large?' ios-large':'')+'"><div class="ios-status"><b>9:41</b><span>'+icon('signal')+icon('battery')+'</span></div>'
    +'<div class="ios-head"><div><small>МФЦ Онлайн</small><h3>Субсидия ЖКУ</h3></div><div class="ios-tools">'
    +(has(9)?simButton('large','Аа','ios-tool','aria-label="Крупный шрифт" aria-pressed="'+!!q.large+'"'):'')
    +(has(6)?simButton('bell',icon('bell'),'ios-tool ios-bell','aria-label="Включить напоминание о записи"'):'')+'</div></div>'
    +'<div class="ios-content">'+screens[tab](q,has)+'</div><nav class="ios-nav" aria-label="Разделы МФЦ Онлайн">'+nav+'</nav></div>';
}
function testView(){
  const t=s.test, title='Проверка команды '+teams[t.team];
  if(t.done){
    const review=t.review;
    return section(title,'<p class="answer-status">✓ Отзыв зафиксирован</p><p>Оценка '+review.rating+' из 5 · Сценарий '+(review.passed?'пройден':'не пройден')+' · Обходов: '+review.bypass+'</p><p>'+esc(review.note)+'</p>'+btn('unreview','Изменить отзыв'));
  }
  const draft=t.draft || {};
  const passed=scenarioPassed(t.scenario,proto);
  const options=(values,value)=>pick(values,n=>'<option value="'+n+'"'+(n===value?' selected':'')+'>'+n+'</option>');
  return section(title,'<div class="review-task" id="passed" data-ok="'+passed+'" role="status">'+(passed?'✓ Сценарий пройден — оцените сервис и отправьте отзыв ниже':'<b>Задание посетителя</b>'+esc(scenarios[t.scenario]))+'</div>'
    +phoneView(proto,id=>t.cards.includes(id))+field('note','Что получилось и где вы застряли?',draft.note,true)
    +sel('rating','Оценка удобства',options([1,2,3,4,5],draft.rating))+sel('bypass','Сколько трудностей пришлось обойти?',options([0,1,2,3],draft.bypass))
    +'<p class="choice-summary" id="review-choice"></p>'+btn('review','Зафиксировать отзыв','',true));
}
function prototypeKey(test) {
  return ['okno5-review',room,test.team,test.scenario,test.cards.join('-')].join(':');
}
function restoreTest(test) {
  const prior=test?.review||test?.draft;
  if(!prior)return {};
  try {
    const snapshot=JSON.parse(sessionStorage.getItem(prototypeKey(test)));
    if(snapshot && scenarioPassed(test.scenario,snapshot)===prior.passed)return snapshot;
  } catch { /* Storage may be unavailable in a private browser. */ }
  if(!prior?.passed)return {};
  // Older clients and bots submit the scenario result without a local visit history.
  const docFlag=test.cards.includes(4)?'pre':test.cards.includes(5)?'help':'docs';
  const flags=[{book:true},{book:true,[docFlag]:true},{move:true},
    {[test.cards.includes(11)?'family':'phone']:true},{double:true,book:true,arrive:true}][test.scenario];
  if(flags.family)return flags;
  return {...flags,branch:'Восточное',slot:'18:30',visit:{branch:'Восточное',time:flags.move?'19:00':'18:30'}};
}

function host(){
  let a=s.admin,p=s.phase,act=activeList(),idx=Math.min(s.slide,theory.length-1),slide=theory[idx];
  const grades=Object.entries(a.members).map(([id,m])=>'<details><summary>'+esc(m.name)+' · '+teams[m.team]+' · '+roles[m.role]+'</summary><p>Предложение: '+esc(m.idea)+'</p><p>Рефлексия: '+esc(m.reflection)+'</p>'+pick(['Работа в роли','Смена приоритетов','Учёт ограничений','Обсуждение'],(x,i)=>sel('g'+id+i,x,pick(Array.from({length:[4,4,3,3][i]},(_,k)=>k),n=>'<option '+(a.grades[id]?.[i]===n?'selected':'')+'>'+n+'</option>')))+btn('grade','Записать оценку',id)+'</details>').join('');
  const slideBox=section('Слайд '+(idx+1)+' / '+theory.length+' · '+slide.tag,'<p><b>'+esc(slide.title)+'</b></p><p class="muted">'+esc(slide.note)+'</p><div class="actions">'+btn('slide','← Назад',Math.max(0,idx-1))+btn('slide','Дальше →',Math.min(theory.length-1,idx+1))+'<span class="slide-pills">'+pick(theory,(_,i)=>'<button data-k="slide" data-n="'+i+'" class="slide-pill'+(i===idx?' is-active':'')+'">'+(i+1)+'</button>')+'</span></div>');
  return '<div class="stage"><span class="meta">Пульт · комната '+room+'</span><span class="timer"></span></div><h2>'+stages[p]+'</h2><div class="actions">'+link(url('project'),'Открыть проектор ↗')+btn('pause',s.pausedAt?'Продолжить таймер':'Пауза')+btn('reset','Сбросить таймер')+(p>0?btn('phase','← Предыдущий этап',p-1):'')+(p<12?btn('preview',s.preview?'Вернуть текущий слайд':'Показать инструкцию следующего этапа'):'')+(p<12?btn('phase','Начать этап «'+stages[p+1]+'»',p+1,true):'')+'</div>'+(p===1?slideBox:'')+'<div class="grid">'+section('Вход с телефона',invitation()+link(url('player',true),'Открыть вход ↗'))+section('Команды · '+s.roster.length+' / 20',pick(a.groups,(g,i)=>'<details><summary>Стол '+teams[i]+' · '+s.roster.filter(x=>x.team===i).length+'/5</summary><p>'+Object.values(a.members).filter(m=>m.team===i).map(m=>esc(m.name)+' · '+roles[m.role]).join('<br>')+'</p><p>Рука: '+names(g.hand)+'</p><p>'+goals[g.goal]+' · '+shocks[g.shock]+'</p><p>Версии: '+g.v.map(v=>v?names(v):'ожидается').join(' / ')+'</p><p>'+g.reviews.filter(Boolean).map(v=>esc(v.note)).join('<br>')+'</p>'+btn('spot','Показать отзыв / результат',i)+'</details>'))+'</div>'+(p===6&&act.length>1?section('Жетон проверки',sel('from','Кто проверяет?',pick(act,i=>opt(i,teams[i])))+sel('to','Кого проверяют?',pick(act,i=>opt(i,teams[i])))+field('claim','Конкретное утверждение')+btn('check','Ложь подтверждена',1)+btn('check','Утверждение не опровергнуто',0)):'')+section('Личные оценки · до 10 баллов',grades+btn('csv','Скачать ведомость CSV'))
}

function render(next,force=false){let serialized=JSON.stringify(next);if(!force&&serialized===prev)return;prev=serialized;let same=phaseKey===next.phase+'-'+!!next.me, saved={},opened=[],checked=same?[...document.querySelectorAll('[name=task][data-edited]')].map(el=>[el.value,el.checked]):[];if(same){document.querySelectorAll('input,textarea,select').forEach(x=>{if(x.id&&x.dataset.edited)saved[x.id]=x.value});document.querySelectorAll('details[open] summary').forEach(x=>opened.push(x.textContent))}
let active=document.activeElement?.id;phaseKey=next.phase+'-'+!!next.me;if(s?.phase!==next.phase||s?.test?.team!==next.test?.team||(s?.test?.done&&!next.test?.done))proto=restoreTest(next.test);s=next;app.className=mode==='project'?'project':'';if($('#badge'))$('#badge').textContent='Комната '+room;app.innerHTML=mode==='host'?host():mode==='project'?project():player();if($('#role')){if(s.me)$('#team').value=s.me.team;updateRoles();if(s.me)$('#role').value=s.me.role}
for(let [id,v] of Object.entries(saved)){let el=document.getElementById(id);if(el){el.value=v;el.dataset.edited='1';if(id==='team')updateRoles()}}
for(const [value,on] of checked){let el=document.querySelector('[name=task][value='+String.fromCharCode(34)+value+String.fromCharCode(34)+']');if(el){el.checked=on;el.dataset.edited='1'}}document.querySelectorAll('details summary').forEach(x=>{if(opened.includes(x.textContent))x.parentNode.open=true});if(active)document.getElementById(active)?.focus({preventScroll:true});refreshSummaries();qr();clock()}
function clock(){let el=$('.timer');if(!el||!s)return;let now=s.pausedAt||Date.now(),sec=Math.max(0,Math.floor((now-(s.started||now))/1000));el.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}setInterval(clock,1000);
app.oninput=e=>{e.target.dataset.edited='1';if(e.target.id==='team')updateRoles();refreshSummaries()};
app.onclick=async e=>{let b=e.target.closest('button[data-k]');if(!b||busy)return;let k=b.dataset.k,n=b.dataset.n,a={k,n:+n,phase:s?.phase};
if(k==='phase'&&+n<s.phase&&!confirm('Вернуться на предыдущий этап?'))return;
if(k==='sim'){usePrototype(n);render(s,true);return}
if(k==='csv'){const quote=x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';let rows=[['Имя','Стол','Роль','Работа в роли','Приоритеты','Ограничения','Обсуждение','Итого','Предложение','Рефлексия'],...Object.entries(s.admin.members).map(([id,m])=>{let a=s.admin.grades[id];return [m.name,teams[m.team],roles[m.role],...(a||['','','','']),a?a.reduce((t,n)=>t+n,0):'',m.idea,m.reflection]})];let u=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));let l=document.createElement('a');l.href=u;l.download='Окно-5-оценки.csv';l.click();setTimeout(()=>URL.revokeObjectURL(u),5000);return}
if(k==='join'&&!val('role')){say('За этим столом все роли заняты');return}if(k==='join')Object.assign(a,{name:val('name'),role:num('role'),team:num('team')});
if(k==='draft'||k==='fix')Object.assign(a,{ids:[...document.querySelectorAll('[name=task]:checked')].map(x=>+x.value),aim:val('aim'),why:val('why')});
if(k==='review'){
  Object.assign(a,{passed:scenarioPassed(s.test.scenario,proto),note:val('note'),rating:num('rating'),bypass:num('bypass')});
  try { sessionStorage.setItem(prototypeKey(s.test),JSON.stringify(proto)); } catch { /* The review can still be submitted. */ }
}
if(['retro','reflection','idea'].includes(k))a.note=val(k);
if(k==='offer'||k==='accept')Object.assign(a,{card:num('give'),from:+n,to:num('partner')});
if(k==='vote')a.to=num('vote');if(k==='check')Object.assign(a,{from:num('from'),to:num('to'),claim:val('claim'),truth:+n===1});
if(k==='grade')Object.assign(a,{who:n,scores:[0,1,2,3].map(i=>num('g'+n+i))});
busy=true;try{await send(a);say('Сохранено')}catch(err){say(err.message)}finally{busy=false}};
async function start(){if(!room&&mode==='host'){room=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');history.replaceState(null,'',url('host'))}if(!room)return landing();if(!/^[A-Z0-9]{6}$/.test(room))throw Error('Неверный код комнаты');
if(firebaseConfig){const {connect}=await import('./cloud.js');send=await connect(firebaseConfig,mode,room,render);return}
let api='./api?room='+room+'&mode='+mode;async function request(action){let res=await fetch(api,action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)}:{});if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Для GitHub Pages подключите Firebase в config.js. Локально откройте сайт через npm start.');let data=await res.json();if(data.error)throw Error(data.error);render(data)}
send=request;await request();let polling=false;setInterval(async()=>{if(polling||busy)return;polling=true;try{await request()}catch(e){say(e.message)}finally{polling=false}},1100)}
start().catch(e=>{app.innerHTML='<h2>Подключение к комнате</h2><p>'+esc(e.message)+'</p>'+link('./','На главную')});
