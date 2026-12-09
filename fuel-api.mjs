/** Dormant adapter. Do not mount into the game until all fuel routes use the server. */
const offer=/^[a-z0-9_]{2,40}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const currencies=new Set(['cash','gold','vip']);
const revisionOK=r=>Number.isInteger(r)&&r>=0&&r<=2147483647;
const isQuote=(price,currency)=>Number.isInteger(price)&&price>=0&&price<=1e9&&currencies.has(currency);
async function request(client,name,args) {
  const ac=new AbortController(), timer=setTimeout(()=>ac.abort(),5500);
  try{
    const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
    if(error||!data||typeof data!=='object'||Array.isArray(data))throw new Error('Сервер заправки не подтвердил ответ.');
    return data;
  }finally{clearTimeout(timer);}
}
function expectState(data){
 if(data.enabled!==true||!Number.isInteger(data.fuel)||data.fuel<0||data.fuel>250||
    data.free_limit!==10||data.capacity!==250)throw new Error('Сервер не подтвердил остаток топлива.');
}
export function makeFuelApi(client,{enabled=false}={}){
  return Object.freeze({
    async state(){
      if(enabled!==true)return {enabled:false};
      const data=await request(client,'r7vik_fuel_state_v62',{});
      if(data.enabled===false)return {enabled:false};
      expectState(data);
      if(typeof data.unlocked!=='boolean'||!Array.isArray(data.offers)||data.offers.length>100||
        data.offers.some(x=>typeof x?.id!=='string'||!offer.test(x.id)||typeof x.title!=='string'||x.title.length>60||
          !Number.isInteger(x.fuel)||x.fuel<1||x.fuel>100||!isQuote(x.price,x.currency)||(x.revision!==undefined&&!revisionOK(x.revision))))throw new Error('Сервер вернул неверные предложения заправки.');
      return data;
    },
    // The UI must keep the same UUID after a timeout/reload until the outcome is confirmed.
    // No HTTP retry or fresh UUID is performed here.
    async buy({id,price,currency,nonce,revision}={}){
      if(enabled!==true)return {result:'disabled'};
      if(typeof id!=='string'||!offer.test(id)||!isQuote(price,currency)||typeof nonce!=='string'||!uuid.test(nonce)||(revision!==undefined&&!revisionOK(revision)))
        throw new Error('Проверь предложение заправки.');
      const args={p_offer:id,p_quote_price:price,p_quote_currency:currency,p_nonce:nonce};
      if(revision!==undefined)args.p_offer_revision=revision;
      const data=await request(client,revision===undefined?'r7vik_fuel_buy':'r7vik_fuel_buy_v2',args);
      if(['purchased','already_purchased'].includes(data.result)){
        expectState(data);
        if(data.offer!==id||!Number.isInteger(data.amount)||data.amount<1||data.amount>100||
          !['cash','gold','vip'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0))
            throw new Error('Сервер не подтвердил покупку топлива.');
      }
      return data;
    }
  });
}
