import {HomeError,sharedToday,editableRecord} from './home-domain.mjs';
export const DAILY_QUESTIONS=['宝宝今天想我了吗？想我的时候在做什么呀？','今天有没有比昨天更喜欢我一点点？','今天路过哪里的时候，突然想到我了？','下次见面，最想一起吃点什么？','今天最想分享给对方的一件小事是什么？','如果此刻我就出现在你的城市，第一件事想一起做什么？','今天有没有哪个瞬间，让你觉得异地也值得？','用一个词形容今天想我的程度？','睡前最想对我说的一句话是什么？','今天对方的哪条消息让你嘴角上扬？','如果我们今晚在同一张桌子吃饭，你想聊点什么？','在下次见面的倒计时里，你最期待哪一个画面？','今天有什么委屈或开心，想被认真听一听？','想对我们的下一次见面说什么悄悄话？'];
export const ROOM_ITEMS=[{id:'cushion',name:'奶油小软垫',icon:'☁',xp:0},{id:'plant',name:'窗边小绿植',icon:'♧',xp:50},{id:'rug',name:'心形小地毯',icon:'♡',xp:100},{id:'lamp',name:'晚安小夜灯',icon:'☾',xp:200},{id:'photo',name:'我们的合影框',icon:'▧',xp:300},{id:'stars',name:'星星小挂饰',icon:'✧',xp:500}];
const text=(value,max=100)=>{if(typeof value!=='string'||!value.trim()||value.trim().length>max)throw new HomeError('请填写合适长度的内容。');return value.trim()};
const id=value=>{if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(value))throw new HomeError('记录编号无效。');return value};
const date=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)throw new HomeError('请选择有效日期。');return value};
const capped=(list,row,max=300)=>{if(list.length>=max)throw new HomeError('记录已满，请先备份整理。');if(list.some(x=>x.id===row.id))throw new HomeError('记录编号重复。');list.push(row)};
const calendarFields=['title','date','type','note'];
function calendarDetails(p){
 if(!['meet','date','birthday','other'].includes(p.type))throw new HomeError('请选择日程类型。');
 const note=p.note===undefined?'':p.note;
 if(typeof note!=='string'||note.trim().length>500)throw new HomeError('日程备注请控制在 500 字以内。');
 return {title:text(p.title,60),date:date(p.date),type:p.type,note:note.trim()};
}
function positions(layout={}) {
 if (!layout || typeof layout!=='object' || Array.isArray(layout) ||
     Object.keys(layout).some(key=>!ROOM_ITEMS.some(item=>item.id===key)))
  throw new HomeError('家具位置无效。');
 const result={};
 for (const {id} of ROOM_ITEMS) {
  if (!Object.hasOwn(layout,id)) continue;
  const x=layout[id], margin=id==='rug'?38:id==='cushion'?25:16;
  if(!Number.isInteger(x)||x<margin||x>100-margin) throw new HomeError('家具位置超出了小窝。');
  result[id]=x;
 }
 return result;
}
const DISTANCE_LISTS={pledges:'约定',futures:'未来',distanceTips:'小tip',topics:'话题'};// 异地清单与话题抽签匣共用的共享清单
// 旧版小档案是四个固定字段，新版是自由条目列表；读取时把旧格式折算成带固定编号的条目。
const CORNER_LEGACY=[['nickname','希望对方怎样叫我'],['food','喜欢的食物或口味'],['avoid','忌口和希望被照顾的习惯'],['surprise','想收到的小惊喜']];
function cornerItems(profile){
 if(Array.isArray(profile?.items))return profile.items;
 if(!profile||typeof profile!=='object')return [];
 return CORNER_LEGACY.filter(([key])=>typeof profile[key]==='string'&&profile[key]).map(([key,label])=>({id:'legacy-'+key,label,value:profile[key],by:0,updatedAt:profile.updatedAt||0}));
}
function migrateCorner(profile){
 if(!profile||typeof profile!=='object'||Array.isArray(profile.items))return profile;
 return {items:cornerItems(profile),updatedAt:profile.updatedAt||0};
}
const cornerSlot=p=>[1,2].includes(p?.slot)?p.slot:0;
function distanceList(s,p){
 const key=p?.list;
 if(!Object.hasOwn(DISTANCE_LISTS,key)||!Array.isArray(s[key]))throw new HomeError('请选择正确的记录类型。');
 return s[key];
}
export function ensureFeatures(s){s.daily||={};s.dateIdeas||=[];s.calendar||=[];s.coupons||=[];s.corners||={};s.pledges||=[];s.futures||=[];s.distanceTips||=[];s.topics||=[];s.pet.room||={items:['cushion'],theme:'cream'};return s}
export function questionForDay(day){let h=0;for(const c of day)h=(h*31+c.charCodeAt(0))>>>0;return DAILY_QUESTIONS[h%DAILY_QUESTIONS.length]}
export function featurePublicState(s,slot,now=Date.now()){ensureFeatures(s);s.dailyPrompt={day:sharedToday(now),question:questionForDay(sharedToday(now))};for(const row of Object.values(s.daily)){const both=!!row.answers?.[1]&&!!row.answers?.[2];row.answeredSlots=[1,2].filter(k=>!!row.answers?.[k]);row.revealed=both;row.answers=Object.fromEntries(Object.entries(row.answers||{}).filter(([k])=>both||Number(k)===slot))}for(const target of [1,2])if(s.corners?.[target]&&!Array.isArray(s.corners[target].items))s.corners[target]={items:cornerItems(s.corners[target]),updatedAt:s.corners[target].updatedAt||0};return s}
export function applyFeatureOperation(s,op,member,now){
 ensureFeatures(s);const p=op.payload||{},slot=member.slot,day=sharedToday(now);
 switch(op.kind){
 case 'daily.answer':{const target=p.day===undefined?day:date(p.day);if(target>day||target!==day&&!s.daily[target])throw new HomeError('只能补答已有的往日问题。');const answer=text(p.answer,1000);if(!s.daily[target]&&Object.keys(s.daily).length>=1500)throw new HomeError('问答记录已满，请先备份。');const row=s.daily[target]||{question:questionForDay(target),answers:{}};row.answers[slot]={text:answer,at:now};s.daily[target]=row;break}
 case 'idea.add':capped(s.dateIdeas,{id:id(p.id),text:text(p.text,150),by:slot,createdAt:now,done:false});break;
 case 'idea.draw':{const pool=s.dateIdeas.filter(x=>!x.done);if(!pool.length)throw new HomeError('先放入一个想一起做的小点子吧。');const chosen=pool[crypto.getRandomValues(new Uint32Array(1))[0]%pool.length];s.dateDraw={id:chosen.id,at:now,by:slot};break}
 case 'idea.done':{const row=s.dateIdeas.find(x=>x.id===id(p.id));if(!row)throw new HomeError('这个灵感已不存在。',409);if(p.expected!==undefined){
   const prev=p.expected;
   if(typeof prev?.done!=='boolean'||typeof prev.storyId!=='string'||typeof prev.photoId!=='string')throw new HomeError('缺少修改前的回忆关联。');
   if(row.done!==prev.done||(row.storyId||'')!==prev.storyId||(row.photoId||'')!==prev.photoId)throw new HomeError('约会的完成状态或回忆关联已变化。',409);
  }
  if(!row.done)row.completedAt=now;row.done=true;row.storyId=typeof p.storyId==='string'?id(p.storyId):'';if(row.storyId&&!s.stories.some(x=>x.id===row.storyId))throw new HomeError('请选择已有的故事。');row.photoId=typeof p.photoId==='string'?id(p.photoId):'';if(row.photoId&&(!Array.isArray(member.photoIds)||!member.photoIds.includes(row.photoId)))throw new HomeError('请选择已有的照片。');break}
 case 'idea.remove':{const index=s.dateIdeas.findIndex(x=>x.id===id(p.id));if(index<0)throw new HomeError('灵感已移除。',409);const row=s.dateIdeas[index];
  if(row.done){if(slot!==1)throw new HomeError('已完成的灵感由 '+s.names[0]+' 一起整理。',403)}
  else if(row.by!==slot)throw new HomeError('只能移除自己写下且未完成的灵感。',403);
  s.dateIdeas.splice(index,1);if(s.dateDraw?.id===p.id)delete s.dateDraw;break}
 case 'calendar.add':capped(s.calendar,{id:id(p.id),...calendarDetails(p),by:slot});break;
 case 'calendar.edit':{
  const row=editableRecord(s.calendar,p,calendarFields);
  Object.assign(row,calendarDetails(p));
  break;
 }
 case 'calendar.remove':{
  // Older clients remove by ID. New clients also check the visible details.
  const key=id(p.id);
  if(p.expected!==undefined)editableRecord(s.calendar,p,calendarFields);
  const index=s.calendar.findIndex(row=>row.id===key);
  if(index<0)throw new HomeError('日程已移除。',409);
  s.calendar.splice(index,1);
  break;
 }
 case 'coupon.add':capped(s.coupons,{id:id(p.id),title:text(p.title,40),note:typeof p.note==='string'?p.note.trim().slice(0,300):'',from:slot,to:slot===1?2:1,status:'available',createdAt:now});break;
 case 'coupon.claim':{const c=s.coupons.find(x=>x.id===id(p.id));if(!c||c.to!==slot)throw new HomeError('这张小券是送给另一位的。',403);if(c.status!=='available')throw new HomeError('小券状态已更新，请刷新。',409);c.status='claimed';c.claimedAt=now;break}
 case 'coupon.redeem':{const c=s.coupons.find(x=>x.id===id(p.id));if(!c||c.from!==slot)throw new HomeError('请送出小券的人确认兑现。',403);if(c.status!=='claimed')throw new HomeError('先由对方领取，再一起兑现。',409);c.status='redeemed';c.redeemedAt=now;break}
 case 'coupon.remove':{
  // 已兑现的小券只有成员一可以永久删除，删除后备份与回忆册都不再包含它。
  if(member.slot!==1)throw new HomeError('已兑现的小券由 '+s.names[0]+' 一起整理。',403);
  const index=s.coupons.findIndex(x=>x.id===id(p.id));
  if(index<0)throw new HomeError('这张小券已不存在。',409);
  if(s.coupons[index].status!=='redeemed')throw new HomeError('只能删除已兑现的小券。');
  s.coupons.splice(index,1);break}
 case 'corner.save':{s.corners[slot]={nickname:text(p.nickname,30),food:typeof p.food==='string'?p.food.trim().slice(0,200):'',avoid:typeof p.avoid==='string'?p.avoid.trim().slice(0,200):'',surprise:typeof p.surprise==='string'?p.surprise.trim().slice(0,500):'',updatedAt:now};break}
 case 'corner.entry.add':{
  const target=cornerSlot(p);if(!target)throw new HomeError('请选择正确的档案。');
  const migrated=migrateCorner(s.corners[target])||{items:[],updatedAt:0};
  if(migrated.items.length>=100)throw new HomeError('这份档案的条目已经很多啦，先整理一下吧。');
  migrated.items.push({id:id(p.id),label:text(p.label,30),value:text(p.value,500),by:slot,updatedAt:now});
  migrated.updatedAt=now;s.corners[target]=migrated;break}
 case 'corner.entry.edit':{
  const target=cornerSlot(p);if(!target)throw new HomeError('请选择正确的档案。');
  const migrated=s.corners[target]?migrateCorner(s.corners[target]):null;
  const row=migrated?.items.find(x=>x.id===id(p.id))||null;
  if(!row)throw new HomeError('这条档案已不存在。',409);
  if(p.expected!==undefined&&(String(p.expected.label)!==row.label||String(p.expected.value)!==row.value))throw new HomeError('这条档案已经被对方改过了，请重新打开再保存。',409);
  row.label=text(p.label,30);row.value=text(p.value,500);row.updatedAt=now;migrated.updatedAt=now;s.corners[target]=migrated;break}
 case 'corner.entry.remove':{
  const target=cornerSlot(p);const migrated=s.corners[target]?migrateCorner(s.corners[target]):null;
  if(!migrated)throw new HomeError('这份档案还不存在。',409);
  const index=migrated.items.findIndex(x=>x.id===id(p.id));if(index<0)throw new HomeError('这条档案已不存在。',409);
  if(p.expected!==undefined&&(String(p.expected.label)!==migrated.items[index].label||String(p.expected.value)!==migrated.items[index].value))throw new HomeError('这条档案已经被对方改过了，请核对最新内容再移除。',409);
  migrated.items.splice(index,1);migrated.updatedAt=now;s.corners[target]=migrated;break}
 case 'corner.clear':{
  // 整份档案只有第一位成员（管理员）能清空，恢复到最初的样子。
  const target=cornerSlot(p);if(!target)throw new HomeError('请选择正确的档案。');
  if(slot!==1)throw new HomeError('整份档案由 '+s.names[0]+' 一起整理哦。',403);
  delete s.corners[target];break}
 case 'distance.add':{const list=distanceList(s,p);capped(list,{id:id(p.id),text:text(p.text,200),by:slot,createdAt:now,done:false});break}
 case 'distance.edit':{const list=distanceList(s,p),row=list.find(x=>x.id===id(p.id));if(!row)throw new HomeError('这条记录已不存在。',409);if(p.expected!==undefined&&row.text!==p.expected)throw new HomeError('这条记录已经被对方改过了，请重新打开再保存。',409);row.text=text(p.text,200);break}
 case 'distance.done':{const list=distanceList(s,p),row=list.find(x=>x.id===id(p.id));if(!row)throw new HomeError('这条记录已不存在。',409);if(typeof p.done!=='boolean')throw new HomeError('记录状态无效。');if(row.done!==p.done){row.done=p.done;if(p.done)row.completedAt=now;else delete row.completedAt}break}
 case 'distance.remove':{const list=distanceList(s,p),key=id(p.id),index=list.findIndex(x=>x.id===key);if(index<0)throw new HomeError('这条记录已不存在。',409);
  if(p.list==='topics'){if(slot!==1)throw new HomeError('聊过的话题由 '+s.names[0]+' 一起整理。',403);if(!list[index].done)throw new HomeError('只能删除已经聊过的话题。')}
  else if(p.expected!==undefined&&p.expected!==list[index].text)throw new HomeError('这条记录已经被对方改过了，请核对最新内容再移除。',409);
  list.splice(index,1);if(s.topicDraw?.id===key)delete s.topicDraw;break}
 case 'topic.draw':{const pool=s.topics.filter(x=>!x.done);if(!pool.length)throw new HomeError('先放入一个想聊的话题吧。');const chosen=pool[crypto.getRandomValues(new Uint32Array(1))[0]%pool.length];s.topicDraw={id:chosen.id,at:now,by:slot};break}
 case 'room.decorate':{
  const before=p.expected,room=s.pet.room;
  if(before!==undefined){
   if(typeof before?.theme!=='string'||!Array.isArray(before.items)||new Set(before.items).size!==before.items.length)throw new HomeError('缺少编辑前的小窝布置。');
   if(p.layout!==undefined && JSON.stringify(positions(before.layout))!==JSON.stringify(positions(room.layout)))
    throw new HomeError('另一台设备已移动家具。',409);
   if(room.theme!==before.theme||room.items.length!==before.items.length||room.items.some(key=>!before.items.includes(key)))throw new HomeError('另一台设备已修改小窝布置。',409);
  }
  if(!['cream','rose','sage'].includes(p.theme)||!Array.isArray(p.items)||p.items.length>6||new Set(p.items).size!==p.items.length)throw new HomeError('请选择小窝装饰。');for(const key of p.items){const item=ROOM_ITEMS.find(i=>i.id===key);if(!item||s.pet.xp<item.xp)throw new HomeError('这件装饰还没有解锁，一起慢慢养成吧。')}const layout=positions(p.layout===undefined?room.layout:p.layout);
  s.pet.room={theme:p.theme,items:p.items};
  if(Object.keys(layout).length)s.pet.room.layout=layout;
  break}
 default:return false;
 }return true;
}
export function validateFeatureBackup(data,member,now){
 const seed={names:['你','我'],stories:[],pet:{xp:data.pet?.xp||0}};ensureFeatures(seed);
 for(const key of ['dateIdeas','calendar','coupons','pledges','futures','distanceTips','topics']){if(data[key]!==undefined&&(!Array.isArray(data[key])||data[key].length>300))throw new HomeError('扩展记录格式无效。')}
 for(const row of data.dateIdeas||[]){applyFeatureOperation(seed,{kind:'idea.add',payload:row},{...member,slot:[1,2].includes(row.by)?row.by:1},now);const saved=seed.dateIdeas.at(-1);saved.done=!!row.done;if(Number.isFinite(row.completedAt))saved.completedAt=row.completedAt;saved.createdAt=Number.isFinite(row.createdAt)?row.createdAt:now;saved.storyId=row.storyId?id(row.storyId):'';saved.photoId=row.photoId?id(row.photoId):''}
 for(const row of data.calendar||[])applyFeatureOperation(seed,{kind:'calendar.add',payload:row},{...member,slot:[1,2].includes(row.by)?row.by:1},now);
 for(const row of data.coupons||[]){if(![1,2].includes(row.from)||row.to!==(row.from===1?2:1)||!['available','claimed','redeemed'].includes(row.status))throw new HomeError('小券状态无效。');applyFeatureOperation(seed,{kind:'coupon.add',payload:row},{...member,slot:row.from},now);Object.assign(seed.coupons.at(-1),{status:row.status,...Object.fromEntries(['createdAt','claimedAt','redeemedAt'].filter(k=>Number.isFinite(row[k])&&row[k]>=0).map(k=>[k,row[k]]))})}
 for(const key of ['pledges','futures','distanceTips','topics'])for(const row of data[key]||[]){applyFeatureOperation(seed,{kind:'distance.add',payload:{...(row||{}),list:key,id:row?.id,text:row?.text}},{...member,slot:[1,2].includes(row?.by)?row.by:1},now);const saved=seed[key].at(-1);if(key!=='distanceTips'&&row?.done===true){saved.done=true;if(Number.isFinite(row.completedAt)&&row.completedAt>=0)saved.completedAt=row.completedAt}if(Number.isFinite(row?.createdAt)&&row.createdAt>=0)saved.createdAt=row.createdAt}
 if(data.daily!==undefined&&(!data.daily||typeof data.daily!=='object'||Array.isArray(data.daily)||Object.keys(data.daily).length>1500))throw new HomeError('双人问答格式无效。');
 for(const [day,row]of Object.entries(data.daily||{})){date(day);const answers={};for(const slot of [1,2])if(row.answers?.[slot]){const a=row.answers[slot];answers[slot]={text:text(a.text,1000),at:Number.isFinite(a.at)?a.at:now}}seed.daily[day]={question:text(row.question,200),answers}}
 for(const slot of [1,2])if(data.corners?.[slot]){const profile=data.corners[slot];
  if(Array.isArray(profile?.items)){for(const row of profile.items||[]){applyFeatureOperation(seed,{kind:'corner.entry.add',payload:{slot,id:row?.id,label:row?.label,value:row?.value}},{...member,slot:[1,2].includes(row?.by)?row.by:1},now);const saved=seed.corners[slot].items.at(-1);if(Number.isFinite(row?.updatedAt)&&row.updatedAt>=0)saved.updatedAt=row.updatedAt}}
  else applyFeatureOperation(seed,{kind:'corner.save',payload:profile},{...member,slot},now)}
 if(data.pet?.room)applyFeatureOperation(seed,{kind:'room.decorate',payload:data.pet.room},member,now);
 return seed;
}
export function mergeFeatureBackup(s,data,member,now){ensureFeatures(s);const valid=validateFeatureBackup(data,member,now);for(const key of ['dateIdeas','calendar','coupons'])for(const row of valid[key])if(!(key==='coupons'&&!member.canManageSharedImport&&(row.from!==member.slot||row.status!=='available'))&&!s[key].some(x=>x.id===row.id)){if(s[key].length>=300)throw new HomeError('合并后的扩展记录过多。');s[key].push(row)}for(const key of ['pledges','futures','distanceTips','topics'])for(const row of valid[key])if(!s[key].some(x=>x.id===row.id)){if(s[key].length>=300)throw new HomeError('合并后的异地记录过多。');s[key].push(row)}for(const[day,row]of Object.entries(valid.daily)){const slots=member.canManageSharedImport?[1,2]:[member.slot];if(!s.daily[day]&&slots.some(slot=>row.answers[slot])){if(Object.keys(s.daily).length>=1500)throw new HomeError('合并后的问答记录过多。');s.daily[day]={question:row.question,answers:{}}}for(const slot of slots)if(s.daily[day]&&!s.daily[day].answers[slot]&&row.answers[slot])s.daily[day].answers[slot]=row.answers[slot]}for(const slot of(member.canManageSharedImport?[1,2]:[member.slot]))if(!s.corners[slot]&&valid.corners[slot])s.corners[slot]=valid.corners[slot];}
