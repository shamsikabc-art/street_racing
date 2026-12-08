const LIMIT=402;
const FRAME_MS=280;
const finite=(x,low,high)=>Math.min(high,Math.max(low,Number.isFinite(Number(x))?Number(x):low));

export function makeArenaController(rpc, render,{clock=Date.now,onError=()=>{}}={}){
 let car=null,match=null,active=false,busy=false,phase='lobby',pressed=false,previousGas=false,gasSent=0;
 let waiting=null, seq=0, queue=[], closing=false;
 function report(data){
   if(closing){if(data.match)match=data.match;return;}
   if(data.match && data.match!==match){match=data.match;waiting=null;seq=data.drivers.find(d=>d.me)?.seq??0;previousGas=false;}
   const me=data.drivers?.find(d=>d.me);
   if(me){seq=Math.max(seq,me.seq||0);if(waiting&&waiting.seq<=seq)waiting=null;}
   phase=data.outcome==='live'?(data.countdown_ms>0?'countdown':'running'):(data.outcome?'result':data.queued?'queue':'lobby');
   if(phase==='result'){active=false;pressed=false;}
   render({...data,phase});
 }
 async function start(carId){
  if(active||busy||closing)return;
  car=carId;match=null;active=true;busy=true;phase='queue';seq=0;queue=[];waiting=null;
  render({phase});
  try{report(await rpc('r7vik_arena_queue',{p_car_id:car}));}
  catch(error){active=false;if(!closing){report({});onError(error);}}
  finally{busy=false;if(closing)void finishLeave();}
 }
 function enqueue(action){if(phase==='running'&&queue.length<4)queue.push(action);}
 function gas(value){pressed=!!value;}
 async function pulse(){
  if(!active||busy)return;
  busy=true;
  try{
   if(!match){report(await rpc('r7vik_arena_queue'));return;}
   if(waiting===null){
    let action=queue.shift();
    if(!action && ((pressed&&clock()-gasSent>530)||pressed!==previousGas)){
      action=pressed?'gas':'release';gasSent=clock();previousGas=pressed;
    }
    if(action)waiting={action,seq:seq+1};
   }
   report(await rpc('r7vik_arena_tick',{p_match:match,p_action:waiting?.action??'poll',p_sequence:waiting?.seq??null}));
  }catch(error){if(!closing)onError(error);}
  finally{busy=false;if(closing)void finishLeave();}
 }
 async function finishLeave(){
  if(!closing||busy)return;
  busy=true;
  const m=match, c=car;
  match=null;car=null;
  try{
   if(m)await rpc('r7vik_arena_tick',{p_match:m,p_action:'leave'});
   else if(c)await rpc('r7vik_arena_queue',{p_leave:true});
  }catch{}
  finally{busy=false;closing=false;}
 }
 function leave(){
  if(closing)return true;
  closing=true;active=false;pressed=false;previousGas=false;queue=[];waiting=null;phase='lobby';
  if(!busy)void finishLeave();
  return true;
 }
 return Object.freeze({start,pulse,leave,canOpen:()=>!active&&!busy&&!closing,gas,shift:()=>enqueue('shift'),nitro:()=>enqueue('nitro')});
}

