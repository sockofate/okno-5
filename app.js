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
return section('Версия '+(r+1),'<p>Обязательные задачи оплачены · вход через Госуслуги (2), согласие (1), региональный отчёт (1).</p>'+(r?'<p>Уже работает: '+names(g.v[0])+'</p>':'')+(editable?field('aim','Цель спринта',g.aim[r])+pick(g.hand.filter(c=>!(g.v[0]||[]).includes(c)),c=>'<label class="card"><input type="checkbox" name="task" value="'+c+'" '+(g.draft[r].includes(c)?'checked':'')+'><span>'+cards[c][0]+'</span><small>'+cards[c][1]+' оч.</small></label>')+'<p id="budget"></p>'+(r?field('why','Что откладываем и почему?',g.why,true):'')+'<div class="actions">'+btn('draft','Сохранить выбор')+([3,8].includes(p)?btn('fix','Зафиксировать версию','',true):'')+'</div>':'<p>'+esc(g.aim[r])+'</p><p>'+names(g.v[r]||g.draft[r])+'</p><small>'+ (g.v[r]?'Версия зафиксирована':'Выбор сохраняет сборщик или владелец продукта')+'</small>'))}
function budget(){if($('#budget'))$('#budget').textContent='Выбрано '+[...document.querySelectorAll('[name=task]:checked')].reduce((n,c)=>n+cards[+c.value][1],0)+' из '+(s.phase>=7?4:6)+' очков'}
function exchange(){let g=s.group,partners=activeList().filter(i=>i!==s.me.team);return section('Биржа · '+g.trades+' / 2 сделок','<p>Карты первой версии остаются в сервисе. До подтверждения видна только команда партнёра.</p>'+(!partners.length?'<p>Нет других активных команд для обмена.</p>':can([3])?sel('give','Какую карту отдаём?',pick(g.hand.filter(c=>!g.v[0].includes(c)),c=>opt(c,cards[c][0])))+sel('partner','Кому предлагаем?',pick(partners,i=>opt(i,teams[i])))+btn('offer','Предложить обмен')+pick(s.incoming,i=>btn('accept','Принять обмен от '+teams[i],i)):'Переговорщик фиксирует сделку на своём телефоне.'))}
function player(){
  if(!s.me)return s.phase<=1?join():'<h2>Составы уже закрыты</h2><p>Вернитесь в браузер, где вы выбрали роль.</p>';
  let m=s.me,g=s.group,p=s.phase,partners=activeList().filter(i=>i!==m.team),slide=theory[Math.min(s.slide,theory.length-1)];
  let note=p===0?'Место сохранено. Ждём остальных участников и старт теории.':p===1?'Сейчас на проекторе: слайд '+(Math.min(s.slide,theory.length-1)+1)+' / '+theory.length+' — '+slide.title+'.':instructions[p];
  return '<div class="stage"><b>Стол '+teams[m.team]+' · '+esc(m.name)+'</b><span class="timer"></span></div><div class="meta">'+roles[m.role]+'</div><h2>'+stages[p]+'</h2><p>'+esc(note)+'</p>'+(p<=1?'<details><summary>Изменить место</summary>'+join()+'</details>':'')+(p>=5?'<div class="ticket"><b>'+goals[g.goal]+'</b><br>'+news[g.goal]+(p>=7?'<br>Форс-мажор · '+shocks[g.shock]+' (2 очка)':'')+'</div>':'')+([2,3,7,8].includes(p)?build():'')+([7,8].includes(p)?section('Мой вклад',field('idea','Какое решение предлагаете и почему?',m.idea,true)+btn('idea','Сохранить предложение')):'')+(s.test&&!s.test.done?testView():s.test?'<div class="ticket">Отзыв передан команде.</div>':'')+(p>=4&&g.reviews[0]?section('Отзыв о первой версии',esc(g.reviews[0].note)):'')+(p===5?(can([1])?field('retro','Что изменим в работе команды?',g.retro,true)+btn('retro','Сохранить ретроспективу'):esc(g.retro)):'')+(p===6?exchange():'')+(p===10&&can([0])?(!partners.length?'Нет других команд для голосования':g.vote<0?sel('vote','Кому отдаёте голос?',pick(partners,i=>opt(i,teams[i])))+btn('vote','Отдать голос'):'Голос принят'):'')+(p>=11?standings():'')+(p===12?section('Личная карточка',field('reflection','Что вы сделали в своей роли? Что изменили бы?',m.reflection,true)+btn('reflection','Сохранить ответ')):'')+(p>=2?'<details><summary>Наша рука и каталог</summary><p>'+names(g.hand)+'</p>'+pick(cards,(c,i)=>'<div class="card">'+c[0]+'<small>'+c[1]+' оч. · '+(i<3?'универсальная':goals[Math.floor((i-3)/3)])+'</small></div>')+'</details>':'')
}

