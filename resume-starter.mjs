export async function resolveStarterResume({firstFifty,flow,nickname,rpc}){
 const valid=x=>typeof x==='string'&&/^[A-Za-z0-9_]{3,24}$/.test(x);
 if(flow==='signup'&&valid(nickname))return nickname;
 if(firstFifty!==true||(flow!==null&&flow!=='login'))return null;
 const serverName=await rpc('vik7_ongoing50_own_nickname');
 return valid(serverName)?serverName:null;
}