import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyOperation,publicState,restoreState} from '../lib/home-domain.mjs';
import {questionForDay} from '../lib/home-features.mjs';
const now=Date.now(),a={userId:'alice',slot:1,displayName:'A'},b={userId:'bob',slot:2,displayName:'B'},op=(kind,payload={})=>({id:crypto.randomUUID(),kind,payload});
test('daily answers remain sealed on all members devices until both respond',()=>{
 let state=applyOperation(initialState(now),op('daily.answer',{answer:'想一起看海'}),a,now),day=Object.keys(state.daily)[0];assert.equal(state.daily[day].question,questionForDay(day));assert.equal(publicState(state,now,2).daily[day].answers[1],undefined);assert.equal(publicState(state,now,1).daily[day].answers[1].text,'想一起看海');assert.equal(publicState(state,now,1).daily[day].revealed,false);
 state=applyOperation(state,op('daily.answer',{answer:'想一起散步'}),b,now+1);assert.equal(publicState(state,now+1,1).daily[day].revealed,true);assert.equal(publicState(state,now+1,2).daily[day].answers[1].text,'想一起看海');assert.equal(state.daily[day].answers[1].text,'想一起看海');
});
test('coupons can only be claimed by recipient and redeemed by issuer in order',()=>{
 const id=crypto.randomUUID();let state=applyOperation(initialState(now),op('coupon.add',{id,title:'抱抱券',note:'慢慢兑现'}),a,now);assert.throws(()=>applyOperation(state,op('coupon.claim',{id}),a,now));assert.throws(()=>applyOperation(state,op('coupon.redeem',{id}),a,now));state=applyOperation(state,op('coupon.claim',{id}),b,now);assert.throws(()=>applyOperation(state,op('coupon.redeem',{id}),b,now));state=applyOperation(state,op('coupon.redeem',{id}),a,now);assert.equal(state.coupons[0].status,'redeemed');assert.throws(()=>applyOperation(state,op('coupon.claim',{id}),b,now));
});
test('idea draw only chooses unfinished ideas and completed ideas validate story and photo links',()=>{
 let state=initialState(now);assert.throws(()=>applyOperation(state,op('idea.draw'),a,now));const id=crypto.randomUUID(),story=crypto.randomUUID(),photo=crypto.randomUUID();state=applyOperation(state,op('idea.add',{id,text:'去看海'}),a,now);state=applyOperation(state,op('story.add',{id:story,title:'海边',date:'2026-01-01',text:'海风很好'}),a,now);state=applyOperation(state,op('idea.draw'),b,now);assert.equal(state.dateDraw.id,id);assert.throws(()=>applyOperation(state,op('idea.done',{id,photoId:photo}),a,now));state=applyOperation(state,op('idea.done',{id,storyId:story,photoId:photo}),{...a,photoIds:[photo]},now);assert.equal(state.dateIdeas[0].storyId,story);assert.throws(()=>applyOperation(state,op('idea.draw'),a,now));
});
test('decorations require earned growth and private corners always write the signed-in slot',()=>{
 let state=initialState(now);assert.throws(()=>applyOperation(state,op('room.decorate',{theme:'rose',items:['stars']}),a,now));state.pet.xp=500;state=applyOperation(state,op('room.decorate',{theme:'sage',items:['stars','plant']}),a,now);assert.equal(state.pet.xp,500);state=applyOperation(state,op('corner.save',{slot:2,nickname:'小太阳',food:'面条'}),a,now);assert.equal(state.corners[1].nickname,'小太阳');assert.equal(state.corners[2],undefined);
});
test('backup restores all extensions and merges without overwriting newer choices',()=>{
 let backup=initialState(now);backup.pet.xp=500;backup=applyOperation(backup,op('room.decorate',{theme:'rose',items:['stars']}),a,now);backup=applyOperation(backup,op('calendar.add',{id:crypto.randomUUID(),title:'见面',date:'2026-12-01',type:'meet'}),a,now);backup=applyOperation(backup,op('daily.answer',{answer:'旧答案'}),a,now);backup=applyOperation(backup,op('corner.save',{nickname:'小月'}),a,now);const restored=restoreState(backup,a,now+1);assert.equal(restored.calendar.length,1);assert.deepEqual(restored.pet.room,backup.pet.room);assert.equal(restored.corners[1].nickname,'小月');let current=applyOperation(initialState(now),op('daily.answer',{answer:'新答案'}),a,now);current=applyOperation(current,op('import',{data:backup}),a,now);assert.equal(current.calendar.length,1);assert.equal(current.pet.xp,0);assert.equal(Object.values(current.daily)[0].answers[1].text,'新答案');assert.equal(current.pet.room.theme,'cream');
});
test('invalid calendar dates and oversized feature payloads are rejected',()=>{assert.throws(()=>applyOperation(initialState(now),op('calendar.add',{id:crypto.randomUUID(),title:'日子',date:'2026-02-30',type:'meet'}),a,now));assert.throws(()=>applyOperation(initialState(now),op('daily.answer',{answer:'x'.repeat(1001)}),a,now))});

