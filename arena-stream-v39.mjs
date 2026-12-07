const matchId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const nick=/^[A-Za-z0-9_]{3,24}$/;
const ranged=(x,n)=>Number.isFinite(x)&&x>=0&&x<=n;
export function createArenaStream(client,render){
 let channel=null, sub=null, supported=true;
 function close(){
  const old=channel;
  channel=null;sub=null;
  if(old){try{void Promise.resolve(client.removeChannel(old)).catch(()=>{});}catch{}}
 }
 function observe(frame){
  if(frame.phase==='result'){close();return;}
  if(!supported||typeof client.channel!=='function'||!['countdown','running'].includes(frame.phase)||!matchId.test(frame.match))return;
  if(sub?.match===frame.match)return;
  const a=frame.drivers?.find(d=>d.me),b=frame.drivers?.find(d=>!d.me);
  if(!a||!b||!nick.test(a.nick)||!nick.test(b.nick)||a.nick===b.nick)return;
  close();
  const entry={match:frame.match,a:a.nick,b:b.nick,ready:false,last:-1};
  sub=entry;
  try{
   channel=client.channel('7vik-arena:'+frame.match,{config:{private:true}});
   channel.on('broadcast',{event:'pose'},({payload})=>{
    if(sub!==entry||!entry.ready||payload?.match!==entry.match||
       !ranged(payload.elapsed,60000)||payload.elapsed<=entry.last||
       !Array.isArray(payload.drivers)||payload.drivers.length!==2)return;
    const player=payload.drivers.find(d=>d?.nick===entry.a),opponent=payload.drivers.find(d=>d?.nick===entry.b);
    if(!player||!opponent||![player,opponent].every(d=>ranged(d.distance,402)&&ranged(d.speed,180)))return;
    entry.last=payload.elapsed;
    render(entry.match,payload.elapsed,player.distance,opponent.distance,player.speed,opponent.speed);
   }).subscribe(status=>{if(sub===entry)entry.ready=status==='SUBSCRIBED';});
  }catch{close();}
 }
 return {observe,close,ready:match=>supported&&sub?.match===match&&sub.ready,disable(){supported=false;close();}};
}
