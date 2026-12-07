export function makeWorldChatApi(client) {
 async function rpc(name,args={}) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(controller.signal);
   if(error)throw Object.assign(new Error('World chat request failed'),{code:error.code});
   return data;
  }finally{clearTimeout(timer);}
 }
 return Object.freeze({
  async list() {
    const result=await rpc('r7vik_chat_list');
    if(!Array.isArray(result))throw new Error('Invalid chat response');
    return result;
  },
  send:(text,nonce)=>rpc('r7vik_chat_send',{p_text:text,p_nonce:nonce}),
 });
}
