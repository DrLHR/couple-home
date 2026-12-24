// Feature controllers share the authenticated API, render lifecycle and escaping helpers.
const DAILY_HINT='两个人都写完，答案才会一起亮出来哦 ♡',ROOM_DECOR=[['cushion','奶油小软垫','☁',0],['plant','窗边小绿植','♧',50],['rug','心形小地毯','♡',100],['lamp','晚安小夜灯','☾',200],['photo','我们的合影框','▧',300],['stars','星星小挂饰','✧',500]];
let calendarView=today().slice(0,7),calendarSelected='';
function renderTogether(){
 const daily=state.daily||{},day=state.dailyPrompt?.day||today(),row=daily[day],mine=row?.answers?.[me?.slot];$('#daily-question').textContent=state.dailyPrompt?.question||row?.question||'登录后，今天的问题就在这里等你。';
 renderContent('#daily-answers',row?.revealed?[1,2].map(k=>`<div class="answer-note"><strong>${esc(state.names[k-1])}</strong><p>${esc(row.answers[k]?.text)}</p></div>`).join(''):`<p class="form-help">${mine?'你已回答，等对方也写下心里话 ♡':DAILY_HINT}</p>${mine?`<div class="answer-note"><strong>我的答案</strong><p>${esc(mine.text)}</p></div>`:''}`);
 $('#answer-daily').textContent=mine?'修改我的答案 ♡':'写下我的答案 ♡';
 const ideas=state.dateIdeas||[],draw=ideas.find(x=>x.id===state.dateDraw?.id);renderContent('#drawn-idea',draw?`<span>这次一起去做</span><strong>${esc(draw.text)}</strong><small>${draw.done?'已经一起完成 ♡':'由 '+esc(state.names[(state.dateDraw.by||1)-1])+' 抽到'}</small>`:'<span>罐子里装着下一次期待</span><strong>先放入你们的第一个小点子。</strong>');
 renderContent('#shared-ideas',ideas.length?ideas.slice(-5).reverse().map(x=>`<div class="compact-row"><span>${x.done?'✓ ':''}${esc(x.text)}${x.storyId?'<small>已关联故事</small>':''}${x.photoId?'<small>已关联照片</small>':''}</span>${x.done?(me?.canManagePasswords?`<button class="text-button" data-idea-remove-done="${esc(x.id)}">删除</button>`:''):`<button class="text-button" data-finish-idea="${esc(x.id)}">完成并收藏 →</button>`}</div>`).join(''):'<p class="form-help">例如：一起做早餐、找一家小书店、夜里散一次步。</p>');
 document.querySelectorAll('[data-finish-idea]').forEach(b=>b.onclick=()=>finishIdea(b.dataset.finishIdea));
 document.querySelectorAll('[data-idea-remove-done]').forEach(b=>b.onclick=()=>confirmIdeaRemove(b.dataset.ideaRemoveDone));
 // 话题抽签匣：想聊却没空聊的话题攒起来，见面抽一张当面聊。
 const topics=state.topics||[],topicDraw=topics.find(x=>x.id===state.topicDraw?.id);
 renderContent('#drawn-topic',topicDraw?`<span>这次聊聊</span><strong>${esc(topicDraw.text)}</strong><small>${topicDraw.done?'已经聊过啦 ♡':'由 '+esc(state.names[(state.topicDraw.by||1)-1])+' 抽到'}</small>`:'<span>匣子里装着想和你说的话</span><strong>先放入你们想聊的第一个话题。</strong>');
 renderContent('#topic-list',topics.length?topics.slice(-5).reverse().map(x=>`<div class="compact-row"><span>${x.done?'✓ ':''}${esc(x.text)}</span>${x.done?(me?.canManagePasswords?`<button class="text-button" data-topic-remove="${esc(x.id)}">删除</button>`:''):`<button class="text-button" data-topic-done="${esc(x.id)}">聊过了 ✓</button>`}</div>`).join(''):'<p class="form-help">例如：我们以后的家要几只猫、那件一直没聊完的事。</p>');
 document.querySelectorAll('[data-topic-done]').forEach(b=>b.onclick=async()=>{if(!needReady())return;b.disabled=true;try{await mutate('distance.done',{list:'topics',id:b.dataset.topicDone,done:true});toast('这个话题，我们聊过啦 ♡')}catch(e){toast(e.message);b.disabled=false}});
 document.querySelectorAll('[data-topic-remove]').forEach(b=>b.onclick=()=>confirmTopicRemove(b.dataset.topicRemove));
 const allEvents=(state.calendar||[]).filter(e=>e.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)),meeting=allEvents.find(e=>e.type==='meet');renderContent('#meeting-countdown',meeting?`<span>距离「${esc(meeting.title)}」</span><strong>${daynum(meeting.date)-daynum(today())===0?'就是今天':daynum(meeting.date)-daynum(today())+' 天'}</strong>`:'<span>宝宝我们一个在天津，一个在上海，每一次见面，每一次纪念，都值得期待。</span>');
 renderSharedCalendar();
 renderContent('#coupon-list',(state.coupons||[]).length?[...state.coupons].reverse().map(c=>`<article class="little-coupon ${c.status==='redeemed'?'redeemed':''}"><small>${esc(state.names[c.from-1])} → ${esc(state.names[c.to-1])}</small><h4>${esc(c.title)}</h4><p>${esc(c.note)}</p><div><span>${{available:'等待领取',claimed:'已领取 · 等一起兑现',redeemed:'已兑现 ♡'}[c.status]||''}</span>${c.status==='available'&&c.to===me?.slot?`<button class="text-button" data-claim-coupon="${esc(c.id)}">收下这份心意 →</button>`:c.status==='claimed'&&c.from===me?.slot?`<button class="text-button" data-redeem-coupon="${esc(c.id)}">我们已兑现 ✓</button>`:''}${c.status==='redeemed'&&me?.canManagePasswords?`<button class="text-button" data-remove-coupon="${esc(c.id)}">删除</button>`:''}</div></article>`).join(''):'<p class="form-help">第一张小券，想送对方什么？</p>');
 for(const b of document.querySelectorAll('[data-remove-coupon]'))b.onclick=()=>confirmCouponRemove(b.dataset.removeCoupon);
 for(const [attribute,kind]of [['claim','coupon.claim'],['redeem','coupon.redeem']])document.querySelectorAll(`[data-${attribute}-coupon]`).forEach(b=>b.onclick=async()=>{b.disabled=true;try{await mutate(kind,{id:b.dataset[attribute+'Coupon']});toast('这份心意已经同步 ♡')}catch(e){toast(e.message);b.disabled=false}});
 renderPetRoom(roomPreview||state.pet.room||{theme:'cream',items:['cushion']});$('#room-unlocks').textContent=`已解锁 ${ROOM_DECOR.filter(x=>state.pet.xp>=x[3]).length} / ${ROOM_DECOR.length} 件装饰 · 共同成长值 ${state.pet.xp}`;
 renderPrivateCorners();
 if(!$('#memory-month').value)$('#memory-month').value=today().slice(0,7);$('#memory-month').max=today().slice(0,7);
 renderBookContents();
}
// Reflect the same yearly dates as the dashboard without storing duplicates
// or counting them towards the 300 one-off appointments.
function calendarEntries(month) {
 const rows = [];
 for (const row of state.calendar || []) {
  const birthday=row.type==='birthday';
  const date=birthday?annualOccurrence(row.date,Number(month.slice(0,4))):row.date;
  if (date.startsWith(month)) rows.push({...row,date,annual:false,...(birthday?{original:row.date}:{})});
 }
 const anniversaries = [...(state.anniversaries || [])];
 if (state.start) anniversaries.push({ id:'start', title:'我们的恋爱纪念日', date:state.start });
 const year = Number(month.slice(0,4));
 for (const row of anniversaries) {
  const date = annualOccurrence(row.date, year);
  if (date.startsWith(month)) rows.push({ id:row.id, date, title:row.title, note:'', annual:true });
 }
 return rows.sort((a, b) => a.date.localeCompare(b.date));
}

