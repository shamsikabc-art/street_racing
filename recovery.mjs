export const cleanCode=v=>typeof v==='string'?v.replace(/[\s-]/g,'').toLowerCase():'';
export const validCode=v=>/^[a-f0-9]{48}$/.test(cleanCode(v));
export const loginName=v=>String(v??'').trim().toLowerCase();
export const validLogin=v=>/^[a-z0-9_]{3,20}$/.test(v);
export const PASSWORD_MIN_LENGTH=6;
export const validNewPassword=v=>typeof v==='string'&&[...v].length>=PASSWORD_MIN_LENGTH&&new TextEncoder().encode(v).byteLength<=72;
export function newRecoveryCode(){
 const v=crypto.getRandomValues(new Uint8Array(24));
 return Array.from(v,n=>n.toString(16).padStart(2,'0')).join('').match(/.{1,6}/g).join('-');
}
export async function codeHash(login,code){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('7vik:offline-recovery:1:'+login+':'+cleanCode(code)));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
