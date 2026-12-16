const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const text=(v,n=1200)=>typeof v==='string'?v.slice(0,n):'';
export function makeSupportBridge(rpc,{actor,isOwner,changed,prepare,visible=()=>null,poll=12000,nonce=()=>crypto.randomUUID()}){
 let rows=[],privateRows=[],active=null,op=null,loads=new Map();
 const signed=()=>{const key=actor();if(active!==key){active=key;rows=[];privateRows=[];op=null;loads.clear();}return key;};
 function map(row){
  if(!uuid.test(row?.id)||typeof row.text!=='string'||typeof row.date!=='string')return null;
  const date=new Date(row.date);
  if(!Number.isFinite(date.valueOf()))return null;
  return {id:row.id,text:text(row.text),username:text(row.nickname,40)||'Игрок',createdAt:date.toLocaleString('ru-RU'),reply:text(row.reply)};
 }
 async function refresh(admin=false){
  const key=signed();if(!key||(admin&&!isOwner()))return false;
  if(loads.has(admin))return loads.get(admin);
  const run=(async()=>{try{
   let source=admin?await Promise.all([rpc('r7vik_support_admin_list',{p_answered:false}),rpc('r7vik_support_admin_list',{p_answered:true})]):[await rpc('r7vik_support_list')];
   if(active!==key||actor()!==key||!source.every(Array.isArray)||(admin&&!isOwner()))return false;
   const data=source.flat().slice(0,100).map(map).filter(Boolean);
   if(JSON.stringify(data)!==JSON.stringify(admin?privateRows:rows)){
    if(admin)privateRows=data;else rows=data;
    changed(admin);
   }
   return true;
  }catch{return false;}})();
  loads.set(admin,run);
  try{return await run;}finally{if(loads.get(admin)===run)loads.delete(admin);}
 }
 async function send(value,id=null){
  const key=signed();
  const message=value.trim();
  if(!key||!message||message.length>1200||(id&&(!isOwner()||!uuid.test(id))))return false;
  if(op?.running)return false;
  if(op?.key!==key||op.message!==message||op.id!==id)op={key,message,id,nonce:nonce()};
  const current=op;current.running=true;
  try{
   if(!id&&!await prepare())return false;
   if(key!==actor())return false;
   const args={p_text:message,p_nonce:current.nonce,...(id?{p_id:id}:{})};
   const result=await rpc(id?'r7vik_support_reply':'r7vik_support_send',args);
   if(key!==actor()||!uuid.test(result?.id))return false;
   if(op===current)op=null;
   await loads.get(Boolean(id));
   if(signed()!==key)return false;
   await refresh(Boolean(id));return true;
  }catch{return false;}
  finally{current.running=false;}
 }
 const check=()=>{
  if(globalThis.document?.hidden)return;
  const mode=visible();
  if(mode==='player'||mode==='admin')void refresh(mode==='admin');
 };
 const timer=poll>0?setInterval(check,poll):null;
 if(timer){globalThis.document?.addEventListener('visibilitychange',check);globalThis.addEventListener?.('online',check);}
 function dispose(){if(timer){clearInterval(timer);globalThis.document?.removeEventListener('visibilitychange',check);globalThis.removeEventListener?.('online',check);}}
 return {signed,refresh,send,dispose,list:(admin=false)=>(signed(),admin?privateRows:rows)};
}
