export function createArenaPerf({now,requestFrame,cancelFrame,isHidden}){
 let run=null,id=null,last=null;
 const add=(dest,value)=>{if(Number.isFinite(value)&&value>=0&&dest.length<8000)dest.push(value)};
 function raf(t){
  id=null;
  if(!run)return;
  if(!isHidden()){if(run.lastFrame!==null)add(run.raf,t-run.lastFrame);run.lastFrame=t;}
  else run.lastFrame=null;
  id=requestFrame(raf);
 }
 return {
  begin(){
   if(run)return;
   run={start:now(),lastFrame:null,lastDraw:null,lastReply:null,raf:[],paint:[],paintGap:[],commands:[],reply:[],replyGap:[],errors:0,pushCount:0,preemptions:0};
   last=null;id=requestFrame(raf);
  },
  active:()=>!!run,
  draw(t,ms){
   if(!run||isHidden())return;
   add(run.paint,ms);
   if(run.lastDraw!==null)add(run.paintGap,t-run.lastDraw);
   run.lastDraw=t;
  },
  rpc(ms,ok,t=now()){
   if(!run||isHidden())return;
   if(!ok){run.errors++;return;}
   add(run.reply,ms);
   if(run.lastReply!==null)add(run.replyGap,t-run.lastReply);
   run.lastReply=t;
  },
  input(ms){if(run&&!isHidden())add(run.commands,ms);},
  preempt(){if(run&&!isHidden())run.preemptions++;},
  push(){if(run&&!isHidden())run.pushCount++;},
  visibility(){if(run){run.lastFrame=null;run.lastReply=null;run.lastDraw=null;}},
  end(){
   if(!run)return last;
   if(id!==null)cancelFrame(id);
   const p=(a,q)=>a.length?Math.round(a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*q)-1]):null;
   const val=x=>x===null?'—':String(x)+' мс';
   const lines=[
    'Диагностика онлайн-Арены · '+Math.round((now()-run.start)/1000)+' с',
    'Кадры браузера (обычно / редкие): '+val(p(run.raf,.5))+' / '+val(p(run.raf,.95)),
    'Паузы между отрисовками: '+val(p(run.paintGap,.5))+' / '+val(p(run.paintGap,.95))+' · макс. '+val(p(run.paintGap,1)),
    'Рисование кадра: '+val(p(run.paint,.5))+' / '+val(p(run.paint,.95)),
    'Ответ сервера: '+val(p(run.reply,.5))+' / '+val(p(run.reply,.95))+' · сбоев '+run.errors,
    'Кадры по постоянному каналу: '+run.pushCount,
    'Опросы уступили управлению: '+run.preemptions,
    'Паузы между ответами: '+val(p(run.replyGap,.5))+' / '+val(p(run.replyGap,.95)),
    'Газ после зелёного, до отправки: '+val(p(run.commands,.5))+' / '+val(p(run.commands,.95))+' · замеров '+run.commands.length
   ];
   run=null;id=null;last=lines.join('\n');return last;
  },
  latest:()=>last
 };
}