function testView(){let t=s.test,has=i=>t.cards.includes(i),q=proto;
const taskButton=(k,label)=>btn('sim',label,k);
let controls='<p>Учебная запись · субсидия ЖКУ</p>'+taskButton('list',has(0)?'Окна по выбранной услуге':'Расписание отделений')+(has(1)?taskButton('near','Найти ближайшее свободное окно'):'')+(has(3)?taskButton('docs','Какие документы взять?'):'')+(has(4)?taskButton('pre','Проверить комплект документов'):'')+(has(5)?taskButton('help','Справочник услуг'):'');
if(q.list)controls+='<p>Центральное · завтра 16:30</p>'+taskButton('east','Посмотреть Восточное отделение');if(q.east||q.near)controls+='<p>Восточное · завтра 18:30 · свободно</p>'+taskButton('book','Записаться на 18:30');
if(q.docs||q.pre||q.help)controls+='<p>Учебный перечень: паспорт и справка о доходах. Для этого сценария одного паспорта недостаточно.</p>';
for(const [i,k,label] of [[2,'rate','Оценить обслуживание'],[6,'remind','Включить напоминание'],[7,'move','Перенести на 19:00'],[8,'wait','Встать в лист ожидания'],[9,'large','Увеличить шрифт'],[10,'phone','Позвонить оператору и записаться'],[11,'family','Записать родственника'],[12,'double','Добавить вторую услугу'],[13,'arrive','Получить талон и отметить прибытие'],[14,'faq','Ответы на вопросы']])if(has(i))controls+=taskButton(k,label);
let messages={book:'Запись подтверждена · Восточное, 18:30',rate:'Оценка принята',remind:'Напоминание включено',move:'Запись перенесена на 19:00',wait:'Вы в листе ожидания',phone:'Оператор оформил запись по телефону',family:'Запись за родственника подтверждена',double:'Вторая услуга добавлена к визиту',arrive:'Талон А-024 · прибытие отмечено',faq:'Получите талон и дождитесь номера окна на табло'};
let passed=t.scenario===0?!!q.book:t.scenario===1?!!(q.book&&(q.docs||q.pre||q.help)):t.scenario===2?!!q.move:t.scenario===3?!!(q.phone||q.family):!!(q.double&&q.book&&q.arrive);
return section('Проверка команды '+teams[t.team],'<blockquote>'+scenarios[t.scenario]+'</blockquote><div class="ticket '+(q.large?'large':'')+'">'+controls+Object.keys(messages).filter(k=>q[k]).map(k=>'<p>'+messages[k]+'</p>').join('')+'</div><p id="passed" data-ok="'+passed+'">Сценарий '+(passed?'пройден':'ещё не пройден')+'</p>'+field('note','Что получилось и где вы застряли?',q.note||'',true)+sel('rating','Оценка удобства',pick([1,2,3,4,5],n=>opt(n,n)))+sel('bypass','Сколько трудностей пришлось обойти?',pick([0,1,2,3],n=>opt(n,n)))+btn('review','Передать отзыв','',true))}

function host(){
  let a=s.admin,p=s.phase,act=activeList(),idx=Math.min(s.slide,theory.length-1),slide=theory[idx];
  const grades=Object.entries(a.members).map(([id,m])=>'<details><summary>'+esc(m.name)+' · '+teams[m.team]+' · '+roles[m.role]+'</summary><p>Предложение: '+esc(m.idea)+'</p><p>Рефлексия: '+esc(m.reflection)+'</p>'+pick(['Работа в роли','Смена приоритетов','Учёт ограничений','Обсуждение'],(x,i)=>sel('g'+id+i,x,pick(Array.from({length:[4,4,3,3][i]},(_,k)=>k),n=>'<option '+(a.grades[id]?.[i]===n?'selected':'')+'>'+n+'</option>')))+btn('grade','Записать оценку',id)+'</details>').join('');
  const slideBox=section('Слайд '+(idx+1)+' / '+theory.length+' · '+slide.tag,'<p><b>'+esc(slide.title)+'</b></p><p class="muted">'+esc(slide.note)+'</p><div class="actions">'+btn('slide','← Назад',Math.max(0,idx-1))+btn('slide','Дальше →',Math.min(theory.length-1,idx+1))+'<span class="slide-pills">'+pick(theory,(_,i)=>'<button data-k="slide" data-n="'+i+'" class="slide-pill'+(i===idx?' is-active':'')+'">'+(i+1)+'</button>')+'</span></div>');
  return '<div class="stage"><span class="meta">Пульт · комната '+room+'</span><span class="timer"></span></div><h2>'+stages[p]+'</h2><div class="actions">'+link(url('project'),'Открыть проектор ↗')+btn('pause',s.pausedAt?'Продолжить таймер':'Пауза')+btn('reset','Сбросить таймер')+(p<12?btn('preview',s.preview?'Вернуть текущий слайд':'Показать инструкцию следующего этапа'):'')+(p<12?btn('phase','Начать этап «'+stages[p+1]+'»',p+1,true):'')+'</div>'+(p===1?slideBox:'')+'<div class="grid">'+section('Вход с телефона',invitation()+link(url('player',true),'Открыть вход ↗'))+section('Команды · '+s.roster.length+' / 20',pick(a.groups,(g,i)=>'<details><summary>Стол '+teams[i]+' · '+s.roster.filter(x=>x.team===i).length+'/5</summary><p>'+Object.values(a.members).filter(m=>m.team===i).map(m=>esc(m.name)+' · '+roles[m.role]).join('<br>')+'</p><p>Рука: '+names(g.hand)+'</p><p>'+goals[g.goal]+' · '+shocks[g.shock]+'</p><p>Версии: '+g.v.map(v=>v?names(v):'ожидается').join(' / ')+'</p><p>'+g.reviews.filter(Boolean).map(v=>esc(v.note)).join('<br>')+'</p>'+btn('spot','Показать отзыв / результат',i)+'</details>'))+'</div>'+(p===6&&act.length>1?section('Жетон проверки',sel('from','Кто проверяет?',pick(act,i=>opt(i,teams[i])))+sel('to','Кого проверяют?',pick(act,i=>opt(i,teams[i])))+field('claim','Конкретное утверждение')+btn('check','Ложь подтверждена',1)+btn('check','Утверждение не опровергнуто',0)):'')+section('Личные оценки · до 10 баллов',grades+btn('csv','Скачать ведомость CSV'))
}