const meeting={title:'碰面',date:'2026-12-13',type:'meet',note:''};
const rescheduled={title:'散步',date:'2027-01-01',type:'date',note:'带围巾'};

test('a partner can reschedule an appointment without changing its identity or author',()=>{
 const id=crypto.randomUUID();
 const state=applyOperation(initialState(now),op('calendar.add',{id,...meeting}),a,now);
 const edited=applyOperation(state,op('calendar.edit',{id,expected:meeting,...rescheduled,by:2}),b,now);
 assert.deepEqual(state.calendar,[{id,...meeting,by:1}]);
 assert.deepEqual(edited.calendar,[{id,...rescheduled,by:1}]);
 assert.deepEqual(restoreState(edited,a,now+1).calendar,edited.calendar);
 assert.deepEqual(applyOperation(edited,op('calendar.remove',{id,expected:rescheduled}),a,now).calendar,[]);
 assert.deepEqual(applyOperation(edited,op('calendar.remove',{id}),a,now).calendar,[]);
});

test('stale calendar edits and removals conflict on every field, including a changed note',()=>{
 const id=crypto.randomUUID();
 const state=applyOperation(initialState(now),op('calendar.add',{id,...meeting}),a,now);
 for(const field of Object.keys(meeting)){
  const next=applyOperation(state,op('calendar.edit',{id,...meeting,[field]:rescheduled[field],expected:meeting}),a,now);
  for(const kind of ['calendar.edit','calendar.remove']){
   assert.throws(()=>applyOperation(next,op(kind,{id,...rescheduled,expected:meeting}),b,now),{status:409});
  }
 }
 const removed=applyOperation(state,op('calendar.remove',{id}),a,now);
 assert.throws(()=>applyOperation(removed,op('calendar.edit',{id,...rescheduled,expected:meeting}),b,now),{status:409});
});

test('calendar edits validate the snapshot and form fields without truncating the note',()=>{
 const id=crypto.randomUUID();
 const state=applyOperation(initialState(now),op('calendar.add',{id,...meeting}),a,now);
 for(const invalid of [{expected:undefined},{expected:{...meeting,note:null}},{title:' '},{date:'2027-02-29'},
  {type:'unknown'},{note:'x'.repeat(501)},{note:123}]){
  assert.throws(()=>applyOperation(state,op('calendar.edit',{id,...rescheduled,expected:meeting,...invalid}),b,now),{status:400});
 }
 assert.throws(()=>applyOperation(state,op('calendar.remove',{id,expected:null}),a,now),{status:400});
 assert.deepEqual(state.calendar,[{id,...meeting,by:1}]);
});