export function mountOnlineArena({rpc,selectedCar,visuals,background=()=>null,onReward=()=>{},onStart=()=>{},onClose=()=>{},prefix="r7arena",onState=()=>{},onFuel=()=>{},d=document,w=window}){
 const e=id=>d.getElementById(id);
 const dakar=prefix==='r7dakar',street=prefix==='r7street',cup=prefix==='r7cup',solo=street||dakar||cup;
 const root=e(prefix),canvas=e(prefix+'-map'),status=e(prefix+'-status');
 let phase='lobby',ticker=null,opening=false,trackSrc='',trackArt=null,fuelNeeded=0,streetArtMatch=null;
 const shownRewards=new Set();
 const findLabel=e(prefix+'-find').textContent||'Ещё заезд';
 const controller=makeArenaController(rpc,render,{onError:()=>{
   status.textContent='Связь с сервером прервалась. Проверь интернет.';
 }});
 function render(data){
  phase=data.phase;
  if(solo&&data.new_start)onStart(data);
  onState(data);
  fuelNeeded=data.reason==='fuel'&&Number.isInteger(data.needed)?data.needed:0;
  const view=w.r7vikV62RaceView;
  if(typeof view==='function'&&root.dataset){
   const visible=view(prefix,data,{gas:controller.gas,shift:controller.shift,nitro:controller.nitro,close});
   root.dataset.v62Mode=visible?'race':['queue','lobby','result'].includes(phase)?'wait':'debug';
  }
  const distance=dakar?finite(data.distance||500,500,900):LIMIT;
  if(phase==='result'&&ticker){w.clearInterval(ticker);ticker=null;}
  const isLive=phase==='running'||phase==='countdown';
  const self=data.drivers?.find(x=>x.me),opponent=data.drivers?.find(x=>!x.me);
  for(const name of ['gas','shift','nitro'])e(prefix+'-'+name).disabled=!isLive||(name==='nitro'&&!!self?.nitro_used)||(name!=='gas'&&phase==='countdown');
  if(phase==='queue')status.textContent=solo?'Подключаем заезд к серверу…':'Ищем другого игрока. Бот не будет подставлен.';
  else if(phase==='countdown')status.textContent='Старт через '+Math.max(1,Math.ceil(data.countdown_ms/1000));
  else if(phase==='running')status.textContent='Заезд идёт: '+(data.elapsed_ms/1000).toFixed(1)+' с';
  else if(phase==='result'){
   status.textContent=data.outcome==='finish'?(data.winner==='me'?'Победа!':'Соперник победил.'):data.outcome==='tie'?'Ничья.':'Заезд завершён без результата.';
   if(data.outcome==='unavailable')status.textContent=data.message||'Заезд недоступен.';
   if(cup&&data.outcome==='finish'&&data.scoring!=='wins')status.textContent='Финиш: '+(data.finish_ms/1000).toFixed(2)+' с. Результат сохранён.';
   if(dakar&&data.outcome==='finish'){
    const r=data.reward||{};
    const parts=[r.cash?'$'+r.cash:'',r.respect?r.respect+' Респекта':'',r.gold?r.gold+' золота':'',r.vip?r.vip+' VIP':''].filter(Boolean);
    if(parts.length)status.textContent+=' Награда: '+parts.join(' · ')+'.';
    if(data.match&&!shownRewards.has(data.match)){
     shownRewards.add(data.match);void Promise.resolve(onReward(data.match,data)).catch(()=>{});
    }
   }else if(street&&data.reward?.cash>0){
    status.textContent+=' +$'+data.reward.cash+(data.reward.respect?' и +'+data.reward.respect+' Респекта.':'.');
    if(!shownRewards.has(data.match)){
     shownRewards.add(data.match);void Promise.resolve(onReward(data.match,data)).catch(()=>{});
    }
   }else if(!solo&&data.winner==='me'&&Number.isInteger(data.reward?.gold)&&data.reward.gold>0){
    const label=data.reward.gold===1?' золото':' золота';
    const vip=Number.isInteger(data.reward.vip)&&data.reward.vip>0?' и +'+data.reward.vip+' VIP':'';
    status.textContent+=' +'+data.reward.gold+label+vip+'.';
    if(!shownRewards.has(data.match)){
     shownRewards.add(data.match);void Promise.resolve(onReward(data.match)).catch(()=>{});
    }
   }else if(!solo&&data.winner==='me'&&data.reward?.gold===0){
    status.textContent+=' Дневной лимит наград уже исчерпан. Заезд засчитан.';
   }else if(data.reward_enabled&&data.outcome==='finish'&&data.winner==='me'){
    status.textContent+=' Награда не начислена: оба игрока должны активно участвовать до финиша.';
   }
  }else status.textContent=cup?'Турнир · заезд на время':dakar?'Дакар готов к старту.':street?'Уличный заезд готов.':'Арена готова к поиску.';
  e(prefix+'-self').textContent=self?.nick??'Ты';
  e(prefix+'-other').textContent=opponent?.nick??'Соперник';
  e(prefix+'-speed').textContent=String(Math.round(finite(self?.speed,0,180)*3.6))+' км/ч';
  e(prefix+'-gear').textContent='Передача '+finite(self?.gear,1,6);
  e(prefix+'-rpm').value=finite(self?.rpm,0,7000);
  e(prefix+'-progress-a').max=distance;e(prefix+'-progress-b').max=distance;
  e(prefix+'-progress-a').value=finite(self?.distance,0,distance);
  e(prefix+'-progress-b').value=finite(opponent?.distance,0,distance);
  const ctx=canvas.getContext('2d');
  if(ctx){
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#151923';ctx.fillRect(0,0,canvas.width,canvas.height);
   const frozen=street&&data.match&&data.match===streetArtMatch;
   const src=frozen?trackSrc:solo&&background();
   if(street)streetArtMatch=data.match||null;
   if(src!==trackSrc){trackSrc=src;trackArt=null;if(src && w.Image){trackArt=new w.Image();trackArt.src=src;}}
   if(trackArt?.complete&&trackArt.naturalWidth){
    const scale=Math.max(canvas.width/trackArt.naturalWidth,canvas.height/trackArt.naturalHeight);
    const width=trackArt.naturalWidth*scale,height=trackArt.naturalHeight*scale;
    ctx.drawImage(trackArt,(canvas.width-width)/2,(canvas.height-height)/2,width,height);
   }
   ctx.strokeStyle='#ffba38';ctx.setLineDash([12,9]);ctx.beginPath();ctx.moveTo(0,85);ctx.lineTo(canvas.width,85);ctx.stroke();ctx.setLineDash([]);
   ctx.strokeStyle='#eee';ctx.beginPath();ctx.moveTo(canvas.width-26,15);ctx.lineTo(canvas.width-26,155);ctx.stroke();
   for(const [driver,y] of [[self,72],[opponent,147]])if(driver){
    const x=52+(canvas.width-100)*finite(driver.distance,0,distance)/distance;
    try{visuals(ctx,x,y,driver.car);}catch{ctx.fillStyle='#ea873e';ctx.fillRect(x-14,y-10,28,10);}
   }
  }
  const find=e(prefix+'-find');
  find.hidden=!(phase==='result'||phase==='lobby');
  find.textContent=fuelNeeded?'На заправку':findLabel;
 }
 async function open(context){
  if(opening||!controller.canOpen()){w.showToast?.("Выходим из предыдущего заезда. Попробуй через секунду.");return false;}
  const car=selectedCar(context);
  if(!car)return false;
  opening=true;root.hidden=false;
  try{await controller.start(car);}finally{opening=false;}
  if(!root.hidden&&!ticker&&phase!=='lobby'&&phase!=='result')ticker=w.setInterval(()=>void controller.pulse(),FRAME_MS);
  return true;
 }
 const stopGas=()=>controller.gas(false);
 const gas=e(prefix+'-gas');
 gas.addEventListener('pointerdown',ev=>{ev.preventDefault();gas.setPointerCapture?.(ev.pointerId);controller.gas(true);});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])gas.addEventListener(name,stopGas);
 e(prefix+'-shift').addEventListener('click',controller.shift);
 e(prefix+'-nitro').addEventListener('click',controller.nitro);
 function close(){root.hidden=true;w.r7vikV62RaceView?.(prefix,{phase:'closed'});if(ticker)w.clearInterval(ticker);ticker=null;controller.leave();onClose();}
 e(prefix+'-find').addEventListener('click',()=>{
   if(fuelNeeded){const required=fuelNeeded;close();onFuel(required);return;}
   void open();
 });
 e(prefix+'-close').addEventListener('click',close);
 w.addEventListener('blur',stopGas);
 d.addEventListener('visibilitychange',()=>{if(d.hidden)stopGas();});
 d.addEventListener('keydown',ev=>{
   if(root.hidden||root.dataset?.v62Mode==='race'||!['running','countdown'].includes(phase))return;
   if(['KeyW','ArrowRight'].includes(ev.code)){ev.preventDefault();controller.gas(true);}
   if(['Space','ArrowUp'].includes(ev.code)&&!ev.repeat){ev.preventDefault();controller.shift();}
   if(ev.code==='KeyN'&&!ev.repeat){ev.preventDefault();controller.nitro();}
 });
 d.addEventListener('keyup',ev=>{if(['KeyW','ArrowRight'].includes(ev.code))stopGas();});
 return {open};
}