function calendarEventRow(row) {
 const id = esc(row.id), title = esc(row.title);
 const kind = row.annual ? '每年 · 纪念日' : {meet:'相见',date:'约会',birthday:'每年 · 生日',other:'日常'}[row.type];
 const actions = row.annual
  ? `<button type="button" class="text-button" data-calendar-annual="${id}" aria-label="修改纪念日「${title}」">修改</button>`
  : `<button type="button" class="text-button" data-edit-event="${id}" aria-label="编辑约定「${title}」">编辑</button>
    <button type="button" class="remove" data-remove-event="${id}" aria-label="移除约定「${title}」">移除</button>`;
 return `<div class="compact-row calendar-row${row.annual ? ' calendar-annual' : ''}">
   <span><strong>${title}</strong><small>${esc(row.date)} · ${kind}${row.note ? ' · ' + esc(row.note) : ''}</small></span>
   <div class="calendar-actions">${actions}</div></div>`;
}

function renderSharedCalendar() {
 const [year, month] = calendarView.split('-').map(Number);
 const first = new Date(calendarView + '-01T00:00:00Z');
 const offset = (first.getUTCDay() + 6) % 7;
 first.setUTCMonth(month, 0);
 const days = first.getUTCDate(), now = today();
 $('#calendar-all').hidden = !calendarSelected;
 $('#calendar-month').textContent = `${year} 年 ${month} 月`;
 $('#calendar-prev').disabled = calendarView <= '0001-01';
 $('#calendar-next').disabled = calendarView >= '9999-12';
 const picker = $('#calendar-jump');
 if (picker && picker.dataset.month !== calendarView) {
  picker.value = calendarView;
  picker.dataset.month = calendarView;
 }
 const events = calendarEntries(calendarView);
 const counts = new Map();
 for (const event of events) {
  const count = counts.get(event.date) || {once:0, annual:0};
  count[event.annual ? 'annual' : 'once']++;
  counts.set(event.date, count);
 }
 const grid = ['一','二','三','四','五','六','日'].map(x => `<span class="calendar-weekday">${x}</span>`).join('') +
  '<span></span>'.repeat(offset) +
  Array.from({length:days}, (_, i) => {
   const day = calendarView + '-' + String(i + 1).padStart(2, '0');
   const {once, annual} = counts.get(day) || {};
   const classes = ['calendar-day', now === day && 'is-today', day === calendarSelected && 'selected',
    once && 'has-event', annual && 'has-annual'].filter(Boolean).join(' ');
   const label = day + (once ? '，' + once + '项约定' : '') + (annual ? '，' + annual + '个纪念日' : '');
   return `<button class="${classes}" type="button" data-calendar-date="${day}" aria-pressed="${day === calendarSelected}"
    ${now === day ? 'aria-current="date"' : ''} aria-label="${label}">${i + 1}${once ? '<i class="event-mark"></i>' : ''}${annual ? '<i class="annual-mark"></i>' : ''}</button>`;
  }).join('');
 renderContent('#calendar-grid', grid);
 document.querySelectorAll('[data-calendar-date]').forEach(button => button.onclick = () => {
  showCalendarDate(button.dataset.calendarDate);
  $(`[data-calendar-date="${calendarSelected}"]`)?.focus({preventScroll:true});
 });
 const selected = calendarSelected ? events.filter(event => event.date === calendarSelected) : events;
 const empty = calendarSelected ? '这一天还留着空白，写下一个期待吧。' : '这个月还没有约定，写下一个期待吧。';
 renderContent('#calendar-events', (calendarSelected ? `<small>${esc(calendarSelected)} 的约定</small>` : '') +
  (selected.length ? selected.map(calendarEventRow).join('') : `<p class="form-help">${empty}</p>`));
 document.querySelectorAll('[data-calendar-annual]').forEach(button => button.onclick = () => {
  const id = button.dataset.calendarAnnual;
  if (id === 'start') editSettings();
  else LittleDaysDashboard.editDate(id);
 });
 const byId = new Map(selected.filter(row => !row.annual).map(row => [row.id, row.original?{...row,date:row.original}:row]));
 document.querySelectorAll('[data-edit-event]').forEach(button => button.onclick = () => {
  calendarForm(byId.get(button.dataset.editEvent));
 });
 document.querySelectorAll('[data-remove-event]').forEach(button => button.onclick = async () => {
  const event = byId.get(button.dataset.removeEvent);
  if (!event || !needReady() || !confirm('要从两个人的日历中移除「' + event.title + '」吗？')) return;
  button.disabled = true;
  try {
   await mutate('calendar.remove', {id:event.id, expected:calendarSnapshot(event)});
   toast('已移除这条约定。');
  } catch (error) {
   if (error.status===409) {
    const generation=sessionGeneration;
    await refreshNow().catch(()=>{});
    if (generation===sessionGeneration) toast('约定已有变化，已停止移除。请核对最新内容。');
   } else if (!error.stale) toast(error.message);
  } finally {
   button.disabled = false;
  }
 });
}
function answerDaily(day=state.dailyPrompt?.day||today()){if(!needReady())return;const question=state.daily?.[day]?.question||state.dailyPrompt?.question||'今天想分享什么？';modal(day===today()?'今天，也想多了解你一点':'补上那天，想对你说的话');form(`<p class="form-help">${esc(day)} · ${esc(question)}<br>${DAILY_HINT}</p><label class="form-field">我的答案<textarea name="answer" required maxlength="1000">${esc(state.daily?.[day]?.answers?.[me.slot]?.text||'')}</textarea></label>`,async d=>{await mutate('daily.answer',{day,answer:d.get('answer')});close();toast('答案已收藏，等两颗心一起打开 ♡')})}
$('#answer-daily').onclick=()=>answerDaily();
$('#daily-history').onclick=()=>{if(!needReady())return;modal('慢慢了解你的每一天',Object.entries(state.daily||{}).sort(([a],[b])=>b.localeCompare(a)).map(([day,row])=>`<article class="answer-note"><small>${esc(day)}</small><h4>${esc(row.question)}</h4>${row.revealed?[1,2].map(k=>`<p><strong>${esc(state.names[k-1])}：</strong>${esc(row.answers[k]?.text)}</p>`).join(''):`<p>${row.answers[me.slot]?'我的答案：'+esc(row.answers[me.slot].text):'你还没有留下答案。'}</p><small>双方回答后，会一起打开。</small>`}${!row.revealed&&!row.answers[me.slot]?`<button class="text-button" data-answer-day="${esc(day)}">补上我的答案 →</button>`:''}</article>`).join('')||'<p class="form-help">从今天的一问一答开始。</p>');document.querySelectorAll('[data-answer-day]').forEach(b=>b.onclick=()=>{close();answerDaily(b.dataset.answerDay)})};
function confirmCouponRemove(cid){
 const coupon=(state.coupons||[]).find(c=>c.id===cid);
 if(!coupon)return;
 modal('把这张小券永远收走吗？','<p class="answer-note">'+esc(coupon.title)+'</p><p class="form-help">它已经兑现过啦。删除后不会再出现在任何地方，包括回忆册，也没办法恢复。</p><div class="form-actions"><button class="outline" id="coupon-keep">留下它</button><button class="primary" id="coupon-remove-ok">确认删除</button></div>');
 $('#coupon-keep').onclick=close;
 const ok=$('#coupon-remove-ok');
 ok.onclick=async()=>{
  if(ok.disabled)return;
  ok.disabled=true;$('#modal').dataset.busy='1';
  try{await mutate('coupon.remove',{id:cid});$('#modal').dataset.busy='0';close();toast('这张小券已收好，兑现过的回忆还在心里 ♡')}
  catch(e){$('#modal').dataset.busy='0';if(!e.stale)toast(e.message)}
  finally{ok.disabled=false}
 };
}
function confirmTopicRemove(tid){
 const row=(state.topics||[]).find(x=>x.id===tid);if(!row)return;
 modal('把这条聊过的话题收走吗？','<p class="answer-note">'+esc(row.text)+'</p><p class="form-help">已经聊过啦，删掉让匣子更清爽。删除后不会出现在任何地方，也没办法恢复。</p><div class="form-actions"><button class="outline" id="topic-keep">留下它</button><button class="primary" id="topic-remove-ok">确认删除</button></div>');
 $('#topic-keep').onclick=close;
 const ok=$('#topic-remove-ok');
 ok.onclick=async()=>{if(ok.disabled)return;ok.disabled=true;$('#modal').dataset.busy='1';
  try{await mutate('distance.remove',{list:'topics',id:tid});$('#modal').dataset.busy='0';close();toast('收好啦，这个话题我们聊过了 ♡')}
  catch(err){$('#modal').dataset.busy='0';if(!err.stale)toast(err.message)}finally{ok.disabled=false}};
}
function confirmIdeaRemove(iid){
 const row=(state.dateIdeas||[]).find(x=>x.id===iid);if(!row)return;
 if(!confirm(row.done?'把这条已完成的灵感删除吗？它不会再出现在任何地方。':'移除自己写下的这个未完成灵感吗？'))return;
 mutate('idea.remove',{id:iid}).catch(e=>toast(e.message));
}
$('#add-topic').onclick=()=>{if(!needReady())return;modal('往抽签匣里，放一个话题');form(field('想和对方聊什么？','text','text','','required maxlength="200" placeholder="一直想聊却总被日常打断的那件事"'),async d=>{await mutate('distance.add',{list:'topics',id:uid(),text:d.get('text')});close();toast('这个话题放进匣子了，见面抽到就聊 ♡')})};
$('#draw-topic').onclick=async()=>{if(!needReady())return;try{await mutate('topic.draw',{});toast('抽到啦，见面记得当面聊哦 ♡')}catch(e){toast(e.message)}};
function allSharedIdeas(){if(!needReady())return;modal('灵感罐里的每一次期待','<label class="form-field">查看<select id="idea-filter"><option value="open">还想一起做的</option><option value="done">已经一起完成的</option><option value="all">全部灵感</option></select></label><div id="all-idea-list"></div>');const paint=()=>{const filter=$('#idea-filter').value,ideas=[...(state.dateIdeas||[])].reverse().filter(x=>filter==='all'||(filter==='done'?x.done:!x.done));$('#all-idea-list').innerHTML=ideas.length?ideas.map(x=>`<article class="answer-note"><p>${esc(x.text)}</p><small>${esc(state.names[x.by-1])}放入 · ${x.done?'已完成':'待一起实现'}</small><div class="feature-toolbar"><button class="text-button" data-manage-idea="${esc(x.id)}">${x.done?'查看或调整回忆关联 →':'完成并关联回忆 →'}</button>${!x.done&&x.by===me.slot?`<button class="text-button" data-remove-idea="${esc(x.id)}">移除这个灵感</button>`:''}${x.done&&me?.canManagePasswords?`<button class="text-button" data-remove-idea="${esc(x.id)}">删除这条灵感</button>`:''}</div>${x.done?`<button class="text-button" data-view-idea="${esc(x.id)}">翻开这段回忆 ♡</button>`:''}</article>`).join(''):'<p class="form-help">这个分类还没有灵感，去放入一个新的期待吧。</p>';document.querySelectorAll('[data-manage-idea]').forEach(b=>b.onclick=()=>{close();finishIdea(b.dataset.manageIdea)});document.querySelectorAll('[data-view-idea]').forEach(b=>b.onclick=()=>{const idea=state.dateIdeas.find(x=>x.id===b.dataset.viewIdea),story=state.stories.find(x=>x.id===idea.storyId),photo=state.photos.find(x=>x.id===idea.photoId);close();modal('那次，我们一起',`<h3>${esc(idea.text)}</h3>${story?`<article class="answer-note"><small>${esc(story.date)}</small><h4>${esc(story.title)}</h4><p>${esc(story.text)}</p></article>`:''}${photo?`<img class="upload-preview" data-photo-id="${esc(photo.id)}" src="${photoSource(photo.id)}" alt="${esc(photo.caption)}"><p>${esc(photo.caption)}</p>`:''}${!story&&!photo?'<p class="form-help">这段约会还没有可查看的故事或照片，可以返回灵感罐补充关联。</p>':''}`);loadPagesPhotos()});document.querySelectorAll('[data-remove-idea]').forEach(b=>b.onclick=async()=>{const row=state.dateIdeas.find(y=>y.id===b.dataset.removeIdea);if(!confirm(row?.done?'把这条已完成的灵感删除吗？它不会再出现在任何地方。':'移除自己写下的这个未完成灵感吗？'))return;try{await mutate('idea.remove',{id:b.dataset.removeIdea});paint()}catch(e){toast(e.message)}})};$('#idea-filter').onchange=paint;paint()}
$('#all-shared-ideas').onclick=allSharedIdeas;
$('#add-shared-idea').onclick=()=>{if(!needReady())return;modal('往灵感罐里，放一点期待');form(field('下次想一起做什么？','text','text','','required maxlength="150" placeholder="一起逛一家从未去过的小书店"'),async d=>{await mutate('idea.add',{id:uid(),text:d.get('text')});close();toast('一个新的期待，放进罐子了 ♡')})};
$('#draw-shared-idea').onclick=async()=>{if(!needReady())return;try{await mutate('idea.draw',{});toast('就选这一个，一起去吧 ♡')}catch(e){toast(e.message)}};
function finishIdea(id){const idea=state.dateIdeas.find(x=>x.id===id);if(!idea)return;
 const expected={done:idea.done,storyId:idea.storyId||'',photoId:idea.photoId||''};
 modal('把约会变成一段回忆');form('<p class="form-help">先在故事或相册里收藏这次约会，再在这里关联；也可以先标记完成。</p><label class="form-field">关联故事<select name="storyId"><option value="">暂不关联</option>'+state.stories.map(x=>`<option value="${esc(x.id)}" ${x.id===idea.storyId?'selected':''}>${esc(x.title)}</option>`).join('')+'</select></label><label class="form-field">关联照片<select name="photoId"><option value="">暂不关联</option>'+state.photos.map(x=>`<option value="${esc(x.id)}" ${x.id===idea.photoId?'selected':''}>${esc(x.caption||'一张合照')}</option>`).join('')+'</select></label>',async d=>{const payload={id,expected};for(const key of['storyId','photoId'])if(d.get(key))payload[key]=d.get(key);await mutate('idea.done',payload);close();toast(idea.done?'回忆关联已更新 ♡':'又一起完成了一件小事 ♡')})}
