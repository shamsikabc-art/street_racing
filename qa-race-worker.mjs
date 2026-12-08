// Disposable gameplay simulation. No auth, storage, fetch, server or payouts.
const MODELS=Object.freeze([
 {name:'Granta',power:118,weight:1160,grip:60,gears:5},
 {name:'Civic',power:160,weight:1180,grip:68,gears:5},
 {name:'Supra',power:340,weight:1490,grip:78,gears:6},
 {name:'GT-R',power:550,weight:1740,grip:92,gears:6},
 {name:'Evo',power:360,weight:1410,grip:78,gears:6}
]);
const DT=.05, DISTANCE=402;
function trace(model,boost){
 let gear=1,rpm=1100,speed=0,dist=0,shifts=0,boosts=0,nitroLeft=0;
 const ratios=model.gears===5?[3.05,2.15,1.58,1.20,.94]:[3.20,2.30,1.75,1.38,1.12,.90];
 const ptw=model.power/model.weight*100;
 for(let tick=0;tick<1500;tick++){
  const last=gear===model.gears,ratio=ratios[gear-1];
  const cap=(gear+(last?2.8:0))*(model.gears===5?18.8:15.8)*(1+Math.max(0,(model.power-150)/1400));
  const target=8000*(.60+.30*Math.max(Math.min(1,dist/DISTANCE)*.85,Math.min(1,speed/cap)*.90));
  rpm=last?(rpm<target?Math.min(target,rpm+(1500+ptw*48)*ratio*.22*DT):rpm+(target-rpm)*.15):
    rpm+(1700+ptw*58)*ratio*(1-.28*(rpm/8000)**2)*DT*.44;
  rpm=Math.max(1000,Math.min(last?7280:8000,rpm));
  if(!last&&rpm>=6250&&speed>cap*.55){gear++;shifts++;rpm*=.7;}
  if(boost&&gear>=3&&dist>65&&boosts===0){boosts=1;nitroLeft=40;}
  const slip=gear<=2&&speed<22?Math.max(.65,1-Math.max(0,ptw-15-model.grip*.45)*.007):1;
  const redline=!last&&rpm>7600?.45:1;
  speed=Math.min(cap,speed+ptw*.35*(.76+model.grip/250)*slip*redline*(nitroLeft>0?1.32:1)/(.66+gear*.17)*DT);
  if(nitroLeft>0)nitroLeft--;
  const before=dist;dist+=speed*DT;
  if(dist>=DISTANCE)return {ms:Math.round(tick*50+50*(DISTANCE-before)/(dist-before)),shifts,boosts};
 }
 return null;
}
export function runQaSimulation(count,difficulty){
 if(!Number.isInteger(count)||count<1||count>5||!Number.isInteger(difficulty)||difficulty<60||difficulty>160)
  throw new Error('Invalid simulation selection');
 return Array.from({length:count},(_,i)=>{
  const raw=MODELS[i],first=trace(raw,true),second=trace({...raw,power:Math.max(50,Math.round(raw.power*difficulty/100))},false);
  return {number:i+1,name:raw.name,distance:DISTANCE,first,second,ok:Boolean(first&&second)};
 });
}
if(typeof self!=='undefined'&&typeof self.postMessage==='function')
 self.addEventListener('message',({data})=>{
  try{self.postMessage({synthetic:true,races:runQaSimulation(data?.count,data?.difficulty)});}
  catch{self.postMessage({synthetic:true,error:true});}
 });
