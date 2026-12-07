const DOMAIN='arena.7vik.invalid';
const LOGIN=/^[a-z0-9_]{3,20}$/;
export function isClosedPasswordUser(user){
 if(!user?.id||user.is_anonymous||!user.email_confirmed_at||typeof user.email!=='string')return false;
 const [name,host,...extra]=user.email.toLowerCase().split('@');
 return !extra.length&&host===DOMAIN&&LOGIN.test(name??'')&&
  Array.isArray(user.identities)&&user.identities.length>0&&user.identities.every(i=>i.provider==='email');
}
export async function closedPasswordLogin(client,rawName,password){
 const name=String(rawName??'').trim().toLowerCase();
 if(!LOGIN.test(name))throw new Error('Логин: от 3 до 20 латинских букв, цифр или знаков _.');
 if(typeof password!=='string'||!password||password.length>128)throw new Error('Введите пароль.');
 const email=name+'@'+DOMAIN;
 const response=await client.auth.signInWithPassword({email,password});
 if(response.error||!response.data?.session){
  throw new Error(response.error?.status===429?'Слишком много попыток. Попробуйте позже.':'Неверный логин или пароль.');
 }
 try{
  const verified=await client.auth.getUser();
  const user=verified.data?.user;
  if(verified.error||!isClosedPasswordUser(user)||user.email.toLowerCase()!==email)throw Error();
  const member=await client.rpc('r7vik_arena_weekly_board');
  if(member.error||member.data?.result!=='ready')throw Error();
  return user;
 }catch{
  try{await client.auth.signOut({scope:'local'});}catch{}
  throw new Error('Этот аккаунт пока не допущен к закрытому тесту.');
 }
}