function showCalendarDate(value) {
 const month = value.slice(0,7);
 const date = value.length === 7 ? value + '-01' : value;
 const parsed = new Date(date + 'T00:00:00Z');
 if (![7,10].includes(value.length) || !/^\d{4}-(0[1-9]|1[0-2])-\d\d$/.test(date) || month < '0001-01' ||
  !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date) return false;
 calendarView = month;
 calendarSelected = value.length === 7 ? '' : date;
 renderSharedCalendar();
 return true;
}

function calendarSnapshot({title, date, type, note}) {
 return {title, date, type, note:note || ''};
}

function calendarForm(event) {
 if (!needReady()) return;
 const id = event?.id, expected = event && calendarSnapshot(event);
 const date = event?.date || calendarSelected || (calendarView === today().slice(0,7) ? today() : calendarView + '-01');
 const types = {meet:'下一次相见', date:'约会', birthday:'生日（每年）', other:'日常小约定'};
 const options = Object.entries(types).map(([type, label]) =>
  `<option value="${type}" ${event?.type === type ? 'selected' : ''}>${label}</option>`).join('');
 modal(event ? '修改这次约定' : '把下一次期待，写进日历');
 form(field('约定的名字', 'title', 'text', event?.title || '', 'required maxlength="60"') +
  field('日期', 'date', 'date', date, 'required min="0001-01-01" max="9999-12-31"') +
  `<label class="form-field">这是什么日子？<select name="type">${options}</select></label>
   <label class="form-field">想补充的话<textarea name="note" maxlength="500">${esc(event?.note || '')}</textarea></label>
   <p class="form-help">生日从填写的年份开始每年提醒。2 月 29 日遇到平年会提前到 2 月 28 日。其他约定只记当日。</p>`,
 async data => {
  const fields = Object.fromEntries(data);
  if (event) await mutate('calendar.edit', {id, expected, ...fields});
  else await mutate('calendar.add', {id:uid(), ...fields});
  const occurrence=fields.type==='birthday'?annualOccurrence(fields.date,Number(calendarView.slice(0,4))):'';
  showCalendarDate(occurrence||fields.date);
  close();
  toast(event ? '已更新两个人的约定 ♡' : '这一份期待，两个人都能看见 ♡');
 });
 $('#active-form button[type="submit"]').textContent=event?'保存修改':'加入日历';
}

