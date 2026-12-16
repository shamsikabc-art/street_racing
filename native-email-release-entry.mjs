import {bindNativeEmailForm} from './native-email-form-binding.mjs';
import {makeNativeEmailGuestBridge} from './native-email-guest-bridge.mjs';
import {registrationTransport} from './email-signup-edge/transport.mjs';

const root='https://shamsikabc-art.github.io/street_racing/';
const project='https://ptljdccetxmxgstojrpm.supabase.co';

// The caller provides the game's already initialized clients and entry callbacks;
// do not create an alternate game, admin screen, save namespace, or OAuth client.
export function installNativeEmailRelease({site,endpoint,releaseReady=false,window,client,guestClient,guestRace,progress,enter,old,fetcher}){
 if(releaseReady!==true||new URL('./',site).href!==root||endpoint?.url!==project||
    endpoint?.emailRegistrationProtocol!=='7vik-email-r1')return false;
 if(!endpoint.key||typeof window?.r7vikInstallEmailLogin!=='function'||
    typeof window?.r7vikIsCurrentGuest!=='function'||
    typeof window?.r7vikActiveGuestForSignup!=='function')return false;
 const activeGuest=()=>window.r7vikActiveGuestForSignup();
 const storage=window.sessionStorage;
 const transport=registrationTransport({projectUrl:project,publicAnonJwt:endpoint.registrationAnonJwt||endpoint.key,fetcher});
 const guest=guestClient&&guestRace?makeNativeEmailGuestBridge({storage,guestClient,guestRace,accountClient:client,activeGuest,progress}):null;
 return bindNativeEmailForm({ready:true,install:x=>window.r7vikInstallEmailLogin(x),client,storage,enter,old,guest,
  guestActive:()=>window.r7vikIsCurrentGuest()===true,
  ...transport});
}
