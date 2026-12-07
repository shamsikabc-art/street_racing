export function createBankExchange(client,{readAccount,onWallet,storage=localStorage,uuid=()=>globalThis.crypto.randomUUID()}){
 let inflight=false;
 const rpc=async(name,args)=>{
  const {data,error}=await client.rpc(name,args);
  if(error||!data?.result)throw new Error('RPC unavailable');
  return data;
 };
 const rateValid=x=>Number.isSafeInteger(x?.gold)&&x.gold>0&&Number.isSafeInteger(x?.cash)&&x.cash>0;
 const receiptValid=x=>rateValid(x)&&typeof x.id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x.id);
 const read=key=>{try{const x=JSON.parse(storage.getItem(key));return receiptValid(x)?x:null;}catch{return null;}};
 const known=new Set(['already_applied','exchanged','different_request','unavailable','choose_starter','price_changed','insufficient_gold','cash_limit']);
 return {
  async quote(){return rpc('r7vik_bank_exchange_quote');},
  pending(){const account=readAccount();return account?read('r7vik-bank-exchange:' + account):null;},
  async exchange(quote,expectedAccount){
   const account=readAccount();
   if(!account||account!==expectedAccount||!rateValid(quote)||inflight)return {result:'not_ready'};
   inflight=true;
   const key='r7vik-bank-exchange:' + account;
   try{
    const old=read(key);
    // A retry button rendered in another tab must never turn into a fresh conversion.
    if(receiptValid(quote)&&old&&quote.id!==old.id)return {result:'not_ready'};
    const req=receiptValid(quote)?quote:(old??{id:uuid(),gold:quote.gold,cash:quote.cash});
    if(!receiptValid(req))throw new Error('Missing receipt');
    storage.setItem(key,JSON.stringify(req)); // persist before authorizing a debit
    const data=await rpc('r7vik_bank_exchange',{p_request_id:req.id,p_gold:req.gold,p_cash:req.cash});
    if(!known.has(data.result))throw new Error('Unknown outcome');
    if(['exchanged','already_applied'].includes(data.result)){
      if(!['cash','gold','vip'].every(k=>Number.isSafeInteger(data.wallet?.[k])&&data.wallet[k]>=0))throw new Error('Missing wallet');
    }
    if(read(key)?.id===req.id)storage.removeItem(key);
    if(['exchanged','already_applied'].includes(data.result)&&readAccount()===account)onWallet(account,data.wallet);
    return data;
   }finally{inflight=false;}
  }
 };
}
