// Drives the authored v62 raceLoop without waiting for network responses.
// Only admission and settlement are asynchronous and can touch the server.
import {STEP_MS} from './original-race-kernel.mjs';
const MAX_STEPS=9000,MAX_ACTIONS=480,CATCHUP_STEPS=5;
const VALID_INPUT=new Set(['gas','release','shift','nitro']);

export function makeBrowserSoloClock({now,requestFrame,cancelFrame,applyInput,update,onStop}){
 let alive=false,frame=null,start=0,tick=0,busy=false,queue=[],events=[],held=false,nitro=false;
 function stop(reason){
  if(!alive)return;
  alive=false;
  if(frame!==null)cancelFrame(frame);
  frame=null;
  queue.length=0;
  onStop?.(reason,tick);
 }
 function turn(time){
  frame=null;
  if(!alive||busy)return;
  if(!Number.isFinite(time)){stop('clock');return;}
  busy=true;
  try {
   // Bounded work per paint keeps slower devices responsive after a hiccup.
   // We never advance simulated time farther than monotonic real time.
   const due=Math.floor((Math.max(0,time-start)+.00001)/STEP_MS);
   const n=Math.min(CATCHUP_STEPS,due-tick);
   for(let offset=0;offset<n&&alive;offset++){
    if(tick>=MAX_STEPS){stop('timeout');break;}
    const pending=queue.splice(0,4);
    for(const action of pending){
     if(action==='gas'||action==='release')held=action==='gas';
     events.push([tick,action]);applyInput(action);
    }
    ++tick;update(tick*STEP_MS);
   }
  } finally {
   busy=false;
   if(alive)frame=requestFrame(turn);
  }
 }
 function startRace(){
  if(alive)throw Error('Solo clock already started');
  start=now();tick=0;held=nitro=false;events=[];queue=[];
  alive=true;frame=requestFrame(turn);
 }
 function input(action,{racing=true}={}){
  if(!alive||!VALID_INPUT.has(action))return false;
  const throttle=action==='gas'||action==='release';
  if((!throttle&&!racing)||(action==='nitro'&&nitro))return false;
  if(throttle){
   const prior=queue.findIndex(x=>x==='gas'||x==='release');
   const before=prior<0?held:queue[prior]==='gas',next=action==='gas';
   if(next===before)return false;
   if(prior>=0)queue.splice(prior,1);
   if(next===held)return true; // Both edges took place before physics advanced.
  }else if(queue.filter(x=>x!=='gas'&&x!=='release').length>=3)return false;
  if(events.length+queue.length>=MAX_ACTIONS){stop('controls');return false;}
  if(action==='nitro')nitro=true;
  queue.push(action);
  return true;
 }
 function result(){
  if(!alive)throw Error('Solo attempt already closed');
  const trace={v:1,ticks:tick,events:events.map(x=>x.slice())};
  stop('finished');
  return trace;
 }
 return Object.freeze({start:startRace,input,result,stop});
}