function render(next,force=false){let serialized=JSON.stringify(next);if(!force&&serialized===prev)return;prev=serialized;let same=phaseKey===next.phase+'-'+!!next.me, saved={},opened=[],checked=same?[...document.querySelectorAll('[name=task][data-edited]')].map(el=>[el.value,el.checked]):[];if(same){document.querySelectorAll('input,textarea,select').forEach(x=>{if(x.id&&x.dataset.edited)saved[x.id]=x.value});document.querySelectorAll('details[open] summary').forEach(x=>opened.push(x.textContent))}
let active=document.activeElement?.id;phaseKey=next.phase+'-'+!!next.me;if(s?.phase!==next.phase)proto={};s=next;app.className=mode==='project'?'project':'';if($('#badge'))$('#badge').textContent='Комната '+room;app.innerHTML=mode==='host'?host():mode==='project'?project():player();if($('#role')){if(s.me)$('#team').value=s.me.team;updateRoles();if(s.me)$('#role').value=s.me.role}
for(let [id,v] of Object.entries(saved)){let el=document.getElementById(id);if(el){el.value=v;el.dataset.edited='1';if(id==='team')updateRoles()}}
for(const [value,on] of checked){let el=document.querySelector('[name=task][value='+String.fromCharCode(34)+value+String.fromCharCode(34)+']');if(el){el.checked=on;el.dataset.edited='1'}}document.querySelectorAll('details summary').forEach(x=>{if(opened.includes(x.textContent))x.parentNode.open=true});if(active)document.getElementById(active)?.focus({preventScroll:true});budget();qr();clock()}
function clock(){let el=$('.timer');if(!el||!s)return;let now=s.pausedAt||Date.now(),sec=Math.max(0,Math.floor((now-(s.started||now))/1000));el.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}setInterval(clock,1000);
app.oninput=e=>{e.target.dataset.edited='1';if(e.target.id==='team')updateRoles();budget()};
app.onclick=async e=>{let b=e.target.closest('button[data-k]');if(!b||busy)return;let k=b.dataset.k,n=b.dataset.n,a={k,n:+n};
if(k==='sim'){proto[n]=true;proto.note=val('note');render(s,true);return}
if(k==='csv'){const quote=x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';let rows=[['Имя','Стол','Роль','Работа в роли','Приоритеты','Ограничения','Обсуждение','Итого','Предложение','Рефлексия'],...Object.entries(s.admin.members).map(([id,m])=>{let a=s.admin.grades[id];return [m.name,teams[m.team],roles[m.role],...(a||['','','','']),a?a.reduce((t,n)=>t+n,0):'',m.idea,m.reflection]})];let u=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));let l=document.createElement('a');l.href=u;l.download='Окно-5-оценки.csv';l.click();setTimeout(()=>URL.revokeObjectURL(u),5000);return}
if(k==='join'&&!val('role')){say('За этим столом все роли заняты');return}if(k==='join')Object.assign(a,{name:val('name'),role:num('role'),team:num('team')});
if(k==='draft'||k==='fix')Object.assign(a,{ids:[...document.querySelectorAll('[name=task]:checked')].map(x=>+x.value),aim:val('aim'),why:val('why')});
if(k==='review')Object.assign(a,{passed:$('#passed').dataset.ok==='true',note:val('note'),rating:num('rating'),bypass:num('bypass')});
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