for (const [selector, diff] of [['#calendar-prev', -1], ['#calendar-next', 1]]) {
 $(selector).onclick = () => showCalendarDate(adjacentMonth(calendarView, diff));
}
$('#calendar-today').onclick = () => showCalendarDate(today());
$('#calendar-all').onclick = () => showCalendarDate(calendarView);
const monthPicker = $('#calendar-jump');
if (monthPicker) monthPicker.onchange = () => {
 if (monthPicker.value.length !== 7 || !showCalendarDate(monthPicker.value)) {
  monthPicker.value = calendarView;
  toast('请选择有效月份。');
 }
};
$('#add-calendar').onclick = () => calendarForm();
$('#add-coupon').onclick=()=>{if(!needReady())return;modal('做一张，只送给你的小券');form(field('小券的名字','title','text','','required maxlength="40" placeholder="一个长长的拥抱券"')+'<label class="form-field">怎么兑现这份心意？<textarea name="note" maxlength="300" placeholder="等你愿意的时候，我们一起兑现。"></textarea></label><p class="form-help">送给另一位成员。对方领取后，由送出的人确认兑现；不涉及付费或金钱交易。</p>',async d=>{await mutate('coupon.add',{id:uid(),...Object.fromEntries(d)});close();toast('这份心意，已经送到小屋里 ♡')})};
// 小档案：自由条目，两个人都能写自己和对方的；整份清空只有管理员。
const CORNER_LEGACY=[['nickname','希望对方怎样叫我'],['food','喜欢的食物或口味'],['avoid','忌口和希望被照顾的习惯'],['surprise','想收到的小惊喜']];
const CORNER_LABELS=['希望对方怎样叫我','喜欢的食物或口味','忌口和希望被照顾的习惯','想收到的小惊喜','最近的小心愿','压力大时想被怎样对待','睡前的小习惯'];
function cornerEntries(profile){
 if(Array.isArray(profile?.items))return profile.items;
 if(!profile||typeof profile!=='object')return [];
 return CORNER_LEGACY.filter(([key])=>profile[key]).map(([key,label])=>({id:'legacy-'+key,label,value:profile[key],by:0}));
}
function renderPrivateCorners(){
 const admin=me?.canManagePasswords;
 renderContent('#private-corners',[1,2].map(k=>{
  const entries=cornerEntries(state.corners?.[k]);
  return `<div class="corner-profile"><div class="corner-head"><strong>${esc(state.names[k-1])}${k===me?.slot?'（我）':''}</strong><span class="corner-tools"><button class="text-button" data-corner-add="${k}">＋ 添加一条</button>${admin&&entries.length?`<button class="text-button" data-corner-clear="${k}">清空档案</button>`:''}</span></div>${entries.length?`<dl>${entries.map(e=>`<div class="corner-entry"><dt>${esc(e.label)}</dt><dd><span>${esc(e.value)}</span><span class="corner-entry-tools"><button class="text-button" data-corner-edit="${k}:${esc(e.id)}">编辑</button><button class="text-button" data-corner-remove="${k}:${esc(e.id)}">删除</button></span></dd></div>`).join('')}</dl>`:'<p class="form-help">这份小档案还空着，写下第一条吧 ♡</p>'}</div>`;
 }).join(''));
 document.querySelectorAll('[data-corner-add]').forEach(b=>b.onclick=()=>cornerEntryForm(Number(b.dataset.cornerAdd)));
 document.querySelectorAll('[data-corner-edit]').forEach(b=>b.onclick=()=>{const [slot,id]=String(b.dataset.cornerEdit).split(':');const e=cornerEntries(state.corners?.[slot]).find(x=>x.id===id);if(e)cornerEntryForm(Number(slot),e)});
 document.querySelectorAll('[data-corner-remove]').forEach(b=>b.onclick=()=>{const [slot,id]=String(b.dataset.cornerRemove).split(':');confirmCornerRemove(Number(slot),id)});
 document.querySelectorAll('[data-corner-clear]').forEach(b=>b.onclick=()=>confirmCornerClear(Number(b.dataset.cornerClear)));
}
function cornerEntryForm(slot,entry){
 if(!needReady())return;
 modal((entry?'修改 ':'写进 ')+state.names[slot-1]+' 的小档案');
 form('<p class="form-help">两个人都可以写这里哦。条目名称随你定，写下让彼此更懂你的小事吧 ♡</p>'+
  field('这一条叫什么','label','text',entry?.label||'','required maxlength="30" list="corner-labels"')+
  '<datalist id="corner-labels">'+CORNER_LABELS.map(x=>`<option value="${esc(x)}">`).join('')+'</datalist>'+
  `<label class="form-field">内容<textarea name="value" required maxlength="500" placeholder="想到什么就写什么">${esc(entry?.value||'')}</textarea></label>`,
  async d=>{
   const label=d.get('label'),value=d.get('value');
   if(entry)await mutate('corner.entry.edit',{slot,id:entry.id,label,value,expected:{label:entry.label,value:entry.value}});
   else await mutate('corner.entry.add',{slot,id:uid(),label,value});
   close();toast(entry?'这一条改好啦 ♡':'又多了一条小档案 ♡');
  });
}
function confirmCornerRemove(slot,id){
 const e=cornerEntries(state.corners?.[slot]).find(x=>x.id===id);if(!e)return;
 modal('删除这一条小档案？','<p class="answer-note">'+esc(e.label)+'：'+esc(e.value)+'</p><p class="form-help">删除后会同步到两台设备，想好了再删哦。</p><div class="form-actions"><button class="outline" id="corner-keep">留下它</button><button class="primary" id="corner-remove-ok">确认删除</button></div>');
 $('#corner-keep').onclick=close;
 const ok=$('#corner-remove-ok');
 ok.onclick=async()=>{if(ok.disabled)return;ok.disabled=true;$('#modal').dataset.busy='1';
  try{await mutate('corner.entry.remove',{slot,id,expected:{label:e.label,value:e.value}});$('#modal').dataset.busy='0';close();toast('已删除')}
  catch(err){$('#modal').dataset.busy='0';if(!err.stale)toast(err.message)}finally{ok.disabled=false}};
}
function confirmCornerClear(slot){
 modal('把 '+state.names[slot-1]+' 的整份小档案清空？','<p class="form-help">清空后会恢复到最初的样子，一条都不剩，没办法恢复哦。</p><div class="form-actions"><button class="outline" id="corner-keep">先留着</button><button class="primary" id="corner-clear-ok">确认清空</button></div>');
 $('#corner-keep').onclick=close;
 const ok=$('#corner-clear-ok');
 ok.onclick=async()=>{if(ok.disabled)return;ok.disabled=true;$('#modal').dataset.busy='1';
  try{await mutate('corner.clear',{slot});$('#modal').dataset.busy='0';close();toast('档案已清空，随时重新开始 ♡')}
  catch(err){$('#modal').dataset.busy='0';if(!err.stale)toast(err.message)}finally{ok.disabled=false}};
}
$('#edit-corner').onclick=()=>cornerEntryForm(me?.slot||1);
let roomPreview=null;
function roomDecorations(room) {
 return ROOM_DECOR.filter(([id])=>room.items.includes(id)).map(([id,name])=>{
  const x=room.layout?.[id];
  const position=Number.isInteger(x)?' style="left:'+x+'%;right:auto;translate:-50% 0"':'';
  return '<div class="room-object decor-'+id+'" role="img" aria-label="'+name+'"'+position+'><span></span></div>';
 }).join('');
}
function renderPetRoom(room){
 const decor=roomDecorations(room),main=$('.pet-scene');main.dataset.theme=room.theme;renderContent('#main-room-decor',decor);
 const scene=$('#pet-room-scene');scene.className='pet-room-scene '+room.theme;scene.dataset.theme=room.theme;
 renderContent('#pet-room-scene',`<div class="room-window">✧ ☾ ✧</div><div class="room-decoration-layer">${decor}</div><div class="room-resident">${petArt(state.pet)}</div>`);
 const preview=$('#decor-preview');if(preview){preview.className='pet-room-scene '+room.theme;preview.dataset.theme=room.theme;renderContent('#decor-preview',scene.innerHTML)}
 renderPet();
}
$('#decorate-room').onclick=()=>{
 if(!needReady())return;const room=state.pet.room||{theme:'cream',items:['cushion']};
 const expected={theme:room.theme,items:[...room.items],layout:{...room.layout}};
 modal('慢慢布置，一个暖暖的小窝');
 form('<div id="decor-preview" class="pet-room-scene" aria-label="小屋实时预览"></div><label class="form-field">小窝的颜色<select name="theme">'+[['cream','奶油色的午后'],['rose','蜜桃色的晚霞'],['sage','抹茶色的清晨']].map(([value,name])=>`<option value="${value}" ${value===room.theme?'selected':''}>${name}</option>`).join('')+'</select></label><div class="decor-picker">'+ROOM_DECOR.map(([id,name,icon,xp])=>`<label><input name="item" value="${id}" type="checkbox" ${room.items.includes(id)?'checked':''} ${state.pet.xp<xp?'disabled':''}><span>${icon} ${name}<small>${state.pet.xp<xp?'成长值 '+xp+' 解锁':'已解锁'}</small></span></label>`).join('')+'</div>'+LittleDaysPlay.sliders(room)+'<p class="form-help">勾选装饰和切换颜色会实时预览，保存后同步给对方。达到成长值门槛即可解锁，不扣成长值、不收费。</p>',async d=>{await mutate('room.decorate',{expected,theme:d.get('theme'),items:d.getAll('item'),layout:LittleDaysPlay.positions()});close();toast('小窝又多了一点你们的温柔 ♡')});
 const preview=()=>{const data=new FormData($('#active-form'));roomPreview={theme:data.get('theme'),items:data.getAll('item'),layout:LittleDaysPlay.positions()};renderPetRoom(roomPreview)};
 $('#active-form').addEventListener('change',preview);LittleDaysPlay.bind(preview);preview();$('#active-form').dataset.original=formSnapshot($('#active-form'));$('#modal').addEventListener('close',()=>{roomPreview=null;renderPetRoom(state.pet.room||{theme:'cream',items:['cushion']})},{once:true});$('#active-form button[type="submit"]').textContent='保存小屋布置 ♡';
};
function monthRecords(month){const inMonth=(at)=>Number.isFinite(at)&&at>=0&&at<253402271999999&&new Date(at+8*3600e3).toISOString().startsWith(month);return {stories:state.stories.filter(s=>s.date.startsWith(month)),photos:state.photos.filter(p=>inMonth(p.created_at)),wishes:state.wishes.filter(w=>w.done&&inMonth(w.completedAt)),daily:Object.entries(state.daily||{}).filter(([day,row])=>day.startsWith(month)&&row.revealed),dates:calendarEntries(month),coupons:(state.coupons||[]).filter(c=>c.status==='redeemed'&&inMonth(c.redeemedAt))}}

