export const teams=['А','Б','В','Г'], roles=['Владелец продукта','Scrum-мастер','Сборщик версии','Переговорщик','Тестировщик'];
export const goals=['Без пустых визитов','Меньше неявок','Сервис для всех','Разгрузить операторов'];
export const news=['Трём из десяти посетителей не хватает документов.','Четверть записавшихся пропускает визит.','Запись должна быть доступна без смартфона и при слабом зрении.','Половина времени операторов уходит на типовые вопросы.'];
export const scenarios=['Запишитесь завтра после 18:00 на субсидию ЖКУ. С собой только паспорт.','Запишитесь на субсидию ЖКУ и выясните, какие документы взять.','Перенесите завтрашнюю запись на другое свободное время.','Запишитесь без смартфона при слабом зрении.','Запишитесь сразу на две услуги и отметьте прибытие.'];
export const cards=[['Слоты по услуге',2],['Ближайшее свободное окно',2],['Оценка обслуживания',1],['Чек-лист документов',1],['Предпроверка документов',3],['Справочник услуг',2],['Напоминание о записи',1],['Перенос и отмена',2],['Лист ожидания',3],['Крупный шрифт',2],['Запись через оператора',3],['Запись за родственника',1],['Две услуги за визит',3],['Электронный талон и прибытие',2],['Частые вопросы',1]];
export const shocks=['Сокращение бюджета','Требование доступности','Переделка после ухода подрядчика','Оптимизация в час пик'];
export const stages=['Сбор команд','Теория','Планирование 1','Спринт 1','Review 1','Данные региона','Биржа','Планирование 2','Спринт 2','Review 2','Голосование','Вскрытие досье','Личная рефлексия'];
export const mins=[8,12,4,8,7,3,6,2,8,6,2,4,5];
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const seq=n=>Array.from({length:n},(_,i)=>i);
const activeTeams=s=>teams.map((_,i)=>i).filter(i=>Object.values(s.members).some(x=>x.team===i));
const targetTeam=(s,team)=>{const list=activeTeams(s);return list.length?list[(list.indexOf(team)+1)%list.length]:(team+1)%4};
function canDo(s,m,pref){if(!m)return false;if(pref.includes(m.role))return true;const mates=Object.values(s.members).filter(x=>x.team===m.team);if(mates.some(x=>pref.includes(x.role)))return false;if(mates.some(x=>x.role===0))return m.role===0;return true}
export function create(){const gs=shuffle(seq(4)),ss=shuffle(seq(4));return {phase:0,slide:0,started:Date.now(),pausedAt:0,members:{},grades:{},offers:[],form:'',spot:-1,groups:teams.map((_,i)=>{let hand=[...shuffle(seq(3)).slice(0,2),...seq(4).map(g=>shuffle([3+3*g,4+3*g,5+3*g])[0])];hand.push(...shuffle(seq(15).filter(c=>!hand.includes(c))).slice(0,2));return {hand,initial:[...hand],goal:gs[i],shock:ss[i],v:[null,null],draft:[[],[]],aim:['',''],why:'',retro:'',reviews:[null,null],vote:-1,trust:0,checks:0,trades:0}})}}
function ok(x,msg){if(!x)throw Error(msg)}
const str=(s,n=600)=>String(s??'').trim().slice(0,n);
export function act(s,id,a,host=false){const p=s.phase,m=s.members[id],g=m&&s.groups[m.team],r=p>=7?1:0,actTeams=activeTeams(s);
if(a.phase!==undefined)ok(a.phase===p,'Этап уже сменился');
if(host){if(a.k==='phase'){
const forward=a.n===p+1;
ok((forward||a.n===p-1)&&a.n>=0&&a.n<stages.length,'Недопустимый переход');
if(forward&&p===1)ok(actTeams.length>=1,'Нужен хотя бы один участник за столом');if(forward&&(p===3||p===8))ok(actTeams.every(i=>s.groups[i].v[r]),'Сначала зафиксируйте версии всех активных команд');if(forward&&(p===4||p===9))ok(actTeams.every(i=>s.groups[i].reviews[r]),'Дождитесь отзывов от всех активных команд');s.phase=a.n;s.preview=false;s.started=Date.now();s.pausedAt=0;s.spot=-1}
else if(a.k==='preview')s.preview=!s.preview;else if(a.k==='slide')s.slide=Math.max(0,Math.min(50,Number(a.n)||0));else if(a.k==='pause'){if(!s.started)s.started=Date.now();if(s.pausedAt){s.started+=Date.now()-s.pausedAt;s.pausedAt=0}else{s.pausedAt=Date.now()}}else if(a.k==='reset'){s.started=Date.now();s.pausedAt=0}else if(a.k==='spot'){ok(s.groups[a.n],'Выберите команду');s.spot=a.n} else if(a.k==='form'){ok(!a.url||/^https:\/\//i.test(a.url),'Нужна ссылка HTTPS');s.form=str(a.url,1000)}
else if(a.k==='check'){let from=s.groups[a.from],to=s.groups[a.to];ok(p===6&&from&&to&&from!==to&&!from.checks&&str(a.claim),'Проверка недоступна');from.checks=1;from.trust+=a.truth?1:-1;if(a.truth)to.trust--;from.claim=str(a.claim)}
else if(a.k==='grade'){ok(s.members[a.who]&&Array.isArray(a.scores)&&a.scores.length===4&&a.scores.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=[3,3,2,2][i]),'Проверьте оценку');s.grades[a.who]=a.scores}else throw Error('Неизвестная команда');return}
if(a.k==='join'){ok(p<=1&&teams[a.team]&&roles[a.role]&&str(a.name,50),'Проверьте имя, команду и роль');ok(!Object.entries(s.members).some(([key,x])=>key!==id&&x.team===a.team&&x.role===a.role),'Роль уже занята');s.members[id]={idea:'',reflection:'',...m,name:str(a.name,50),team:a.team,role:a.role};return}
ok(m,'Сначала выберите роль');
if(a.k==='draft'||a.k==='fix'){ok([2,3,7,8].includes(p)&&canDo(s,m,[0,2])&&!g.v[r],'Версия закрыта или нужна роль сборщика');const ids=[...new Set(a.ids)];ok(ids.every(c=>g.hand.includes(c)&&!(g.v[0]||[]).includes(c))&&ids.reduce((t,c)=>t+cards[c][1],0)<=(r?4:6),'Проверьте карты и бюджет');g.draft[r]=ids;g.aim[r]=str(a.aim);if(r)g.why=str(a.why);if(a.k==='fix'){ok([3,8].includes(p)&&g.aim[r]&&(!r||g.why),'Укажите цель и решение');g.v[r]=[...(r?g.v[0]:[]),...ids]}}
else if(a.k==='unfix'){
  ok([3,8].includes(p)&&canDo(s,m,[0,2])&&g.v[r],'Версия недоступна для изменения');
  g.v[r]=null;
}
else if(a.k==='unreview'){
  ok([4,9].includes(p)&&canDo(s,m,[4]),'Сейчас тест закрыт');
  const team=targetTeam(s,m.team), target=s.groups[team];
  ok(target.reviews[r],'Отзыв ещё не зафиксирован');
  g.reviewEdits??={};
  g.reviewEdits[r]={team,...target.reviews[r]};
  target.reviews[r]=null;
}
else if(a.k==='unvote'){
  ok(p===10&&canDo(s,m,[0])&&g.vote>=0,'Голос недоступен для изменения');
  g.vote=-1;
}
else if(a.k==='review'){ok(canDo(s,m,[4])&&[4,9].includes(p),'Сейчас тест закрыт');let t=s.groups[targetTeam(s,m.team)];ok(!t.reviews[r],'Отзыв уже передан');ok(Number.isInteger(a.rating)&&a.rating>=1&&a.rating<=5&&str(a.note),'Заполните отзыв');t.reviews[r]={rating:a.rating,note:str(a.note),passed:!!a.passed,bypass:Math.min(3,Math.max(0,Number(a.bypass)||0))};if(g.reviewEdits)delete g.reviewEdits[r]}
else if(a.k==='retro'){ok(p===5&&canDo(s,m,[1]),'Ретроспективу записывает Scrum-мастер');g.retro=str(a.note)}
else if(a.k==='offer'){let t=s.groups[a.to];ok(p===6&&canDo(s,m,[3])&&t&&g!==t&&actTeams.includes(a.to)&&g.trades<2&&t.trades<2&&free(g,a.card),'Обмен недоступен');s.offers=s.offers.filter(o=>o.from!==m.team);s.offers.push({from:m.team,to:a.to,card:a.card})}
else if(a.k==='accept'){let idx=s.offers.findIndex(o=>o.from===a.from&&o.to===m.team),o=s.offers[idx],other=o&&s.groups[o.from];ok(p===6&&canDo(s,m,[3])&&o&&g.trades<2&&other.trades<2&&free(other,o.card)&&free(g,a.card)&&!g.hand.includes(o.card)&&!other.hand.includes(a.card),'Обмен невозможен: проверьте лимит и дубликаты');other.hand[other.hand.indexOf(o.card)]=a.card;g.hand[g.hand.indexOf(a.card)]=o.card;g.trades++;other.trades++;s.offers=s.offers.filter(x=>![m.team,o.from].includes(x.from))}
else if(a.k==='vote'){ok(p===10&&canDo(s,m,[0])&&teams[a.to]&&actTeams.includes(a.to)&&a.to!==m.team&&g.vote===-1,'Голос недоступен');g.vote=a.to}
else if(a.k==='idea'){ok(p>=7&&p<=8,'Время планирования прошло');m.idea=str(a.note)}
else if(a.k==='reflection'){ok(p===12,'Рефлексия в финале');m.reflection=str(a.note)}
else throw Error('Действие недоступно')}
function free(g,c){return g.hand.includes(c)&&!(g.v[0]||[]).includes(c)}
export function result(s,i){const g=s.groups[i],v=g.reviews[1],base=v?(v.passed?4:0)+(g.v[1]||[]).filter(c=>c>=3&&Math.floor((c-3)/3)===g.goal).length+(v.rating<=2?1:v.rating===3?2:3):0;let votes=s.groups.filter(x=>x.vote===i).length;return {base,votes,total:base+votes+g.trust}}
export function visible(s,id){let p=s.phase,m=s.members[id],actTeams=activeTeams(s),t=m?targetTeam(s,m.team):0;const expose=(g,i)=>({goal:g.goal,shock:g.shock,initial:g.initial,versions:g.v,review:g.reviews[1],trust:g.trust,...result(s,i)});
const pub={preview:!!s.preview,phase:p,slide:s.slide,started:s.started||0,pausedAt:s.pausedAt||0,spot:s.spot,form:p===12?s.form:'',active:actTeams,roster:Object.values(s.members).map(({team,role})=>({team,role})),ready:s.groups.map(g=>({v:g.v.map(Boolean),review:g.reviews.map(Boolean)})),shown:s.spot>=0?s.groups[s.spot].reviews[p>=9?1:0]?.note||'':'',final:p>=11?s.groups.map(expose):null};
if(!m)return pub;const g=s.groups[m.team];return {...pub,me:m,group:{...g,goal:p>=5?g.goal:null,shock:p>=7?g.shock:null},incoming:s.offers.filter(o=>o.to===m.team).map(o=>o.from),test:canDo(s,m,[4])&&[4,9].includes(p)?{team:t,cards:s.groups[t].v[p===9?1:0]||[],scenario:p===9?s.groups[t].goal+1:0,done:!!s.groups[t].reviews[p===9?1:0],review:s.groups[t].reviews[p===9?1:0],draft:g.reviewEdits?.[p===9?1:0]?.team===t?g.reviewEdits[p===9?1:0]:null}:null}}
