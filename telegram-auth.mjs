export const TELEGRAM_PROVIDER='custom:telegram';
export function canEnterOnline(verifiedUser) {
 if(!verifiedUser?.id || verifiedUser.is_anonymous===true)return false;
 return Boolean(verifiedUser.email_confirmed_at) ||
  (verifiedUser.app_metadata?.provider===TELEGRAM_PROVIDER &&
   verifiedUser.identities?.some(x=>x.provider===TELEGRAM_PROVIDER)===true);
}
export function attachTelegramLogin(client,allowedReturn){
 const redirectTo=new URL(allowedReturn);
 if(redirectTo.protocol!=='https:'||redirectTo.search||redirectTo.hash||redirectTo.username||redirectTo.password)
  throw new Error('Вход через Telegram требует проверенный HTTPS-адрес.');
 return async function telegramLogin(){
  const {error}=await client.auth.signInWithOAuth({provider:TELEGRAM_PROVIDER,
    options:{redirectTo:redirectTo.href,scopes:'openid profile'}});
  if(error)throw new Error('Не удалось открыть Telegram. Попробуй позже.');
 };
}
