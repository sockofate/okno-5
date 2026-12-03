import {free,teams,roles,goals,news,scenarios,cards,shocks,stages,mins,tableName} from './engine.js';
import {firebaseConfig,theory,roleNotes} from './config.js';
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
const activeList=()=>s?.active||[];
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
function qr(){const canvas=$('canvas.qr');if(!canvas)return;let q=new QR(-1,1);q.addData(url('player',true));q.make();let n=q.getModuleCount(),z=5;canvas.width=canvas.height=(n+8)*z;let c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#112244';for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))c.fillRect((j+4)*z,(i+4)*z,z,z)}
const invitation=()=>'<canvas class="qr" aria-label="QR-код комнаты"></canvas><p>Код комнаты <b class="room-badge">'+room+'</b></p>';
const instructions=['Смотрим теорию на проекторе.','Выберите стол и роль. В команде до пяти человек.','У вас восемь карт и шесть свободных очков. Сформулируйте цель первой версии.','Соберите версию, проведите минутный Daily и зафиксируйте результат.','Тестировщики проходят сценарий соседней команды. Остальные прогнозируют затруднения и обсуждают отзыв.','Прочитайте данные региона и отзыв. Договоритесь об одном изменении в работе команды.','Предлагайте обмен вслух. На телефонах передавайте по одной карте вслепую. Доступны две сделки и одна проверка.','Уточните цель, учтите форс-мажор и выберите, что отложить.','Доработайте сервис. Новые задачи должны уложиться в четыре очка.','Проверьте чужую версию по сценарию новой цели.','Scrum-мастер передаёт голос команды.','Сопоставьте цели, отзывы и итоговые решения.','Что лично вы предложили и что изменилось для посетителя?'];

function renderSlide(idx){
  const slide=theory[idx]||theory[0];
  const pts='<div class="slide-grid'+(slide.points.length<=3?' single-col':'')+'">'+pick(slide.points,([k,v])=>'<div class="slide-point"><b>'+esc(k)+'</b><span>'+esc(v)+'</span></div>')+'</div>';
  const note=slide.note?'<div class="slide-note"><b>Главное:</b> '+esc(slide.note)+'</div>':'';
  const head='<p class="login-label">'+esc(slide.tag)+' · '+(idx+1)+' / '+theory.length+'</p><h1>'+esc(slide.title)+'</h1>'+(slide.lead?'<p class="slide-lead">'+esc(slide.lead)+'</p>':'');
  const body=slide.art?head+'<div class="hero">'+pts+art+'</div>'+note:head+pts+note;
  return desktopWindow('Теория · слайд '+(idx+1)+' из '+theory.length,body,'slide-window');
}

function readiness(){
  return '<div class="readiness" aria-label="Готовность команд">'+pick(s.teamStatus||[],(status,i)=>
    '<div class="table-status" data-done="'+status.done+'"><b>'+tableName(i)+'</b><span>'+(status.done?'✓ ':'')+esc(status.text)+'</span></div>')+'</div>';
}
function project(){
  const p=s.phase;
  if(s.preview&&p<12)return '<div class="meta">Инструкция к следующему этапу</div><h1>'+stages[p+1]+'</h1><p class="lead">'+instructions[p+1]+'</p>';
  const header='<div class="stage"><span class="meta">Окно № 5 · комната '+room+'</span><span class="timer"></span></div>';
  if(p===0)return header+renderSlide(Math.min(s.slide,theory.length-1));
  return header+'<h2>'+stages[p]+'</h2><p class="lead">'+instructions[p]+'</p>'+readiness()
    +(p===1?desktopWindow('Вход участников',invitation()+'<p>Подключились: '+s.roster.length+' / 20</p>','join-qr-window'):'')
    +(p===4?'<blockquote>'+scenarios[0]+'</blockquote>':'')
    +(s.shown?'<blockquote>'+tableName(s.spot)+' · '+esc(s.shown)+'</blockquote>':'')+(s.final?standings():'');
}

function standings(){let act=activeList(),sorted=s.final.map((x,i)=>({...x,i})).filter(x=>act.includes(x.i)).sort((a,b)=>b.total-a.total);return section('Результаты команд',pick(sorted,(x,j)=>'<div class="card"><strong>'+teams[x.i]+'</strong><span>'+tableName(x.i)+(s.winners?.includes(x.i)?' · Победитель':'')+'<br>'+goals[x.goal]+'<br><small>Игра '+x.base+'/10 · голоса '+x.votes+' · доверие '+x.trust+'</small></span><b>'+x.total+'</b></div>'))+(s.spot>=0?section('Досье · '+tableName(s.spot),'<p>'+goals[s.final[s.spot].goal]+' · '+shocks[s.final[s.spot].shock]+'</p>Стартовая рука: '+names(s.final[s.spot].initial)+'<p>Первая версия: '+names(s.final[s.spot].versions[0])+'</p>Вторая версия: '+names(s.final[s.spot].versions[1])):'')}
const names=ids=>[...new Set(ids||[])].map(i=>cards[i][0]).join(', ')||'Только базовые возможности';
function join(){
  return '<h2>Ваш стол</h2><p>Выберите свободную роль или войдите в ВИП-ложу для наблюдения.</p>'
    +field('name','Имя',s.me?.name||'')+sel('team','Команда',pick(teams,(_,i)=>opt(i,tableName(i)+' · '+s.roster.filter(x=>x.team===i).length+'/5'))+opt(4,'ВИП-ложа · '+(s.observerSeats?.length?'1/1':'0/1')))
    +'<div id="role-fields">'+sel('role','Роль','')+'<p id="role-note" class="muted"></p></div>'
    +'<div id="vip-fields" hidden><label for="vip-code">Код доступа</label><input id="vip-code" type="password" inputmode="numeric" maxlength="4"></div>'
    +btn('join','Занять место','',true);
}
function updateRoles(){
  const t=num('team'),vip=t===4,role=$('#role');
  $('#vip-fields').hidden=!vip;
  $('#role-fields').hidden=vip;
  role.innerHTML=vip?'':pick(roles,(label,i)=>s.roster.some(m=>m.team===t&&m.role===i)&&!(s.me?.team===t&&s.me?.role===i)?'':opt(i,label));
  updateRoleNote();
}
function updateRoleNote(){
  if($('#role-note'))$('#role-note').textContent=val('role')?roleNotes[num('role')]:'Свободных ролей за столом нет.';
}
function build(){let g=s.group,p=s.phase,r=p>=7?1:0,editable=can([0,2])&&!g.v[r];
return section('Версия '+(r+1),'<p>Обсудите решение всем столом. Сборщик сохраняет выбор карт, владелец продукта формулирует цель и фиксирует версию.</p><p>Обязательные задачи оплачены · вход через Госуслуги (2), согласие (1), региональный отчёт (1).</p>'+(r?'<p>Уже работает: '+names(g.v[0])+'</p>':'')+(editable?([2,7].includes(p)?'<p class="choice-summary">Посетитель может [действие], чтобы [какую проблему это решает]. Например: «Посетитель может проверить комплект документов, чтобы не приходить повторно». Не просто перечисляйте карточки.</p>':'')+field('aim','Цель спринта',g.aim[r])+pick([...new Set(g.hand)].filter(c=>!(g.v[0]||[]).includes(c)),c=>'<label class="card"><input type="checkbox" name="task" value="'+c+'" '+(g.draft[r].includes(c)?'checked':'')+'><span>'+cards[c][0]+'<small class="card-desc">'+cards[c][2]+'</small></span><small>'+cards[c][1]+' оч.</small></label>')+'<p class="choice-summary" id="budget"></p>'+(r?field('why','Что откладываем и почему?',g.why,true):'')+'<div class="actions">'+btn('draft','Сохранить выбор','',[2,7].includes(p))+([3,8].includes(p)?btn('fix','Зафиксировать версию','',true):'')+'</div>':'<p>'+esc(g.aim[r])+'</p><p>'+names(g.v[r]||g.draft[r])+'</p><small>'+ (g.v[r]?'✓ Версия зафиксирована':'Выбор сохраняет сборщик или владелец продукта')+'</small>'+(g.v[r]&&[3,8].includes(p)&&can([0,2])?'<div class="actions">'+btn('unfix','Изменить версию')+'</div>':'')))}
function refreshSummaries() {
  const daily=$('[data-k=daily]');
  if(daily)daily.disabled=document.querySelectorAll('[name=daily]:checked').length!==3;
  if ($('#budget')) {
    const ids = [...document.querySelectorAll('[name=task]:checked')].map(el => +el.value);
    const cost = ids.reduce((sum, id) => sum + cards[id][1], 0);
    const limit=s.phase>=7?4:6;
    const excess=Math.max(0,cost-limit);
    for(const action of document.querySelectorAll('[data-k=draft],[data-k=fix]'))action.disabled=excess>0;
    $('#budget').textContent = (val('aim').trim() || 'Цель пока не указана') + ' · ' + names(ids)
      + ' · ' + cost + ' из ' + limit + ' очков'+(excess?' · Снимите карты на '+excess+' очк.':'');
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
  return field(id,label,value,true) + '<p class="answer-status" data-saved-field="'+id+'">✓ Ответ сохранён</p>' + btn(id,action,'',true);
}
function voteView(partners) {
  if (!partners.length) return '<p>Нет других команд для голосования.</p>';
  if (s.group.vote >= 0) return '<p class="answer-status">✓ Голос отдан за команду '+teams[s.group.vote]+'</p>'+btn('unvote','Изменить голос');
  return sel('vote','Кому отдаёте голос?',pick(partners,i=>opt(i,tableName(i))))
    + '<p class="choice-summary" id="vote-choice"></p>'+btn('vote','Зафиксировать голос','',true);
}

function activeOffers(offers){
  const rows=pick(offers||[],o=>'<li>'+tableName(o.from)+' → '+tableName(o.to)+' · «'+cards[o.card][0]+'»</li>');
  return '<h4>Активные заявки (ожидают ответа)</h4>'+(rows?'<ul>'+rows+'</ul>':'<p class="muted">Заявок пока нет.</p>');
}
function hostExchange(a){
  const history=pick(a.groups,(g,i)=>g.tradeLog?.length?'<h5>'+tableName(i)+'</h5>'+tradeHistory(g.tradeLog):'');
  return section('Биржа',activeOffers(a.offers)+'<h4>История обменов</h4>'+(history||tradeHistory([])));
}
function tradeHistory(log){
  if(!log?.length)return '<p class="muted">Завершённые сделки пока не записаны.</p>';
  return '<ol>'+pick(log,(entry,i)=>'<li>Обмен '+(i+1)+' со столом '+teams[entry.partner]+': отдали «'+cards[entry.given][0]+'» → получили «'+cards[entry.received][0]+'»</li>')+'</ol>';
}
function tradeOptions(name,title,items,label){
  return '<fieldset class="trade-options"><legend>'+title+'</legend>'+pick(items,(id,i)=>
    '<label><input type="radio" name="'+name+'" value="'+id+'" '+(i===0?'checked':'')+'><span>'+label(id)+'</span></label>')+'</fieldset>';
}
function exchange(){
  const g=s.group,partners=activeList().filter(i=>i!==s.me.team);
  const available=[...new Set(g.hand)].filter(id=>free(g,id));
  let body='<p class="trade-status">Сделки: '+g.trades+' из 2'+(s.outgoing!=null?' · Ждём ответа от стола '+teams[s.outgoing]+'…':'')+'</p>';
  if(can([3])&&g.trades<2&&partners.length&&available.length){
    body+=tradeOptions('give','Какую карту отдаём?',available,id=>cards[id][0])
      +pick(s.incoming,i=>'<div class="trade-incoming"><b>Предложение от стола '+teams[i]+'</b>'+btn('accept','Принять обмен',i,true)+'</div>')
      +tradeOptions('partner','Кому предлагаем?',partners,tableName)+btn('offer','Предложить обмен','',true);
  }else if(!partners.length)body+='<p>Нет других активных столов для обмена.</p>';
  return section('Биржа',body+'<h4>История обменов</h4>'+tradeHistory(g.tradeLog));
}
const hostTips=[
  'Листайте слайды. Перед сбором команд проговорите пять ролей и критерии личной оценки.',
  'Покажите QR-код. Попросите участников выбрать район и свободную роль.',
  'Попросите столы назвать пользу для посетителя одной фразой и проверить лимит в 6 очков.',
  'Дайте минуту на Daily. Убедитесь, что команды зафиксировали версии.',
  'Напомните про паспорт и справку. Дайте тестировщикам время передать отзывы.',
  'Попросите прочитать новую цель и назвать одно изменение в работе команды.',
  'Откройте переговоры. Напомните о двух сделках и одном жетоне на стол.',
  'Объявите форс-мажор. Спросите, что команда отложит и почему.',
  'Напомните про Daily, личный вклад и фиксацию второй версии.',
  'Попросите проверить сервис по новой цели района и привести пример в отзыве.',
  'Питч-баттл по каждому району: 30 секунд на защиту решения Scrum-мастером, 15 секунд на вердикт тестировщика соседнего стола и 15 секунд на ответ Scrum-мастера. Затем каждый стол голосует за один чужой сервис.',
  'Откройте досье и сопоставьте первую и вторую версии с отзывами посетителей.',
  'Попросите каждого записать свой вклад. Завершите оценки и выгрузите ведомость.'
];
function nextTask(p,m){
  if(p===0)return 'Посмотрите текущий слайд вместе с командой.';
  if(p===1)return 'Познакомьтесь со столом и уточните обязанности своей роли.';
  if([2,3,7,8].includes(p)){
    const sprint=p===3||p===8;
    return [
      sprint?'Сверьте версию с целью и зафиксируйте решение стола.':'Сформулируйте, что посетитель сможет сделать в этой версии.',
      sprint?'Проведите минутный Daily и отметьте три шага.':'Дайте слово каждому и сверьте выбор с бюджетом.',
      'Отметьте согласованные карточки, проверьте стоимость и сохраните выбор.',
      'Обсудите, каких карт не хватает для цели и чем можно поступиться.',
      'Предложите способ проверить, сможет ли посетитель выполнить задачу.'
    ][m.role];
  }
  if(p===4||p===9)return can([4])?'Пройдите сценарий соседей на телефоне и передайте отзыв.':'Предскажите, где посетителю будет трудно, и обсудите полученный отзыв.';
  if(p===5)return can([1])?'Запишите одно изменение в работе команды.':'Предложите изменение по итогам теста.';
  if(p===6)return can([3])?'Выберите карту на отдачу и договоритесь с другим районом.':'Помогите переговорщику определить, какие карты нужны новой цели.';
  if(p===10)return can([1])?'Передайте общий голос за другой стол.':'Обсудите со Scrum-мастером, чей сервис удобнее.';
  return p===11?'Сравните результат вашего района с поставленной целью.':'Запишите личное решение и его результат для посетителя.';
}
function dailyView(g,r){
  if(g.daily?.[r])return section('Минутный Daily','<p class="answer-status">✓ Daily проведён</p>');
  const items=['Обсудили, что уже выбрано','Проверили план и бюджет очков','Выявили, что мешает команде'];
  return section('Минутный Daily',pick(items,(item,i)=>'<label class="daily-item"><input type="checkbox" name="daily" value="'+i+'">'+(i+1)+'. '+item+'</label>')
    +'<button data-k="daily" disabled>Daily проведён</button>');
}
function regionView(g,p){
  return '<div class="ticket"><small>НОВАЯ ЦЕЛЬ ВАШЕГО РАЙОНА ОТ РЕГИОНА</small><h3>'+goals[g.goal]+'</h3><p>'+news[g.goal]+'</p><p>Для цели нужно 3 подходящие карты: одна уже есть у вас на старте, ещё 2 добудьте на Бирже.</p>'
    +(p>=7?'<hr><small>ФОРС-МАЖОР (забирает 2 из 6 очков во 2-м спринте)</small><h3>'+shocks[g.shock]+'</h3>':'')+'</div>';
}
function observerView(){
  return '<div class="stage"><h2 class="vip-folder">ВИП-ложа</h2><span class="timer"></span></div><p>'+stages[s.phase]+'</p>'+readiness()
    +(s.phase===6?section('Биржа',activeOffers(s.activeOffers)):'')
    +pick(s.observerTeams,(g,i)=>section(tableName(i),'<h4>Участники</h4>'+pick(g.members,m=>'<p><b>'+esc(m.name)+'</b> · '+roles[m.role]+'<br>Идея: '+esc(m.idea||'—')+'<br>Рефлексия: '+esc(m.reflection||'—')+'</p>')
    +'<p>Цель: '+goals[g.goal]+' · Форс-мажор: '+shocks[g.shock]+'</p><p>Карты: '+names(g.hand)+'</p>'
    +pick(g.v,(v,r)=>'<p>Версия '+(r+1)+': '+(v?names(v):'ожидается')+'<br>Отзыв: '+(g.reviews[r]?esc(g.reviews[r].note)+' · '+g.reviews[r].rating+'/5 · '+(g.reviews[r].passed?'пройден':'не пройден'):'ожидается')+'</p>')
    +'<p>Ретроспектива: '+esc(g.retro||'—')+'</p><h4>История обменов</h4>'+tradeHistory(g.tradeLog)+'<p>Текущий счёт: <b>'+g.total+'</b></p>'));
}
function player(){
  if(!s.me)return join();
  if(s.observer)return observerView();
  const m=s.me,g=s.group,p=s.phase,partners=activeList().filter(i=>i!==m.team);
  return '<div class="stage"><b>'+tableName(m.team)+' · '+esc(m.name)+'</b><span class="timer"></span></div><div class="meta">'+roles[m.role]+'</div><h2>'+stages[p]+'</h2>'
    +'<div class="choice-summary">'+instructions[p]+' → '+nextTask(p,m)+'</div><details><summary>Что делает моя роль?</summary><p>'+roleNotes[m.role]+'</p></details>'
    +(p===1?'<details><summary>Изменить место</summary>'+join()+'</details>':'')
    +(p>=5?regionView(g,p):'')+([2,3,7,8].includes(p)?build():'')
    +([3,8].includes(p)&&can([1])?dailyView(g,Number(p===8)):'')
    +([7,8].includes(p)?section('Мой вклад','<p>Личное поле каждого участника (идёт в индивидуальную оценку): какую конкретную идею или изменение вы предложили команде во 2-м спринте и почему?</p>'+savedAnswer('idea','Моё предложение',m.idea,'Сохранить предложение')):'')
    +(s.test?testView():'')+(p>=4&&g.reviews[0]?section('Отзыв о первой версии',esc(g.reviews[0].note)):'')
    +(p===5?(can([1])?savedAnswer('retro','Что изменим в работе команды?',g.retro,'Сохранить ретроспективу'):esc(g.retro)):'')
    +(p===6?exchange():'')+(p===10?section('Голос команды','<p>'+hostTips[10]+'</p>'+pick(s.voteSummary||[],(v,i)=>i===m.team?'':'<article class="choice-summary"><h4>'+tableName(i)+'</h4><p>Цель региона: '+esc(v.goal)+'</p><p>Цель спринта: '+esc(v.aim||'Не указана')+'</p><p>Выпущено: '+(v.features?names(v.features):'Версия не зафиксирована')+'</p></article>')+(can([1])?voteView(partners):'')):'')
    +(p>=11?standings():'')+(p===12?section('Личная карточка',savedAnswer('reflection','Что вы сделали в своей роли? Что изменили бы?',m.reflection,'Сохранить ответ')):'')
    +(p>=2?'<details><summary>Карты нашей команды и все задачи игры</summary><p>Рука — 8 доступных команде карт. Каталог — все 15 карт игры с привязкой к целям.</p><p>'+names(g.hand)+'</p>'+pick(cards,(c,i)=>'<div class="card"><span>'+c[0]+'<small class="card-desc">'+c[2]+'</small></span><small>'+c[1]+' оч. · '+(i<3?'универсальная':goals[Math.floor((i-3)/3)])+'</small></div>')+'</details>':'');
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
  return !![q.book, q.book&&(q.docs||q.pre||q.help), q.move, q.phone||q.family, q.visit?.double&&q.arrive][id];
}
function usePrototype(action) {
  const q=proto, has=id=>s.test.cards.includes(id);
  if(action==='helpTab')q.visitedHelp=true;
  if(action==='ticket')q.visitedTicket=true;
  if(action==='large')q.triedLarge=true;
  if (Object.hasOwn(appTabs,action)) { q.tab=action; return; }
  switch(action) {
    case 'near': q.branch='Восточное'; q.slot='18:30'; q.tab='booking'; break;
    case 'east': case 'central':
      q.branch=action==='east'?'Восточное':'Центральное'; q.slot=''; break;
    case 'slot': q.branch ||= 'Центральное'; q.slot=q.branch==='Восточное'?'18:30':'16:30'; break;
    case 'book': case 'phone':
      if(action==='phone'){q.phone=true;q.branch='Восточное';q.slot='18:30';}
      q.visit={branch:q.branch,time:q.slot,double:!!q.double};
      q.arrive=false;q.move=false;q.family=!!q.forFamily;
      q.book=q.branch==='Восточное'; q.tab='ticket';q.visitedTicket=true;break;
    case 'move': q.move=true;q.visit.time='19:00';break;
    case 'documents':
      q.panel=q.tab==='helpTab'&&q.panel==='documents'?'':'documents';q.tab='helpTab';
      if(q.panel){if(has(3))q.docs=true;if(has(4))q.pre=true;}break;
    case 'help': case 'faq':
      q.panel=q.tab==='helpTab'&&q.panel===action?'':action;q.tab='helpTab';if(q.panel)q[action]=true;break;
    case 'family': q.forFamily=true;q.tab='booking';break;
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
    +(has(11)?chip('family',q.forFamily?'Запись для родственника':'Записать родственника',q.forFamily):'')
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
function testerTask(test,passed){
  const q=proto,documents=q.docs||q.pre||q.help;
  const tasks=[
    [['Запишитесь во вкладке «Запись» или через баннер на «Главной» на время после 18:00.',q.book],
     ['Загляните в «Помощь» и проверьте, предупредил ли сервис, что кроме паспорта нужна справка о доходах.',q.visitedHelp||documents]],
    [['Запишитесь в Восточное на 18:30.',q.book],['Найдите в «Помощи» список документов или предпроверку.',documents]],
    [['Запишитесь на приём.',q.visit],['В «Талоне» перенесите запись на 19:00.',q.move],['Проверьте напоминание в «Талоне».'+(q.visitedTicket?(test.cards.includes(6)?' Функция доступна.':' Команда не добавила эту функцию.') : ''),q.visitedTicket||q.remind]],
    [['Попробуйте записаться через оператора или за родственника.',q.phone||q.family],['Проверьте кнопку «Аа» вверху справа.',q.triedLarge]],
    [['Добавьте вторую услугу и подтвердите запись.',q.visit?.double],['В «Талоне» нажмите «Я на месте · отметить прибытие».',q.arrive]]
  ];
  const tips=[
    'Записаться получится у любой команды. Но если сервис НЕ предупредил про справку о доходах — посетитель придёт зря: снизьте оценку и обязательно напишите об этом в отзыве.',
    'Если вкладка Помощь пустая — команда не закрыла цель. Напишите в отзыве, что нет подсказок по документам.',
    'Если кнопки переноса нет — оставляйте сценарий не пройденным и укажите это в отзыве.',
    'Если этих кнопок нет — команда не адаптировала сервис. Опишите это в отзыве.',
    'Если каких-то из этих кнопок нет — сценарий не зачтётся. Напишите команде, чего не хватило.'
  ];
  return '<div class="tester-task" id="passed" data-ok="'+passed+'"><b>Задание тестировщику</b><p>'+scenarios[test.scenario]+'</p><ol>'
    +pick(tasks[test.scenario],([text,done])=>'<li class="'+(done?'step-done':'')+'">'+(done?'✓ ':'')+text+'</li>')+'</ol><p>'+tips[test.scenario]+'</p>'
    +(passed?'<strong class="answer-status">✓ Сценарий пройден</strong>':'')+'</div>';
}
function testView(){
  const t=s.test, title='Проверка · '+tableName(t.team);
  if(t.done){
    const review=t.review;
    return section(title,'<p class="answer-status">✓ Отзыв зафиксирован</p><p>Оценка '+review.rating+' из 5 · Сценарий '+(review.passed?'пройден':'не пройден')+' · Обходов: '+review.bypass+'</p><p>'+esc(review.note)+'</p>'+btn('unreview','Изменить отзыв'));
  }
  const draft=t.draft || {};
  const passed=scenarioPassed(t.scenario,proto);
  const options=(values,value)=>pick(values,n=>'<option value="'+n+'"'+(n===value?' selected':'')+'>'+n+'</option>');
  return section(title,testerTask(t,passed)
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
  return {...flags,branch:'Восточное',slot:'18:30',visit:{branch:'Восточное',time:flags.move?'19:00':'18:30',double:!!flags.double}};
}

function memberRow([id,m]){
  return '<div class="member-row"><span>'+esc(m.name)+(m.team===4?'':' · '+roles[m.role])+'</span><button data-k="kick" data-n="'+esc(id)+'" aria-label="Освободить место участника '+esc(m.name)+'">×</button></div>';
}
function checkPanel(a,act){
  const log=a.checkLog||[];
  return section('Жетон проверки','<p>У каждого стола 1 жетон на Биржу. Проверьте карты в списке команд выше и зафиксируйте итог.</p>'
    +sel('from','Кто проверяет?',pick(act,i=>opt(i,tableName(i))))+sel('to','Кого проверяют?',pick(act.slice(1).concat(act[0]),i=>opt(i,tableName(i))))
    +field('claim','Утверждение (необязательно)')+btn('check','Ложь подтверждена (+1 проверяющему, −1 обманщику)',1)
    +btn('check','Обмана не было (−1 проверяющему)',0)+'<h4>Использованные жетоны</h4>'
    +(log.length?'<ul>'+pick(log,x=>'<li>'+tableName(x.from)+' → '+tableName(x.to)+' · '+(x.truth?'ложь подтверждена':'обмана не было')+(x.claim?' · '+esc(x.claim):'')+'</li>')+'</ul>':'<p>Пока нет проверок.</p>'));
}
function host(){
  const a=s.admin,p=s.phase,act=activeList(),idx=Math.min(s.slide,theory.length-1),slide=theory[idx];
  const members=Object.entries(a.members);
  const grades=pick(members.filter(([,m])=>m.team!==4),([id,m])=>'<details><summary>'+esc(m.name)+' · '+tableName(m.team)+' · '+roles[m.role]+(s.winners?.includes(m.team)?' · 🏆 +1 бонус (макс. 10)':'')+'</summary><p>Предложение: '+esc(m.idea)+'</p><p>Рефлексия: '+esc(m.reflection)+'</p>'+pick(['Работа в роли','Смена приоритетов','Учёт ограничений','Обсуждение'],(x,i)=>sel('g'+id+i,x,pick(Array.from({length:[4,4,3,3][i]},(_,k)=>k),n=>'<option '+(a.grades[id]?.[i]===n?'selected':'')+'>'+n+'</option>')))+btn('grade','Записать оценку',id)+'</details>');
  const slideBox=section('Слайд '+(idx+1)+' / '+theory.length+' · '+slide.tag,'<p><b>'+esc(slide.title)+'</b></p><p class="muted">'+esc(slide.note)+'</p><div class="actions">'+btn('slide','← Назад',Math.max(0,idx-1))+btn('slide','Дальше →',Math.min(theory.length-1,idx+1))+'<span class="slide-pills">'+pick(theory,(_,i)=>'<button data-k="slide" data-n="'+i+'" class="slide-pill'+(i===idx?' is-active':'')+'">'+(i+1)+'</button>')+'</span></div>');
  const tables=pick(a.groups,(g,i)=>'<details><summary>'+tableName(i)+' · '+s.roster.filter(x=>x.team===i).length+'/5</summary>'
    +pick(members.filter(([,m])=>m.team===i),memberRow)+'<p>Рука: '+names(g.hand)+'</p><p>'+goals[g.goal]+' · '+shocks[g.shock]+'</p>'
    +'<p>Версии: '+g.v.map(v=>v?names(v):'ожидается').join(' / ')+'</p>'+pick(g.reviews.filter(Boolean),v=>'<p>'+esc(v.note)+'</p>')
    +btn('spot','Показать отзыв / результат',i)+'</details>');
  const vip=members.filter(([,m])=>m.team===4);
  return '<div class="stage"><span class="meta">Пульт · комната '+room+'</span><span class="timer"></span></div><h2>'+stages[p]+'</h2><p class="host-tip">'+hostTips[p]+'</p><div class="actions">'
    +link(url('project'),'Открыть проектор ↗')+btn('pause',s.pausedAt?'Продолжить таймер':'Пауза')+btn('reset','Сбросить таймер')
    +(p>0?btn('phase','← Предыдущий этап',p-1):'')+(p<12?btn('preview',s.preview?'Вернуть текущий слайд':'Показать инструкцию следующего этапа')+btn('phase','Начать этап «'+stages[p+1]+'»',p+1,true):'')+'</div>'
    +(p===0?slideBox:'')+'<div class="grid">'+(p>0?section('Вход с телефона',invitation()+link(url('player',true),'Открыть вход ↗')):'')
    +section('Команды · '+s.roster.length+' / 20',tables)+'</div>'+section('ВИП-ложа','<div class="vip-folder">Айсылу Гарифулловна · '+(vip.length?1:0)+' / 1</div>'+pick(vip,memberRow))
    +(p===6?hostExchange(a):'')+(p===6&&act.length>1?checkPanel(a,act):'')+section('Личные оценки · до 10 баллов',grades+btn('csv','Скачать ведомость CSV'));
}

let audioContext,previousSeconds=null,celebrated=false;
function chime(){
  if(mode!=='project'||audioContext?.state!=='running')return;
  const t=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(880,t);osc.frequency.exponentialRampToValueAtTime(660,t+.32);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.09,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.42);
  osc.connect(gain);gain.connect(audioContext.destination);osc.start(t);osc.stop(t+.43);
  osc.onended=()=>{osc.disconnect();gain.disconnect()};
}
if(mode==='project')document.addEventListener('pointerdown',async()=>{
  try{audioContext??=new AudioContext();await audioContext.resume()}catch{}
});
function fireworks(){
  if(celebrated||mode==='host'||s.preview||s.observer||!s.winners?.length||s.phase!==11||(mode==='player'&&!s.me))return;
  celebrated=true;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const key='okno5-finale:'+room+':'+mode;
  try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1')}catch{}
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  canvas.className='final-fireworks';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
  const w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio||1,2);
  canvas.width=w*scale;canvas.height=h*scale;ctx.scale(scale,scale);
  const colors=['#ffc928','#ee5345','#34be85','#468aff','#a06cff'];
  const sparks=[],start=performance.now();let bursts=0,last=start;
  function frame(now){
    const elapsed=now-start,dt=Math.min(.04,(now-last)/1000);last=now;
    if(elapsed>=4800||s.phase!==11){canvas.remove();return}
    if(bursts<6&&elapsed>=bursts*510){
      const x=w*(.14+.72*Math.random()),y=h*(.13+.26*Math.random());
      for(let i=0;i<52;i++){
        const angle=i*2*Math.PI/52,speed=45+Math.random()*115;
        sparks.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:1+Math.random()*.8,color:colors[(i+bursts)%colors.length]});
      }
      bursts++;
    }
    ctx.clearRect(0,0,w,h);ctx.lineWidth=2.5;ctx.lineCap='round';
    for(const dot of sparks){
      dot.life-=dt;if(dot.life<=0)continue;
      dot.x+=dot.vx*dt;dot.y+=dot.vy*dt;dot.vy+=65*dt;
      ctx.globalAlpha=Math.min(1,dot.life,(4800-elapsed)/500);ctx.strokeStyle=dot.color;
      ctx.beginPath();ctx.moveTo(dot.x-dot.vx*.045,dot.y-dot.vy*.045);ctx.lineTo(dot.x,dot.y);ctx.stroke();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function render(next,force=false){let serialized=JSON.stringify(next);if(!force&&serialized===prev)return;prev=serialized;let same=s?.test?.team===next.test?.team&&phaseKey===next.phase+'-'+(next.me?.seat||!!next.me), saved={},opened=[],checked=same?[...document.querySelectorAll('input:is([type=checkbox],[type=radio])[data-edited]')].map(el=>[el.name,el.value,el.checked]):[];if(same){document.querySelectorAll('input,textarea,select').forEach(x=>{if(x.id&&x.dataset.edited)saved[x.id]=x.value});document.querySelectorAll('details[open] summary').forEach(x=>opened.push(x.textContent))}
let active=document.activeElement?.id;phaseKey=next.phase+'-'+(next.me?.seat||!!next.me);if(s?.phase!==next.phase){if(s)chime();previousSeconds=null;}if(s?.phase!==next.phase||s?.test?.team!==next.test?.team||(s?.test?.done&&!next.test?.done))proto=restoreTest(next.test);s=next;app.className=mode==='project'?'project':'';if($('#badge'))$('#badge').textContent='Комната '+room;app.innerHTML=mode==='host'?host():mode==='project'?project():player();if($('#role')){if(s.me)$('#team').value=s.me.team;updateRoles();if(s.me)$('#role').value=s.me.role}
for(let [id,v] of Object.entries(saved)){let el=document.getElementById(id);if(el){el.value=v;el.dataset.edited='1';if(id==='team')updateRoles()}}
for(const [name,value,on] of checked){let el=document.querySelector('input[name="'+CSS.escape(name)+'"][value="'+CSS.escape(value)+'"]');if(el){el.checked=on;el.dataset.edited='1'}}document.querySelectorAll('details summary').forEach(x=>{if(opened.includes(x.textContent))x.parentNode.open=true});if(active)document.getElementById(active)?.focus({preventScroll:true});updateRoleNote();refreshSummaries();qr();clock();fireworks()}
function clock(){
  const el=$('.timer');if(!s||(!el&&mode!=='project'))return;
  const now=s.pausedAt||Date.now(),elapsed=Math.max(0,Math.floor((now-(s.started||now))/1000));
  const sec=Math.max(0,mins[s.phase]*60-elapsed);
  if(sec===0&&previousSeconds>0)chime();
  previousSeconds=sec;if(!el)return;
  el.classList.toggle('timer-warn',sec<60);
  el.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
}
setInterval(clock,1000);
app.oninput=e=>{e.target.dataset.edited='1';if(e.target.id==='team')updateRoles();if(e.target.id==='role')updateRoleNote();refreshSummaries()};
app.onclick=async e=>{let b=e.target.closest('button[data-k]');if(!b||busy)return;let k=b.dataset.k,n=b.dataset.n,a={k,n:+n,phase:s?.phase};
if(k==='phase'&&+n<s.phase&&!confirm('Вернуться на предыдущий этап?'))return;
if(k==='kick'){
  const member=s.admin.members[n];
  if(!member||!confirm('Освободить место участника '+member.name+'?'))return;
  a.who=n;
}
if(k==='phase'&&+n>s.phase&&[3,4,8,9].includes(s.phase)&&s.active.some(i=>!s.teamStatus[i].done)){
  if(!confirm('Не все команды готовы. Всё равно переключить этап?'))return;
  a.force=true;
}
if(k==='sim'){usePrototype(n);render(s,true);return}
if(k==='csv'){const quote=x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';let rows=[['Имя','Стол','Роль','Работа в роли','Приоритеты','Ограничения','Обсуждение','Бонус за победу','Итого','Предложение','Рефлексия'],...Object.entries(s.admin.members).filter(([,m])=>m.team!==4).map(([id,m])=>{let a=s.admin.grades[id],bonus=Number(s.winners.includes(m.team));return [m.name,tableName(m.team),roles[m.role],...(a||['','','','']),bonus,Math.min(10,(a||[]).reduce((t,n)=>t+n,0)+bonus),m.idea,m.reflection]})];let u=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));let l=document.createElement('a');l.href=u;l.download='Окно-5-оценки.csv';l.click();setTimeout(()=>URL.revokeObjectURL(u),5000);return}
if(k==='join'&&num('team')!==4&&!val('role')){say('За этим столом все роли заняты');return}if(k==='join')Object.assign(a,{name:val('name'),role:num('role'),team:num('team'),code:val('vip-code')});
if(k==='draft'||k==='fix')Object.assign(a,{ids:[...document.querySelectorAll('[name=task]:checked')].map(x=>+x.value),aim:val('aim'),why:val('why')});
if(k==='review'){
  Object.assign(a,{target:s.test.team,passed:scenarioPassed(s.test.scenario,proto),note:val('note'),rating:num('rating'),bypass:num('bypass')});
  try { sessionStorage.setItem(prototypeKey(s.test),JSON.stringify(proto)); } catch { /* The review can still be submitted. */ }
}
if(['retro','reflection','idea'].includes(k))a.note=val(k);
if(k==='offer'||k==='accept')Object.assign(a,{card:Number($('[name=give]:checked')?.value),from:+n,to:Number($('[name=partner]:checked')?.value)});
if(k==='vote')a.to=num('vote');if(k==='check')Object.assign(a,{from:num('from'),to:num('to'),claim:val('claim'),truth:+n===1});
if(k==='grade')Object.assign(a,{who:n,scores:[0,1,2,3].map(i=>num('g'+n+i))});
const trading=k==='offer'||k==='accept',label=b.textContent;
if(trading){b.disabled=true;b.textContent=k==='offer'?'Отправка...':'Принимаем...'}
busy=true;try{await send(a);say('Сохранено')}catch(err){say(err.message)}finally{busy=false;if(trading){b.disabled=false;b.textContent=label}}};
async function start(){if(!room&&mode==='host'){room=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');history.replaceState(null,'',url('host'))}if(!room)return landing();if(!/^[A-Z0-9]{6}$/.test(room))throw Error('Неверный код комнаты');
if(firebaseConfig){
  const {connect}=await import('./cloud.js');
  if(mode!=='player'){send=await connect(firebaseConfig,mode,room,render);return}
  // A removed Firebase member no longer receives private view updates. Follow public
  // membership as well, so an old cached private snapshot cannot reopen the seat.
  let publicView,personal;
  function sync(){
    if(!publicView)return;
    const m=personal?.me;
    const present=m&&(m.team===4?publicView.observerSeats?.includes(m.seat):publicView.roster.some(x=>x.team===m.team&&x.role===m.role&&x.seat===m.seat));
    render(present?personal:publicView);
  }
  send=await connect(firebaseConfig,mode,room,view=>{if(view.me)personal=view;else publicView=view;sync()});
  const {getDatabase,ref,onValue}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js');
  onValue(ref(getDatabase(),'rooms/'+room+'/public'),snap=>{if(snap.exists()){publicView=JSON.parse(snap.val());sync()}});
  return;
}
let api='./api?room='+room+'&mode='+mode;async function request(action){let res=await fetch(api,action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)}:{});if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Для GitHub Pages подключите Firebase в config.js. Локально откройте сайт через npm start.');let data=await res.json();if(data.error)throw Error(data.error);render(data)}
send=request;await request();let polling=false;setInterval(async()=>{if(polling||busy)return;polling=true;try{await request()}catch(e){say(e.message)}finally{polling=false}},1100)}
start().catch(e=>{app.innerHTML='<h2>Подключение к комнате</h2><p>'+esc(e.message)+'</p>'+link('./','На главную')});
