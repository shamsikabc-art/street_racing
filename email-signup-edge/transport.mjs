const resultSet=new Set(['available','ready','nickname_taken','nickname_invalid','email_invalid','rate_limited','disabled','invalid_request']);
export function registrationTransport({projectUrl,publicAnonJwt,fetcher=globalThis.fetch}){
 const host=new URL(projectUrl);
 if(host.protocol!=='https:'||host.pathname!=='/'||host.search||host.hash||host.username||host.password)
  throw TypeError('Expected configured project origin');
 const route=new URL('/functions/v1/vik7-registration-intent',host);
 const headers={'Content-Type':'application/json'};
 if(publicAnonJwt!==undefined){
  let claims;
  try {
   if(typeof publicAnonJwt!=='string'||!/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(publicAnonJwt)) throw Error();
   const part=publicAnonJwt.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
   claims=JSON.parse(atob(part));
  } catch { throw TypeError('Expected public project anon token'); }
  if(claims.role!=='anon'||(claims.ref&&claims.ref!==host.hostname.split('.')[0]))
   throw TypeError('Expected public project anon token');
  headers.apikey=publicAnonJwt;
  headers.Authorization='Bearer '+publicAnonJwt;
 }

 const send=async (action,email,nickname)=>{
  const response=await fetcher(route.href,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
   signal:AbortSignal.timeout(7000),headers,
   body:JSON.stringify({action,email,nickname})});
  const data=await response.json();
  if(!resultSet.has(data?.result)||(['ready','available'].includes(data.result)&&!response.ok))
   throw Object.assign(Error(),{code:'request_failed'});
  return data;
 };
 return Object.freeze({checkNickname:async(e,n)=>(await send('check',e,n)).result,
  serverIssue:({email,nickname})=>send('issue',email,nickname)});
}
