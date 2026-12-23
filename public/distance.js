// 异地房间：我们的约定、我们的未来，和两个人一起攒的异地小tip。
const DISTANCE_TEXT={
 pledges:{label:'约定',empty:'还没有约定哦，写下第一条吧 ♡',placeholder:'写下我们的一条约定，比如「睡前一定要说晚安」',added:'这条约定我们记下了 ♡',saved:'改好啦 ♡',done:'这条约定我们守住了 ♡',undone:'继续一起守着呀',toggle:'守住这条约定'},
 futures:{label:'未来',empty:'未来还空着呢，把第一个梦想放进来 ♡',placeholder:'我们想一起实现的，比如「以后在同一个城市醒来」',added:'又多了一个想一起抵达的以后 ♡',saved:'改好啦 ♡',done:'又实现了一个未来 ♡',undone:'继续期待呀',toggle:'一起实现了'},
 distanceTips:{label:'小tip',empty:'还没有小tip，两个人一起攒起来吧 ♡',placeholder:'想到一条异地小tip……',added:'小tip 攒进去了 ♡',saved:'改好啦 ♡'}
};
let tipIndex=0,distanceEditing=null;
function distanceRows(list){return state[list]||[]}
function distanceEditor(list,expected){
 return '<form class="tip-form" data-distance-save="'+list+'"><input maxlength="200" autocomplete="off" aria-label="'+DISTANCE_TEXT[list].label+'的内容" value="'+esc(expected)+'" placeholder="'+esc(DISTANCE_TEXT[list].placeholder)+'" required><button class="primary" type="submit">保存</button><button class="text-button" type="button" data-distance-cancel>取消</button></form>';
}
function distanceRow(list,row){
 const text=esc(row.text),done=!!row.done;
 if(distanceEditing&&distanceEditing.list===list&&distanceEditing.id===row.id)
  return '<div class="wish-row">'+distanceEditor(list,row.text)+'</div>';
 return '<div class="wish-row'+(done?' done':'')+'"><button class="wish-toggle" type="button" data-distance-done="'+list+':'+row.id+'" aria-pressed="'+done+'" aria-label="'+(done?DISTANCE_TEXT[list].undone:DISTANCE_TEXT[list].toggle)+'「'+text+'」">'+(done?'✓':'')+'</button><span>'+text+'</span><button class="text-button" type="button" data-distance-edit="'+list+':'+row.id+'" aria-label="编辑'+DISTANCE_TEXT[list].label+'「'+text+'」">编辑</button><button class="remove" type="button" data-distance-remove="'+list+':'+row.id+'" aria-label="移除'+DISTANCE_TEXT[list].label+'「'+text+'」">×</button></div>';
}
function renderDistanceLists(){
 for(const list of ['pledges','futures']){
  // 对方刚改过也让手头的编辑先留着，保存或取消后再看最新的。
  if(distanceEditing&&distanceEditing.list===list&&document.querySelector('[data-distance-save="'+list+'"]'))continue;
  const rows=distanceRows(list);
  renderContent('[data-distance-list="'+list+'"]',rows.length?[...rows].reverse().map(row=>distanceRow(list,row)).join(''):'<p class="distance-empty">'+DISTANCE_TEXT[list].empty+'</p>');
 }
}
function renderTips(){
 const box=$('#tip-stage');if(!box)return;
 const tips=distanceRows('distanceTips');
 if(distanceEditing&&distanceEditing.list==='distanceTips'){
  if(!document.querySelector('[data-distance-save="distanceTips"]')){box.innerHTML=distanceEditor('distanceTips',distanceEditing.expected);$('#tip-counter').textContent=''}
  return;
 }
 if(!tips.length){box.innerHTML='<p class="distance-empty">'+DISTANCE_TEXT.distanceTips.empty+'</p>';$('#tip-counter').textContent='';return}
 if(tipIndex>=tips.length)tipIndex=0;
 const tip=tips[tipIndex];
 box.innerHTML='<p class="tip-text">'+esc(tip.text)+'</p><div class="tip-actions"><button class="text-button" type="button" data-distance-edit="distanceTips:'+tip.id+'">编辑</button><button class="remove" type="button" data-distance-remove="distanceTips:'+tip.id+'" aria-label="移除这条小tip">×</button></div>';
 $('#tip-counter').textContent=(tipIndex+1)+' / '+tips.length;
}
function renderDistance(){renderDistanceLists();renderTips()}
function confirmDistanceRemove(list,id){
 const row=distanceRows(list).find(x=>x.id===id);
 if(!row)return toast('这条记录已不存在。');
 modal('把这条'+DISTANCE_TEXT[list].label+'收走吗？','<p class="answer-note">'+esc(row.text)+'</p><p class="form-help">移除会同步到两台设备，想好了再移除哦。</p><div class="form-actions"><button class="outline" id="distance-keep">留下它</button><button class="primary" id="distance-remove-ok">确认移除</button></div>');
 $('#distance-keep').onclick=close;
 const button=$('#distance-remove-ok');
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;$('#modal').dataset.busy='1';
  try{await mutate('distance.remove',{list,id,expected:row.text});$('#modal').dataset.busy='0';close();toast('已移除')}
  catch(err){$('#modal').dataset.busy='0';if(!err.stale)toast(err.message)}
  finally{button.disabled=false}
 };
}
document.querySelectorAll('[data-distance-form]').forEach(form=>{
 form.onsubmit=async e=>{
  e.preventDefault();if(!needReady())return;
  const list=form.dataset.distanceForm,input=form.querySelector('input'),value=input.value.trim();
  if(!value)return;
  const btn=e.submitter;btn.disabled=true;
  try{await mutate('distance.add',{list,id:uid(),text:value});input.value='';toast(DISTANCE_TEXT[list].added)}
  catch(err){toast(err.message)}finally{btn.disabled=false}
 };
});
// 编辑行和攒 tip 的表单都是临时渲染出来的，交给提交事件统一处理。
document.addEventListener('submit',async e=>{
 const form=e.target&&e.target.closest?e.target.closest('form[data-distance-save]'):null;
 if(!form)return;
 e.preventDefault();if(!needReady())return;
 const list=form.dataset.distanceSave,value=form.querySelector('input').value.trim();
 if(!value)return;
 const editing=distanceEditing,button=form.querySelector('button[type=submit]');
 button.disabled=true;
 try{
  if(editing&&editing.id)await mutate('distance.edit',{list,id:editing.id,text:value,expected:editing.expected});
  else{await mutate('distance.add',{list,id:uid(),text:value});if(list==='distanceTips')tipIndex=Math.max(0,distanceRows('distanceTips').length-1)}
  distanceEditing=null;renderDistance();toast(editing&&editing.id?DISTANCE_TEXT[list].saved:DISTANCE_TEXT[list].added);
 }catch(err){toast(err.message)}finally{button.disabled=false}
});
document.addEventListener('click',async e=>{
 const b=e.target&&e.target.closest?e.target.closest('button'):null;if(!b)return;
 if(b.id==='tip-add'){if(!needReady())return;distanceEditing={list:'distanceTips',id:'',expected:''};renderTips();return}
 if(b.id==='tip-prev'||b.id==='tip-next'){const tips=distanceRows('distanceTips');if(!tips.length)return;distanceEditing=null;tipIndex=(tipIndex+(b.id==='tip-next'?1:-1)+tips.length)%tips.length;renderTips();return}
 if(b.dataset.distanceCancel){distanceEditing=null;renderDistance();return}
 if(b.dataset.distanceDone){
  if(!needReady())return;
  const [list,id]=String(b.dataset.distanceDone).split(':'),row=distanceRows(list).find(x=>x.id===id);
  if(!row)return;
  b.disabled=true;
  try{await mutate('distance.done',{list,id,done:!row.done});toast(row.done?DISTANCE_TEXT[list].undone:DISTANCE_TEXT[list].done)}
  catch(err){if(!err.stale)toast(err.message)}finally{b.disabled=false}
  return;
 }
 if(b.dataset.distanceEdit){
  if(!needReady())return;
  const [list,id]=String(b.dataset.distanceEdit).split(':'),row=distanceRows(list).find(x=>x.id===id);
  if(!row)return;
  distanceEditing={list,id,expected:row.text};
  if(list==='distanceTips')renderTips();else renderDistanceLists();
  return;
 }
 if(b.dataset.distanceRemove){if(!needReady())return;const [list,id]=String(b.dataset.distanceRemove).split(':');confirmDistanceRemove(list,id);return}
});
// 小tip 每 7 秒轻轻翻一条；只在异地房间、页面可见且没有正在编辑时转。
setInterval(()=>{if(document.hidden||distanceEditing||document.body.dataset.roomPage!=='distance')return;const tips=distanceRows('distanceTips');if(tips.length>1){tipIndex=(tipIndex+1)%tips.length;renderTips()}},7000);
renderDistance();
window.LITTLE_DAYS_DISTANCE_READY=true;
