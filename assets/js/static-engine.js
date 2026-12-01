import {compareStatic} from './geometry.js';

export const STATIC_SETTINGS=Object.freeze({holdMs:650,graceMs:220,meanMax:.23,worstMax:.50});
const SIMILAR_LETTERS=new Set(['letra_m','letra_n','letra_r','letra_s','letra_t','letra_u','letra_v']);

// Acumula solo tiempo con coincidencias reales y conserva el avance ante cortes breves.
export class StaticPracticeEngine {
 constructor(letterId,settings={}){
  const careful=SIMILAR_LETTERS.has(letterId);
  this.settings={...STATIC_SETTINGS,...(careful?{meanMax:.20,worstMax:.44,allowOutlier:false}:{}),...settings};
  this.reset();
 }
 reset(){this.heldMs=0;this.lastGood=-1;this.lastTime=-1;this.wrist=null;this.completed=false;}
 update(time,hands,reference,actualAspect=1,referenceAspect=1){
  if(this.completed)return {status:'success',progress:100,complete:true};
  if(!Number.isFinite(time)||(this.lastTime>=0&&time<=this.lastTime)){this.reset();return {status:'missing',progress:0,complete:false};}
  this.lastTime=time;
  const settings={...this.settings,actualAspect,referenceAspect};
  const choices=(hands||[]).filter(hand=>Array.isArray(hand)&&hand.length===21)
   .map(hand=>({hand,match:compareStatic(hand,reference,settings)}));
  const locked=this.wrist&&this.lastGood>=0&&time-this.lastGood<=this.settings.graceMs;
  // No se traslada una racha de aciertos a otra mano detectada.
  const filtered=locked?choices.filter(({hand})=>Math.hypot(hand[0].x-this.wrist.x,hand[0].y-this.wrist.y)<.22):choices;
  filtered.sort((a,b)=>Number(b.match.correct)-Number(a.match.correct)||b.match.progress-a.match.progress);
  const selected=filtered[0];
  if(selected?.match.correct){
   if(this.lastGood<0||time-this.lastGood>this.settings.graceMs){this.heldMs=0;}
   else this.heldMs+=Math.min(time-this.lastGood,100);
   this.lastGood=time;this.wrist={x:selected.hand[0].x,y:selected.hand[0].y};
   if(this.heldMs>=this.settings.holdMs)this.completed=true;
   return {status:this.completed?'success':'holding',complete:this.completed,
    progress:this.completed?100:Math.min(99,Math.floor(60+40*this.heldMs/this.settings.holdMs)),match:selected.match};
  }
  if(locked)return {status:'recovering',complete:false,progress:Math.min(99,Math.floor(60+40*this.heldMs/this.settings.holdMs)),match:selected?.match};
  this.heldMs=0;this.lastGood=-1;this.wrist=null;
  return {status:choices.length?'adjust':'missing',complete:false,progress:selected?.match.progress??choices[0]?.match.progress??0,match:selected?.match??choices[0]?.match};
 }
}
