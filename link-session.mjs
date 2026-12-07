const MAX_AGE=15*60*1000;
const authParams=['code','error','error_code','error_description','access_token','refresh_token','token_hash','type'];
export function storageForLink(local, authKey, now=Date.now) {
  const verifierKey=authKey+'-code-verifier', volatile=new Map();
  return {
    getItem(key){
      if(key!==verifierKey)return volatile.get(key)??null;
      try{
        const entry=JSON.parse(local.getItem(verifierKey)||'null');
        if(entry && typeof entry.value==='string' && entry.until>now())return entry.value;
        local.removeItem(verifierKey);
      }catch{}
      return null;
    },
    setItem(key,value){
      if(key!==verifierKey){volatile.set(key,value);return;}
      local.setItem(verifierKey,JSON.stringify({value,until:now()+MAX_AGE}));
    },
    snapshot(key){
      if(key!==verifierKey)return null;
      try{const item=local.getItem(verifierKey);return this.getItem(verifierKey)?item:null;}catch{return null;}
    },
    restore(key,previous){
      if(key!==verifierKey)return;
      try {
        if(typeof previous==='string')local.setItem(verifierKey,previous);
        else local.removeItem(verifierKey);
      }catch{}
    },
    removeItem(key){
      if(key!==verifierKey)volatile.delete(key);
      else local.removeItem(verifierKey);
    }
  };
}
export function collectAuthReturn(location, history) {
  const url = new URL(location.href);
  const code = url.searchParams.get('code');
  const fragment = new URLSearchParams(url.hash.slice(1));
  const hasAuthFragment = authParams.some(key=>fragment.has(key));
  const malformed = url.searchParams.has('error') || url.searchParams.has('error_code') ||
    url.searchParams.has('access_token') || url.searchParams.has('token_hash') || hasAuthFragment ||
    (code!==null && (url.searchParams.getAll('code').length!==1 || !/^[A-Za-z0-9._~-]{8,512}$/.test(code)));
  if(authParams.some(key=>url.searchParams.has(key))||hasAuthFragment) {
    for(const key of authParams)url.searchParams.delete(key);
    if(hasAuthFragment)url.hash='';
    history.replaceState(null,'',url.pathname+url.search+url.hash);
  }
  return {code:malformed?null:code,malformed};
}
