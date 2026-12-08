const signature=[137,80,78,71,13,10,26,10];
const bytesAt=(b,p,v)=>v.every((n,i)=>b[p+i]===n);
const tag=(b,p)=>String.fromCharCode(...b.subarray(p,p+4));
const max=150000;
const dim=180;
function header(b){
 if(b.length<33||!bytesAt(b,0,signature))return false;
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 return dv.getUint32(8)===13&&tag(b,12)==='IHDR'&&dv.getUint32(16)===dim&&dv.getUint32(20)===dim;
}
export function normalizeWheelPng(b,allowAncillary=true){
 if(b.length>max||!header(b)||!bytesAt(b,24,[8,6,0,0,0]))throw Error('Нужен прозрачный PNG 180 × 180.');
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength), parts=[b.subarray(0,33)];
 let pos=33,size=33,count=0,ended=false,ancillaryAfterData=false;
 while(pos+12<=b.length){
  const n=dv.getUint32(pos),t=tag(b,pos+4),end=pos+n+12;
  if(end>b.length)break;
  if(t==='IEND'&&end===b.length&&n===0&&count>0&&bytesAt(b,pos+8,[174,66,96,130])){
   parts.push(b.subarray(pos,end));size+=12;ended=true;break;
  }
  if(t==='IDAT'&&n>0&&!ancillaryAfterData&&count<48){parts.push(b.subarray(pos,end));size+=n+12;count++;}
  else if(allowAncillary&&(b[pos+4]&32)&&!['acTL','fdAT','fcTL'].includes(t)){
   if(count)ancillaryAfterData=true;
  }else break;
  pos=end;
 }
 if(!ended)throw Error('Повреждённый или анимированный PNG.');
 const out=new Uint8Array(size);
 let at=0;for(const p of parts){out.set(p,at);at+=p.length;}
 return out;
}
function encode(b){let out='';for(let i=0;i<b.length;i+=8192)out+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(out);}
export async function decodeWheelPng(png,w){
 if(typeof png!=='string'||png.length<80||png.length>200000||png.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(png))
  throw Error('Колесо недоступно.');
 const b=Uint8Array.from(atob(png),c=>c.charCodeAt(0));
 normalizeWheelPng(b,false);
 const src='data:image/png;base64,'+png;
 const img=await openImage(src,w);
 return {src,img,loaded:true};
}
function openImage(src,w){
 return new Promise((ok,no)=>{
  const img=new w.Image();
  const t=w.setTimeout(()=>no(Error('Не удалось открыть колесо.')),5000);
  img.onerror=()=>{w.clearTimeout(t);no(Error('Не удалось открыть колесо.'));};
  img.onload=()=>{w.clearTimeout(t);if(img.naturalWidth===dim&&img.naturalHeight===dim)ok(img);else no(Error('Нужен PNG 180 × 180.'));};
  img.src=src;
 });
}
export async function encodeWheelPng(file,w,d){
 if(!file||file.type!=='image/png'||file.size<58||file.size>2_000_000)throw Error('Нужен PNG 180 × 180 до 2 МБ.');
 const b=new Uint8Array(await file.arrayBuffer());
 if(!header(b))throw Error('Нужен PNG 180 × 180.');
 // Do not decode animated PNG. Checking chunk boundaries also rejects truncated uploads.
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let p=33,endSeen=false;
 while(p+12<=b.length){
  const len=view.getUint32(p),name=tag(b,p+4),end=p+len+12;
  if(end>b.length||['acTL','fdAT','fcTL'].includes(name))throw Error('Анимация или повреждённый PNG.');
  if(name==='IEND'){endSeen=len===0&&end===b.length;break;}
  p=end;
 }
 if(!endSeen)throw Error('Повреждённый PNG.');
 const url=w.URL.createObjectURL(new Blob([b],{type:'image/png'}));
 try{
  const img=await openImage(url,w),canvas=d.createElement('canvas');
  canvas.width=canvas.height=dim;
  const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0);
  const rgba=c.getImageData(0,0,dim,dim).data;
  let clear=0,solid=0;
  for(let i=3;i<rgba.length;i+=4){if(rgba[i]===0)clear++;if(rgba[i]>=200)solid++;}
  if(clear<324||solid<324)throw Error('У колеса должен быть прозрачный фон и видимый рисунок.');
  const canonical=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
  if(!canonical)throw Error('Не удалось подготовить колесо.');
  const png=encode(normalizeWheelPng(new Uint8Array(await canonical.arrayBuffer())));
  return {png,image:await decodeWheelPng(png,w)};
 }finally{w.URL.revokeObjectURL(url);}
}
