import {makeNativeEmailRegistration} from './native-email-registration.mjs';
const failure=code=>Object.assign(new Error(code),{code});

// Call only from the release boot path after server readiness has been checked.
// Reuse the approved form renderer and original CSS. Guest mode stays disabled
// here unless this same transport can bind a genuine guest transfer ticket.
export function bindNativeEmailForm({ready=false,install,client,checkNickname,serverIssue,enter,old,storage,guest=null,guestActive=()=>false}) {
 if(ready!==true)return false;
 if(typeof install!=='function'||typeof checkNickname!=='function'||!client?.auth||typeof client.rpc!=='function')
  throw new TypeError('Expected existing account form and transport');
 const auth=makeNativeEmailRegistration({account:client.auth,issue:serverIssue,enter,old,storage,guest,
  claim:async intent=>{
   const {data,error}=await client.rpc('r7vik_native_email_claim',{p_intent:intent});
   if(error)throw error;
   return data;
  }
 });
 const preserveGuest=email=>{if(guestActive()&&!auth.ownsGuestAttempt(email))throw failure('guest_transfer_pending');};
 install({
  otpDigits:auth.otpDigits,loginOnly:false,namedSignup:true,recoveryEnabled:true,guestRegistration:!!guest,
  pendingRegistrationEmail:auth.pendingRegistrationEmail,checkNickname,
  async register(email,password,nickname){
   const useGuest=guestActive();
   if(useGuest&&!guest)throw failure('guest_transfer_pending');
   const availability=await checkNickname(email,nickname);
   if(availability!=='available')throw failure(availability||'account_not_admitted');
   return auth.register(email,password,nickname,useGuest);
  },
  async verify(...args){preserveGuest(args[0]);return auth.verify(...args);},
  async resend(...args){preserveGuest(args[0]);return auth.resend(...args);},
  async login(...args){preserveGuest(args[0]);return auth.login(...args);},
  recover:auth.recover,reset:auth.reset
 });
 return true;
}
