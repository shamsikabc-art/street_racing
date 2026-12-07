const id=x=>typeof x==='string'&&/^[a-z0-9_]{2,64}$/.test(x);
const valid=x=>x&&id(x.car)&&id(x.item)&&['color','rim'].includes(x.kind);
export function attachStyle(client,{account,onRead,changed,canRead=()=>true,win=window,doc=document}){
 let flight=null,last=0,who=null,seq=0;
 function align(){const now=account();if(now!==who){who=now;last=0;seq++;flight=null;}return who;}
 async function call(rpc,args={}){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6500);
  try{
   const {data,error}=await client.rpc(rpc,args).abortSignal(ctl.signal);
   if(error)throw Error('Сервер не подтвердил тюнинг.');
   return data;
  }finally{clearTimeout(timer);}
 }
 async function refresh(force=false){
  const owner=align();
  if(!owner||!canRead())return;
  if(flight)return flight;
  if(!force&&Date.now()-last<14000)return;
  last=Date.now();const stamp=seq;
  let task;
  task=call('r7vik_live_style_read').then(rows=>{
   if(align()===owner&&seq===stamp&&Array.isArray(rows)&&rows.every(valid))onRead(owner,rows);
  }).catch(()=>{}).finally(()=>{if(flight===task)flight=null;});
  flight=task;return flight;
 }
 async function set(car,kind,item){
  const owner=align();
  if(!owner||!valid({car,kind,item}))return false;
  const stamp=++seq;flight=null;
  try{
   const row=await call('r7vik_live_style_set',{p_car:car,p_kind:kind,p_item:item});
   if(align()!==owner||seq!==stamp||!valid(row)||row.car!==car||row.kind!==kind||row.item!==item||row.result!=='saved')return false;
   if(row.changed===true)changed();
   return true;
  }catch{return false;}
  finally{last=0;}
 }
 win.setInterval(()=>{if(!doc.hidden)void refresh();},15000);
 win.addEventListener('focus',()=>void refresh());
 win.addEventListener('online',()=>void refresh(true));
 return {set,refresh};
}