function adjacentMonth(month, delta) {
 const day = new Date(month + '-01T00:00:00Z');
 day.setUTCMonth(day.getUTCMonth() + delta);
 return day.toISOString().slice(0,7);
}

function renderBookContents() {
 const month = $('#memory-month').value;
 const valid = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month <= today().slice(0,7);
 $('#book-prev').disabled = !valid || month <= '1000-01';
 $('#book-next').disabled = !valid || month >= today().slice(0,7);
 $('#preview-memory-book').disabled = !valid;
 if (!valid) {
  renderContent('#book-contents', '<p class="form-help">请先选择已经开始的月份。</p>');
  return;
 }
 const records = monthRecords(month);
 const groups = {stories:'故事', photos:'照片', wishes:'完成心愿', daily:'揭晓问答', dates:'约定', coupons:'兑现小券'};
 const counts = Object.entries(groups).filter(([key]) => records[key].length);
 const text = counts.map(([key, label]) => '<span>' + label + ' <b>' + records[key].length + '</b></span>').join('');
 renderContent('#book-contents', text || '<p class="form-help">这个月还没有可收录的回忆。可以翻到上个月看看。</p>');
}
$('#memory-month').onchange = renderBookContents;
for (const [id, amount] of [['book-prev', -1], ['book-next', 1], ['book-now', 0]]) {
 $('#' + id).onclick = () => {
  const field = $('#memory-month');
  field.value = amount ? adjacentMonth(field.value, amount) : today().slice(0,7);
  renderBookContents();
 };
}