test('missed questions can be answered later without inventing past or future questions',()=>{
 const earlier=now-86400000;let state=applyOperation(initialState(earlier),op('daily.answer',{answer:'昨天的心意'}),a,earlier);const day=Object.keys(state.daily)[0];state=applyOperation(state,op('daily.answer',{day,answer:'迟到但认真的回应'}),b,now);assert.equal(publicState(state,now,1).daily[day].revealed,true);assert.throws(()=>applyOperation(state,op('daily.answer',{day:'2000-01-01',answer:'伪造问题'}),b,now));assert.throws(()=>applyOperation(state,op('daily.answer',{day:'2099-01-01',answer:'未来问题'}),b,now));
});
test('ordinary backup imports cannot write another members answers, profile or coupon status',()=>{
 let backup=applyOperation(initialState(now),op('daily.answer',{answer:'属于另一位'}),b,now);backup=applyOperation(backup,op('corner.save',{nickname:'另一位的档案'}),b,now);backup=applyOperation(backup,op('coupon.add',{id:crypto.randomUUID(),title:'另一位送的券'}),b,now);
 const merged=applyOperation(initialState(now),op('import',{data:backup}),a,now);assert.equal(Object.keys(merged.daily).length,0);assert.equal(merged.corners[2],undefined);assert.equal(merged.coupons.length,0);
 const owner=applyOperation(initialState(now),op('import',{data:backup}),{...a,canManageSharedImport:true},now);assert.equal(Object.values(owner.daily)[0].answers[2].text,'属于另一位');assert.equal(owner.corners[2].nickname,'另一位的档案');assert.equal(owner.coupons.length,1);
});
test('restored and merged idea story links reference the new real story IDs',()=>{
 let backup=initialState(now);const story=crypto.randomUUID(),idea=crypto.randomUUID();backup=applyOperation(backup,op('story.add',{id:story,title:'看海',date:'2026-01-01',text:'一起听海浪'}),a,now);backup=applyOperation(backup,op('idea.add',{id:idea,text:'去看海'}),a,now);backup=applyOperation(backup,op('idea.done',{id:idea,storyId:story}),a,now);
 const restored=restoreState(backup,a,now+1);assert.equal(restored.dateIdeas[0].storyId,restored.stories[0].id);const merged=applyOperation(initialState(now),op('import',{data:backup}),a,now);assert.equal(merged.dateIdeas[0].storyId,merged.stories[0].id);
 const completedAt=backup.dateIdeas[0].completedAt;const edited=applyOperation(backup,op('idea.done',{id:idea,storyId:story}),a,now+86400000);assert.equal(edited.dateIdeas[0].completedAt,completedAt);
});
test('only the author can remove an unfinished idea and the draw clears with it',()=>{
 const idea=crypto.randomUUID();let state=applyOperation(initialState(now),op('idea.add',{id:idea,text:'一起散步'}),a,now);state=applyOperation(state,op('idea.draw'),a,now);assert.throws(()=>applyOperation(state,op('idea.remove',{id:idea}),b,now));state=applyOperation(state,op('idea.remove',{id:idea}),a,now);assert.equal(state.dateIdeas.length,0);assert.equal(state.dateDraw,undefined);
});
test('distance promises, futures and tips stay shared with guarded edits and removals',()=>{
 const pid=crypto.randomUUID(),fid=crypto.randomUUID(),tid=crypto.randomUUID();
 let state=applyOperation(initialState(now),op('distance.add',{list:'pledges',id:pid,text:'睡前一定要说晚安'}),a,now);
 state=applyOperation(state,op('distance.add',{list:'futures',id:fid,text:'以后在同一个城市醒来'}),b,now);
 state=applyOperation(state,op('distance.add',{list:'distanceTips',id:tid,text:'视频时一起吃饭'}),a,now);
 assert.equal(state.pledges[0].by,1);assert.equal(state.futures[0].by,2);
 assert.deepEqual(state.distanceTips,[{id:tid,text:'视频时一起吃饭',by:1,createdAt:now,done:false}]);
 state=applyOperation(state,op('distance.done',{list:'futures',id:fid,done:true}),a,now+1);assert.equal(state.futures[0].completedAt,now+1);
 state=applyOperation(state,op('distance.done',{list:'futures',id:fid,done:false}),a,now+2);assert.equal(state.futures[0].completedAt,undefined);
 state=applyOperation(state,op('distance.edit',{list:'pledges',id:pid,text:'每天睡前都说晚安',expected:'睡前一定要说晚安'}),b,now+3);
 assert.equal(state.pledges[0].text,'每天睡前都说晚安');
 assert.throws(()=>applyOperation(state,op('distance.edit',{list:'pledges',id:pid,text:'旧内容',expected:'睡前一定要说晚安'}),a,now+4),{status:409});
 assert.throws(()=>applyOperation(state,op('distance.remove',{list:'pledges',id:pid,expected:'睡前一定要说晚安'}),a,now+5),{status:409});
 state=applyOperation(state,op('distance.remove',{list:'distanceTips',id:tid,expected:'视频时一起吃饭'}),b,now+6);assert.equal(state.distanceTips.length,0);
 assert.throws(()=>applyOperation(state,op('distance.add',{list:'other',id:'whatever0001',text:'哪里'}),a,now));
 assert.throws(()=>applyOperation(state,op('distance.done',{list:'futures',id:fid}),a,now));
 const restored=restoreState(state,a,now+7);assert.equal(restored.pledges[0].text,'每天睡前都说晚安');assert.equal(restored.futures.length,1);assert.equal(restored.distanceTips.length,0);
 let merged=applyOperation(initialState(now),op('distance.add',{list:'distanceTips',id:crypto.randomUUID(),text:'自己的tip'}),a,now);
 merged=applyOperation(merged,op('import',{data:state}),a,now);assert.equal(merged.distanceTips.length,1);assert.equal(merged.pledges.length,1);
});
test('topic box draws an open topic, marks it discussed and clears the draw on removal',()=>{
 const t1=crypto.randomUUID(),t2=crypto.randomUUID();
 let state=applyOperation(initialState(now),op('distance.add',{list:'topics',id:t1,text:'以后家的照片墙'}),a,now);
 state=applyOperation(state,op('distance.add',{list:'topics',id:t2,text:'那件没聊完的事'}),b,now);
 assert.throws(()=>applyOperation(initialState(now),op('topic.draw',{}),a,now)); // 空匣子不能抽签
 const drawn=applyOperation(state,op('topic.draw',{}),b,now+1);assert.ok([t1,t2].includes(drawn.topicDraw.id));assert.equal(drawn.topicDraw.by,2);
 state=applyOperation(drawn,op('distance.done',{list:'topics',id:t2,done:true}),a,now+2);assert.equal(state.topics.find(x=>x.id===t2).done,true);
 state=applyOperation(state,op('topic.draw',{}),a,now+3);assert.equal(state.topicDraw.id,t1);
 state=applyOperation(state,op('distance.done',{list:'topics',id:t1,done:true}),a,now+3.5);
 state=applyOperation(state,op('distance.remove',{list:'topics',id:t1}),a,now+4);
 assert.equal(state.topicDraw,undefined);assert.equal(state.topics.length,1);
 const restoredTopics=restoreState(state,a,now+5);assert.equal(restoredTopics.topics.length,1);assert.equal(restoredTopics.topics[0].done,true);
});
test('the second member cannot change names, start date or intro even through the API',()=>{
 const expected={names:['你','我'],start:'',intro:''};
 let state=applyOperation(initialState(now),op('settings',{expected,names:['LHR','ZYN'],start:'2026-11-27',intro:'山海不远'}),a,now);
 // 成员二原样提交（值没变）可以通过，改了就会被拒绝。
 const same={names:[...state.names],start:state.start,intro:state.intro};
 state=applyOperation(state,op('settings',{expected:same,...same}),b,now+1);
 assert.throws(()=>applyOperation(state,op('settings',{expected:same,names:['LHR','小诺'],start:state.start,intro:state.intro}),b,now+2),{status:403});
 assert.throws(()=>applyOperation(state,op('settings',{expected:same,names:state.names,start:'2026-11-28',intro:state.intro}),b,now+3),{status:403});
 assert.throws(()=>applyOperation(state,op('settings',{expected:same,names:state.names,start:state.start,intro:'偷偷改一句话'}),b,now+4),{status:403});
 // 管理员仍然可以正常修改。
 const after=applyOperation(state,op('settings',{expected:same,names:[...state.names],start:state.start,intro:'新的一句话'}),a,now+5);
 assert.equal(after.intro,'新的一句话');
});
test('story summaries ride along with edits and conflict only when both sides provide them',()=>{
 const sid=crypto.randomUUID();
 let state=applyOperation(initialState(now),op('story.add',{id:sid,date:'2026-10-03',title:'第一次遇见',text:'那天的细节',summary:'我们故事的起点'}),a,now);
 assert.equal(state.stories[0].summary,'我们故事的起点');
 // 旧页面（不带 summary 字段）编辑时不会覆盖概述。
 state=applyOperation(state,op('story.edit',{id:sid,expected:{title:'第一次遇见',date:'2026-10-03',text:'那天的细节'},title:'第一次遇见',date:'2026-10-03',text:'细节更新'}),b,now+1);
 assert.equal(state.stories[0].summary,'我们故事的起点');
 // 新页面的 expected 概述与最新不一致时提示冲突。
 assert.throws(()=>applyOperation(state,op('story.edit',{id:sid,expected:{title:'第一次遇见',date:'2026-10-03',text:'细节更新',summary:'旧概述'},title:'第一次遇见',date:'2026-10-03',text:'细节更新',summary:'新概述'}),a,now+2),{status:409});
 state=applyOperation(state,op('story.edit',{id:sid,expected:{title:'第一次遇见',date:'2026-10-03',text:'细节更新',summary:'我们故事的起点'},title:'第一次遇见',date:'2026-10-03',text:'细节更新',summary:'改好的概述'}),b,now+3);
 assert.equal(state.stories[0].summary,'改好的概述');
 assert.throws(()=>applyOperation(state,op('story.remove',{id:sid,expected:{title:'第一次遇见',date:'2026-10-03',text:'细节更新',summary:'不一样的概述'}}),a,now+4),{status:409});
 assert.throws(()=>applyOperation(initialState(now),op('story.add',{id:'s'.repeat(8),date:'2026-10-03',title:'标题',text:'内容',summary:'x'.repeat(81)}),a,now));
 const restored=restoreState(state,a,now+5);assert.equal(restored.stories[0].summary,'改好的概述');
});
test('redeemed coupons are removed by the first member only and vanish from everywhere',()=>{
 const cid=crypto.randomUUID();
 let state=applyOperation(initialState(now),op('coupon.add',{id:cid,title:'视频夜聊券',note:''}),a,now);
 assert.throws(()=>applyOperation(state,op('coupon.remove',{id:cid}),a,now));
 assert.throws(()=>applyOperation(state,op('coupon.remove',{id:cid}),b,now));
 state=applyOperation(state,op('coupon.claim',{id:cid}),b,now);
 state=applyOperation(state,op('coupon.redeem',{id:cid}),a,now);
 assert.throws(()=>applyOperation(state,op('coupon.remove',{id:cid}),b,now));
 state=applyOperation(state,op('coupon.remove',{id:cid}),a,now);
 assert.equal(state.coupons.length,0);
 assert.throws(()=>applyOperation(state,op('coupon.remove',{id:cid}),a,now));
 const restored=restoreState(state,a,now+1);assert.equal(restored.coupons.length,0);
});
test('letters keep an optional subject alongside the sealed body',()=>{
 const lid=crypto.randomUUID();
 let state=applyOperation(initialState(now),op('letter.add',{id:lid,author:'LHR',subject:'今晚的月亮',text:'想对你说的话',openDate:''}),a,now);
 assert.equal(state.letters[0].subject,'今晚的月亮');
 const old=applyOperation(initialState(now),op('letter.add',{id:'legacy001',author:'ZYN',text:'旧客户端写的信'}),b,now);
 assert.equal(old.letters[0].subject,undefined);
 assert.throws(()=>applyOperation(initialState(now),op('letter.add',{id:'toolong001',author:'ZYN',text:'内容',subject:'x'.repeat(41)}),a,now));
 const restored=restoreState(state,a,now+1);
 assert.equal(restored.letters[0].subject,'今晚的月亮');
 assert.equal(restored.letters[0].text,'想对你说的话');
});
test('corner profiles support free-form entries with legacy migration and admin-only reset',()=>{
 let state=applyOperation(initialState(now),op('corner.save',{nickname:'小太阳',food:'面条',surprise:'手写信'}),a,now);
 // 旧档案第一次条目操作时自动迁移成自由条目（空字段不保留）
 state=applyOperation(state,op('corner.entry.edit',{slot:1,id:'legacy-food',label:'喜欢的食物或口味',value:'面条和饺子',expected:{label:'喜欢的食物或口味',value:'面条'}}),b,now+1);
 assert.equal(state.corners[1].items.length,3);
 assert.equal(state.corners[1].items.find(x=>x.id==='legacy-food').value,'面条和饺子');
 assert.equal(state.corners[1].nickname,undefined);
 // 对方也能往这份档案里添加条目
 const eid=crypto.randomUUID();
 state=applyOperation(state,op('corner.entry.add',{slot:1,id:eid,label:'睡前的小习惯',value:'互道晚安再睡'}),b,now+2);
 assert.equal(state.corners[1].items.at(-1).by,2);
 // 内容有变化时提示冲突，一致时可以保存
 assert.throws(()=>applyOperation(state,op('corner.entry.edit',{slot:1,id:eid,label:'x',value:'y',expected:{label:'睡前的小习惯',value:'不对的旧值'}}),a,now+3),{status:409});
 state=applyOperation(state,op('corner.entry.edit',{slot:1,id:eid,label:'睡前的小习惯',value:'一定要互道晚安',expected:{label:'睡前的小习惯',value:'互道晚安再睡'}}),a,now+4);
 state=applyOperation(state,op('corner.entry.remove',{slot:1,id:eid,expected:{label:'睡前的小习惯',value:'一定要互道晚安'}}),b,now+5);
 assert.equal(state.corners[1].items.length,3);
 // 清空整份档案只有成员一可以
 assert.throws(()=>applyOperation(state,op('corner.clear',{slot:1}),b,now+6),{status:403});
 state=applyOperation(state,op('corner.clear',{slot:1}),a,now+7);
 assert.equal(state.corners[1],undefined);
 // 新格式条目的备份往返
 const backup=applyOperation(initialState(now),op('corner.entry.add',{slot:1,id:'be000001',label:'喜欢的小东西',value:'发夹'}),a,now);
 const restored=restoreState(backup,a,now+8);
 assert.equal(restored.corners[1].items[0].label,'喜欢的小东西');
});
test('discussed topics and completed ideas can only be cleaned up by the first member',()=>{
 const tid=crypto.randomUUID(),iid=crypto.randomUUID();
 let state=applyOperation(initialState(now),op('distance.add',{list:'topics',id:tid,text:'以后的家要几只猫'}),a,now);
 state=applyOperation(state,op('idea.add',{id:iid,text:'去海边看日出'}),a,now);
 // 未聊过的话题不能删；未完成且非作者的灵感不能删
 assert.throws(()=>applyOperation(state,op('distance.remove',{list:'topics',id:tid}),a,now+1));
 assert.throws(()=>applyOperation(state,op('idea.remove',{id:iid}),b,now+2),{status:403});
 state=applyOperation(state,op('distance.done',{list:'topics',id:tid,done:true}),a,now+3);
 state=applyOperation(state,op('idea.done',{id:iid}),a,now+4);
 assert.throws(()=>applyOperation(state,op('distance.remove',{list:'topics',id:tid}),b,now+5),{status:403});
 assert.throws(()=>applyOperation(state,op('idea.remove',{id:iid}),b,now+6),{status:403});
 state=applyOperation(state,op('distance.remove',{list:'topics',id:tid}),a,now+7);
 assert.equal(state.topics.length,0);
 state=applyOperation(state,op('idea.remove',{id:iid}),a,now+8);
 assert.equal(state.dateIdeas.length,0);
});
