const fail=code=>Object.assign(Error(code),{code});
const email=s=>{
 const e=typeof s==='string'?s.trim().toLowerCase():'';
 if(e.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))throw fail('invalid_credentials');
 return e;
};
const pw=(p,fresh)=>{if(typeof p!=='string'||p.length<(fresh?6:1)||p.length>128)throw fail('invalid_credentials');return p;};
const data=async p=>{const r=await p;if(r.error)throw r.error;if(!r.data)throw fail('request_failed');return r.data;};
export function makeNativeEmailPassword({client,recovery,enter}){
 let pending=null;
 return Object.freeze({
  async login(e,p){
   await data(client.auth.signInWithPassword({email:email(e),password:pw(p,false)}));
   try{await enter();}catch(ex){await client.auth.signOut({scope:'local'});throw ex;}
  },
  async recover(e){const address=email(e);await data(recovery.auth.resetPasswordForEmail(address));pending=address;},
  async reset(e,token,p){
   const address=email(e),password=pw(p,true);
   if(pending!==address||typeof token!=='string'||!/^\d{6}$/.test(token.trim()))throw fail('otp_expired');
   const {session}=await data(recovery.auth.verifyOtp({type:'recovery',email:address,token:token.trim()}));
   try{
    const {user}=await data(recovery.auth.getUser());
    if(!session?.user?.id||user?.id!==session.user.id||user.email?.toLowerCase()!==address||
     user.is_anonymous!==false||!user.email_confirmed_at)throw fail('email_not_confirmed');
    await data(recovery.auth.updateUser({password}));
    pending=null;
   }finally{await recovery.auth.signOut({scope:'local'});}
  }
 });
}