$('#preview-memory-book').onclick=()=>{if(!needReady())return;const month=$('#memory-month').value;if(!/^\d{4}-\d{2}$/.test(month)||month>today().slice(0,7)){toast('请选择已经开始的月份。');return}const data=structuredClone(monthRecords(month)),names=[...state.names];modal(month.replace('-',' 年 ')+' 月 · 我们的回忆册',`<div class="book-summary"><strong>${esc(names.join(' & '))}</strong><p>故事 ${data.stories.length} · 照片 ${data.photos.length} · 完成心愿 ${data.wishes.length}<br>已揭晓问答 ${data.daily.length} · 约定 ${data.dates.length} · 兑现小券 ${data.coupons.length}</p></div><div class="book-preview-photos">${data.photos.slice(0,6).map(p=>`<img data-photo-id="${esc(p.id)}" src="${photoSource(p.id)}" alt="${esc(p.caption)}">`).join('')}</div>${data.stories.slice(0,3).map(s=>`<article class="answer-note"><small>${esc(s.date)}</small><h4>${esc(s.title)}</h4><p>${esc(s.text)}</p></article>`).join('')}<p class="form-help">照片按上传月份整理；旧心愿未记录完成时间时不计入。信件不收入纪念册，未揭晓的问答也不会收入。</p><label class="draft-choice"><input type="checkbox" id="book-text-only">仅导出文字（照片过多时推荐）</label><button class="primary" id="download-memory-book">生成并下载离线纪念册 ↓</button><p id="book-progress" class="form-help" role="status"></p>`);$('#download-memory-book').onclick=()=>downloadMemoryBook(month,$('#book-text-only').checked?{...data,photos:[]}:data,names);loadPagesPhotos()};
async function downloadMemoryBook(month,data,names,summary=''){
 const generation=sessionGeneration;
 const active=()=>ready&&generation===sessionGeneration&&$('#modal').open&&$('#download-memory-book')===button;
 const annual=month.length===4;
 const button=$('#download-memory-book'),note=$('#book-progress');button.disabled=true;$('#modal').dataset.busy='1';try{
  const photos=[];let bytes=0;
  const previous=$('#book-file');
  if(previous){URL.revokeObjectURL(previous.href);previous.remove()}
  for(let i=0;i<data.photos.length;i++){
   if(!active())return;
   note.textContent=`正在收藏照片 ${i+1} / ${data.photos.length}……`;const p=data.photos[i],res=await backendFetch('/api/photos/'+encodeURIComponent(p.id),{cache:'no-store',signal:AbortSignal.timeout(60000)});if(!res.ok||!/^image\/jpeg(?:;|$)/i.test(res.headers.get('content-type')||''))throw new Error('有照片未能下载，本次没有生成纪念册。请重试。');
   const blob=await res.blob();
   if(!active())return;
   bytes+=blob.size;
   if(!blob.size||bytes>48*1024*1024)throw new Error('照片为空或超过 48 MB，请选择更少照片或纯文字导出。');
   const head=new Uint8Array(await blob.slice(0,3).arrayBuffer());
   if(head[0]!==255||head[1]!==216||head[2]!==255)throw new Error('有照片无法读取，请检查后重试。');
   if(!active())return;
   photos.push({...p,data:await blobData(new Blob([blob],{type:'image/jpeg'}))});
  }
  if(!active())return;
  const section=(title,html)=>html?`<section><h2>${title}</h2>${html}</section>`:'';const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(month+' LHR & ZYN')+'</title><style>body{margin:0;background:#fdf3f4;color:#4d3540;font:16px/1.9 system-ui,sans-serif;overflow-wrap:anywhere}main{max-width:850px;margin:auto;padding:50px 24px}header{text-align:center;padding:45px 0;border-bottom:1px solid #f0d9dd}h1,h2{font-family:Georgia,serif;font-weight:400}h1{font-size:40px}section{margin-top:45px}article,figure{break-inside:avoid;background:#fffcfb;padding:20px;border:1px solid #f5dfe4;border-radius:14px;margin:18px 0}p{white-space:pre-wrap}img{max-width:100%;max-height:580px;display:block;margin:auto;border-radius:8px}small,footer{color:#8a6a75}button{padding:12px 20px;background:linear-gradient(135deg,#a63a5c,#d06e8a);color:white;border:0;border-radius:8px;cursor:pointer}@media print{body{background:white}.print-help{display:none}main{padding:0}header{padding:20px 0}}@page{margin:16mm}</style><main><header><small>SH ♥ TJ · '+(annual?'YEAR IN REVIEW':'MONTHLY MEMORIES')+'</small><h1>'+esc(annual?month+' 年':month.replace('-',' 年 ')+' 月')+'</h1><p>'+esc(names.join(' & '))+'</p><p>平凡的日子，因为有你，值得被好好收藏。</p></header><p class="print-help">这是一份私人离线纪念册。可使用浏览器菜单「打印 → 保存为 PDF」。</p>'+section('年度恋爱报告',summary?'<p>'+esc(summary)+'</p>':'')+section('我们写下的故事',data.stories.map(s=>`<article><small>${esc(s.date)}</small><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></article>`).join(''))+section('想留住的画面',photos.map(p=>`<figure><img src="${p.data}" alt="${esc(p.caption)}"><figcaption>${esc(p.caption)}</figcaption></figure>`).join(''))+section('一起实现的小心愿',data.wishes.map(w=>`<article>✓ ${esc(w.text)}</article>`).join(''))+section('慢慢懂你的答案',data.daily.map(([day,row])=>`<article><small>${esc(day)}</small><h3>${esc(row.question)}</h3>${[1,2].map(k=>`<p>${esc(names[k-1])}：${esc(row.answers[k]?.text)}</p>`).join('')}</article>`).join(''))+section('约定与心意',data.dates.map(e=>`<article>${esc(e.date)} · ${esc(e.title)}<p>${esc(e.note)}</p></article>`).join('')+data.coupons.map(c=>`<article>已兑现：${esc(c.title)}<p>${esc(c.note)}</p></article>`).join(''))+'<footer><p>照片按上传月份整理；未记录完成时间的旧心愿、未揭晓问答及信件未收入。</p><p>LHR &amp; ZYN · 下一段回忆，等我们一起写。</p></footer></main></html>';if(!active())return;
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.id='book-file';a.download=`LHR_ZYN LoveStory-${month}-${annual?'年度':'月度'}回忆册.html`;a.className='outline';a.textContent='点击保存离线纪念册 ↓';note.after(a);a.click();$('#modal').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});note.textContent='纪念册已生成。手机可点击上方链接保存，打开后可打印为 PDF。'}catch(e){if(active())note.textContent=e.message}finally{if(active()){button.disabled=false;$('#modal').dataset.busy='0'}}}
window.LITTLE_DAYS_FEATURES_READY=true;renderTogether();

// Hash routes keep each room on its own page, including on static GitHub Pages.
(function setupRoomPages(){
 const titles={home:'小屋首页',stories:'我们的故事',album:'回忆相册',pet:'一起养宠',distance:'异地',wishes:'心愿清单',letters:'未来信封',together:'双人日常',corners:'彼此的小档案',book:'回忆册'};
 const hiddenRooms=new Set(['pet']);// 一起养宠暂时收起，想它了再放回来
 const main=document.querySelector('main');
 $('#room-picker').onchange=e=>{location.hash='/'+e.target.value};
 const roomNotes={home:'今天的心情，和藏不住的想念',stories:'把每一次心动都存起来',album:'见面的每一帧，都值得收藏',pet:'它替我陪着你呀',distance:'我们的约定、未来与异地小tip',wishes:'下次见面，要一起做的事',letters:'微信说不出口的话，都在这里说',together:'我们的问答、约会、日历和小券',corners:'偷偷记住你的小习惯',book:'一整年的爱意，做成小册子'};
 $('#mobile-more').onclick=()=>{modal('小屋里的每个角落','<div class="room-menu">'+Object.entries(titles).filter(([page])=>!hiddenRooms.has(page)).map(([page,title])=>`<a href="#/${page}" ${page===current?'aria-current="page"':''}><strong>${title}</strong><small>${roomNotes[page]}</small></a>`).join('')+'</div>');$('#mobile-more').setAttribute('aria-expanded','true');$('#desktop-more').setAttribute('aria-expanded','true');document.querySelectorAll('.room-menu a').forEach(a=>a.onclick=event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)close()})};
 $('#modal').addEventListener('close',()=>{for(const id of ['mobile-more','desktop-more'])$('#'+id).setAttribute('aria-expanded','false')});
 const bottom=document.querySelector('.bottom-grid');
 for(const id of ['wishes','letters']){const node=document.getElementById(id);const wrapper=document.createElement('section');wrapper.className='section single-room-page';wrapper.dataset.page=id;bottom.before(wrapper);wrapper.append(node)}bottom.remove();
 const extras=document.getElementById('little-corners');
 for(const [selector,page]of [['.room-card','pet'],['.private-card','corners'],['.book-card','book']]){const node=extras.querySelector(selector),wrapper=document.createElement('section');wrapper.className='section single-room-page';wrapper.dataset.page=page;extras.before(wrapper);wrapper.append(node)}extras.remove();
 const aliases={'pet-home':'pet','mood-today':'home','little-corners':'corners'};
 const pageFor=hash=>{const key=hash.replace(/^#\/?/,'');return Object.hasOwn(titles,key)?key:Object.hasOwn(aliases,key)?aliases[key]:'home'};
 // Existing in-page links and shared bookmarks continue to open the right room.
 document.querySelectorAll('a[href^="#"]').forEach(a=>{const hash=a.getAttribute('href');if(hash==='#mood-today')return;a.setAttribute('href','#/'+pageFor(hash))});
 let current='';
 function showPage(){const hash=location.hash,page=pageFor(hash),changed=page!==current;current=page;
 document.querySelectorAll('[data-page]').forEach(el=>{el.hidden=el.dataset.page!==page});
 document.querySelectorAll('header nav a').forEach(a=>{if(a.getAttribute('href')==='#/'+page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 document.querySelectorAll('[data-dock-page]').forEach(a=>{const active=a.dataset.dockPage===page;a.classList.toggle('is-active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});$('#mobile-more').classList.toggle('is-active',!['home','album','distance','together'].includes(page));
 $('#room-picker').value=page;$('#room-location').hidden=page==='home';$('#room-location-label').textContent='现在在 · '+titles[page];
 document.title=titles[page]+' · LHR & ZYN';document.body.dataset.roomPage=page;
 if(changed){window.scrollTo({top:0,behavior:'instant'});const heading=main.querySelector('[data-page="'+page+'"] h1,[data-page="'+page+'"] h2,[data-page="'+page+'"] h3');if(heading){heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true})}}
 if(hash==='#mood-today')requestAnimationFrame(()=>document.getElementById('mood-today').scrollIntoView({block:'start'}));
 const active=document.querySelector('header nav a[aria-current="page"]');if(active)active.scrollIntoView({block:'nearest',inline:'nearest'});
 window.dispatchEvent(new Event('little-days-page-change'));
 }
 window.addEventListener('hashchange',showPage);showPage();
})();
