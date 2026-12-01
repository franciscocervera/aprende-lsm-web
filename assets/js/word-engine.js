import {distance,palmSize,frameChange} from './geometry.js';

const TOLERANCE={shape:.78,meanFlex:50,maxFlex:105,travel:1.25,travelRelative:.25,minMotionRatio:.25,minMotion:.1,directionCosine:-.05,minTravelProgress:.50,stability:.40,startHoldMs:220,endHoldMs:280,lostGraceMs:1100,maxAttemptMs:45000,minAttemptMs:900};
const OPTIONS={stages:3,maxFingerMismatches:1,motionSamples:2,minDisplacement:.25,motionNoise:.07,poseHoldMs:100,matchGraceMs:250,sharedRouteOrigin:false,pathTolerance:0,finalPoseScale:1};
const sameSides=(a,b)=>Object.keys(a.hands).length===Object.keys(b.hands).length&&Object.keys(a.hands).every(s=>s in b.hands);
function poseDifference(a,b){let diff=0;for(const [side,p] of Object.entries(a.hands)){const q=b.hands[side];if(!q){diff=Math.max(diff,.75);continue;}let points=0,flex=0;for(let i=1;i<21;i++)points+=Math.hypot((p.points[i][0]-p.points[0][0])/palmSize(p)-(q.points[i][0]-q.points[0][0])/palmSize(q),(p.points[i][1]-p.points[0][1])/palmSize(p)-(q.points[i][1]-q.points[0][1])/palmSize(q));for(let i=0;i<10;i++)flex+=Math.abs(p.flex[i]-q.flex[i]);diff=Math.max(diff,points/20+flex/900);}return diff;}
function makeGoal(kind,keys,index,lo,hi,broad=false){const center=keys[index];const alternatives=[];for(let i=broad?lo:Math.max(lo,index-1);i<=(broad?hi:Math.min(hi,index+1));i++){if(sameSides(keys[i],center)&&(broad?(kind==='MOTION'||poseDifference(center,keys[i])<=.45):Math.abs(keys[i].timeMs-center.timeMs)<=(kind==='MOTION'?500:300)))alternatives.push(keys[i]);}return {kind,center,alternatives};}
export function createStagePlan(keys,stages,broad=false){if(keys.length<4||stages<3||stages>6)throw Error('Referencia o etapas no válidas');stages=Math.min(stages,keys.length);const last=keys.length-1, cumulative=[0];for(let i=1;i<keys.length;i++)cumulative[i]=cumulative[i-1]+Math.min(3,frameChange(keys[i-1],keys[i]));const middles=stages-2,chosen=[];
 for(let j=0;j<middles;j++){const lo=1+Math.trunc((last-1)*j/middles),hi=Math.trunc((last-1)*(j+1)/middles);let best=lo,score=Infinity;for(let i=lo;i<=hi;i++){let v=Math.abs(cumulative[i]/Math.max(.001,cumulative[last])-(j+1)/(middles+1));if(j===1&&Object.keys(keys[i].hands).length===2)v-=.12;if(v<score){score=v;best=i;}}chosen[j]=best;}
 if(middles>=2){let best=2,bestScore=-Infinity,lastPose=last-(middles-1);for(let i=2;i<=lastPose;i++){let contrast=Math.min(poseDifference(keys[i],keys[0]),poseDifference(keys[i],keys[last]));const score=contrast-.15*Math.abs(i/last-.5);if(score>bestScore){bestScore=score;best=i;}}chosen[1]=best;chosen[0]=Math.max(1,Math.trunc(best/2));for(let j=2;j<middles;j++)chosen[j]=best+Math.trunc((last-best)*(j-1)/(middles-1));}
 let covered=Object.keys(keys[0].hands).length===2||Object.keys(keys[last].hands).length===2||chosen.some(i=>Object.keys(keys[i].hands).length===2);
 if(!covered){for(let i=1;i<last;i++)if(Object.keys(keys[i].hands).length===2){let slot=-1,distance=Infinity;for(let j=0;j<middles;j++){const lo=j===0?0:chosen[j-1],hi=j===middles-1?last:chosen[j+1];if(i>lo&&i<hi&&Math.abs(chosen[j]-i)<distance){slot=j;distance=Math.abs(chosen[j]-i);}}if(slot>=0)chosen[slot]=i;break;}}
 const goals=[makeGoal('START',keys,0,0,Math.min(1,chosen[0]-1),broad)];for(let j=0;j<middles;j++){const lo=j===0?1:chosen[j-1]+1,hi=j===middles-1?last-1:chosen[j+1]-1;goals.push(makeGoal(j%2===1?'POSE':'MOTION',keys,chosen[j],lo,hi,broad));}goals.push(makeGoal('END',keys,last,Math.max(last-1,chosen[middles-1]+1),last,broad));return goals;}

// Reproduce el motor de validación por etapas de WordPracticeEngine.java.
export class WordPracticeEngine {
 constructor(keys,tolerance={},mirror=true,options={}){
  if(!Array.isArray(keys)||keys.length<4||keys.some(f=>!f.hands||!Object.keys(f.hands).length))throw Error('Referencia de palabra incompleta');
  this.tolerance={...TOLERANCE,...tolerance};this.options={...OPTIONS,...options};this.mirror=mirror;this.route=keys;this.plan=createStagePlan(keys,this.options.stages,!!this.options.phaseValidation);this.reset();
 }
 get progress(){return this.stage==='SUCCESS'?100:Math.round(this.target*100/this.plan.length);}
 get label(){return `${this.target+1}/${this.plan.length} · `;}
 get sideDirection(){return this.mirror?-1:1;}
 side(side){return this.swap?(side==='Left'?'Right':'Left'):side;}
 hand(actual,side){return actual?.hands[this.side(side)]||null;}
 hasHands(actual,reference){return Object.keys(reference.hands).every(side=>this.hand(actual,side));}
 reset(){this.stage='START';this.target=0;this.swap=false;this.routeLastMatch=null;this.routeTarget=1;this.routeReferenceStarts={};this.routeActualStarts={};this.last=this.began=this.lost=this.lastMotionTime=this.lastGood=this.lastMatch=-1;this.held=0;this.motionSamples=0;this.excursion=0;this.anchor=this.referenceAnchor=this.motionPrevious=this.stable=null;this.message=this.label+'Imita la posición inicial';}
 clearHold(){this.held=0;this.lastGood=this.lastMatch=-1;this.stable=null;}
 mismatch(time){this.lastGood=-1;if(this.lastMatch<0||time-this.lastMatch>this.options.matchGraceMs)this.clearHold();}
 hold(time,sample,required){if(this.stable&&frameChange(this.stable,sample)>this.tolerance.stability)this.clearHold();if(!this.stable)this.stable=sample;if(this.lastGood>=0)this.held+=Math.min(150,time-this.lastGood);this.lastGood=this.lastMatch=time;return this.held>=required;}
 missing(time,reason){if(this.stage==='SUCCESS')return;if(this.last>=0&&time<=this.last)return;this.last=time;if(this.lost<0)this.lost=time;this.clearHold();this.motionPrevious=null;this.lastMotionTime=-1;if(time-this.lost>this.tolerance.lostGraceMs){this.reset();this.last=time;this.message='Se perdió la mano. Repite desde el inicio';}else this.message=this.label+reason+'; conserva la etapa y recupera la mano';}
 posture(actual,reference){if(!this.hasHands(actual,reference))return Infinity;let score=0;
  for(const [side,r] of Object.entries(reference.hands)){const a=this.hand(actual,side);let shape=0,flex=0,worst=0,mismatches=0;
   for(let finger=1;finger<5;finger++){const rf=(r.flex[finger*2]+r.flex[finger*2+1])/2,af=(a.flex[finger*2]+a.flex[finger*2+1])/2;if((rf<25&&af>60)||(rf>50&&af<20))mismatches++;}
   if(mismatches>this.options.maxFingerMismatches)return Infinity;
   for(let i=1;i<21;i++)shape+=Math.hypot((a.points[i][0]-a.points[0][0])/palmSize(a)-this.sideDirection*(r.points[i][0]-r.points[0][0])/palmSize(r),(a.points[i][1]-a.points[0][1])/palmSize(a)-(r.points[i][1]-r.points[0][1])/palmSize(r));
   for(let i=0;i<10;i++){let diff=Math.abs(a.flex[i]-r.flex[i]);flex+=diff;worst=Math.max(worst,diff);}score=Math.max(score,shape/20/this.tolerance.shape,flex/10/this.tolerance.meanFlex,worst/this.tolerance.maxFlex);
  }
  if(Object.keys(reference.hands).length===2){const first=Object.keys(reference.hands)[0],a0=this.hand(actual,first),r0=reference.hands[first];for(const [side,r] of Object.entries(reference.hands)){const a=this.hand(actual,side);const dx=(a.points[0][0]-a0.points[0][0])/palmSize(a0)-this.sideDirection*(r.points[0][0]-r0.points[0][0])/palmSize(r0),dy=(a.points[0][1]-a0.points[0][1])/palmSize(a0)-(r.points[0][1]-r0.points[0][1])/palmSize(r0);score=Math.max(score,Math.hypot(dx,dy)/(this.tolerance.travel+1));}}
  return score;
 }
 observeMotion(time,sample){if(!this.anchor)return;this.excursion=Math.max(this.excursion,frameChange(this.anchor,sample));if(!this.motionPrevious){this.motionPrevious=sample;this.lastMotionTime=time;return;}if(time-this.lastMotionTime<60)return;if(frameChange(this.motionPrevious,sample)>=Math.max(this.options.motionNoise,this.tolerance.minMotion)){this.motionSamples++;this.motionPrevious=sample;this.lastMotionTime=time;}}
 movement(actual,reference,requireSamples){if(!this.hasHands(actual,reference))return false;const expected=frameChange(this.referenceAnchor,reference),required=Math.max(this.options.minDisplacement,Math.min(1.2,expected*this.tolerance.minMotionRatio));if(requireSamples&&(this.motionSamples<this.options.motionSamples||this.excursion<required))return false;
  for(const [side,r] of Object.entries(reference.hands)){const r0=this.referenceAnchor.hands[side],a0=this.hand(this.anchor,side),a=this.hand(actual,side);if(!r0||!a0)continue;const rx=this.sideDirection*(r.points[0][0]-r0.points[0][0])/palmSize(r0),ry=(r.points[0][1]-r0.points[0][1])/palmSize(r0),ax=(a.points[0][0]-a0.points[0][0])/palmSize(a0),ay=(a.points[0][1]-a0.points[0][1])/palmSize(a0),rn=Math.hypot(rx,ry),an=Math.hypot(ax,ay);
   if(rn>.6){if(an<.08||(rx*ax+ry*ay)/(rn*an)<this.tolerance.directionCosine)return false;if((rx*ax+ry*ay)/(rn*rn)<this.tolerance.minTravelProgress)return false;}
   if(Math.hypot(ax-rx,ay-ry)>this.tolerance.travel+rn*this.tolerance.travelRelative)return false;
  }return true;
 }
 startRoute(actual){this.routeLastMatch=actual;for(const side of Object.keys(this.route[0].hands)){this.routeReferenceStarts[side]=this.route[0].hands[side];this.routeActualStarts[side]=this.hand(actual,side);}}
 routeReached(goal){return this.routeTarget>=this.route.length||this.route[this.routeTarget].timeMs>goal.timeMs;}
 routeMatches(actual,ref){if(!this.hasHands(actual,ref))return false;for(const [side,r] of Object.entries(ref.hands)){const origin=this.options.sharedRouteOrigin?Object.keys(this.route[0].hands)[0]:side,r0=this.routeReferenceStarts[origin],a0=this.routeActualStarts[origin],a=this.hand(actual,side);if(!r0||!a0)return false;const rx=this.sideDirection*(r.points[0][0]-r0.points[0][0])/palmSize(r0),ry=(r.points[0][1]-r0.points[0][1])/palmSize(r0),ax=(a.points[0][0]-a0.points[0][0])/palmSize(a0),ay=(a.points[0][1]-a0.points[0][1])/palmSize(a0);if(Math.hypot(ax-rx,ay-ry)>this.options.pathTolerance)return false;}return true;}
 observeRoute(actual){if(this.options.pathTolerance<=0||!this.routeLastMatch)return;while(this.routeTarget<this.route.length){const ref=this.route[this.routeTarget];if(!this.hasHands(actual,ref))return;for(const side of Object.keys(ref.hands))if(!this.routeReferenceStarts[side]){this.routeReferenceStarts[side]=ref.hands[side];this.routeActualStarts[side]=this.hand(actual,side);}if(!this.routeMatches(actual,ref))return;if(frameChange(this.route[this.routeTarget-1],ref)>=this.options.minDisplacement&&frameChange(this.routeLastMatch,actual)<Math.max(this.options.motionNoise,this.tolerance.minMotion))return;this.routeLastMatch=actual;this.routeTarget++;}}
 advance(time,actual,reference){this.anchor=actual;this.referenceAnchor=reference;this.motionPrevious=actual;this.lastMotionTime=time;this.motionSamples=0;this.excursion=0;this.clearHold();this.target++;this.lost=-1;if(this.target===this.plan.length){this.stage='SUCCESS';this.message='¡Palabra completada!';return;}const kind=this.plan[this.target].kind;this.stage=kind==='END'?'END':kind==='POSE'?'POSE':'MOVE';this.message=this.label+(this.stage==='END'?'Llega a la posición final':this.stage==='POSE'?'Cambia la posición de dedos y manos':'Continúa el desplazamiento del video');}
 update(time,sample){if(this.stage==='SUCCESS'||(this.last>=0&&time<=this.last))return;if(!sample||!Object.keys(sample.hands||{}).length){this.missing(time,'Coloca las manos en la cámara');return;}
  if(this.last>=0&&time-this.last>this.tolerance.lostGraceMs){this.reset();this.last=time;this.message='Se perdió la continuidad. Repite desde el inicio';return;}
  if(this.lost>=0&&time-this.lost>this.tolerance.lostGraceMs){this.reset();this.last=time;this.message='Se perdió la mano. Repite desde el inicio';return;}
  const goal=this.plan[this.target];
  if(this.stage==='START'){
   let priorSwap=this.swap,chosen=false,best=Infinity,reference=goal.center;
   for(const assignment of [false,true]){this.swap=assignment;for(const ref of goal.alternatives){const score=this.posture(sample,ref);if(score<best){best=score;reference=ref;chosen=assignment;}}}
   this.swap=chosen;this.last=time;if(best>1){this.mismatch(time);this.message=this.label+'Ajusta la posición inicial de dedos y manos';return;}this.lost=-1;if(priorSwap!==this.swap)this.clearHold();this.message=this.label+'Bien, mantén un instante el inicio';if(this.hold(time,sample,this.tolerance.startHoldMs)){this.startRoute(sample);this.began=time;this.advance(time,sample,reference);}return;
  }
  if(time-this.began>this.tolerance.maxAttemptMs){this.reset();this.last=time;this.message='Vamos otra vez desde el inicio';return;}
  if(!this.hasHands(sample,goal.center)){let missingEstablished=false;for(const side of Object.keys(goal.center.hands))if(!this.hand(sample,side)&&this.referenceAnchor.hands[side]&&this.hand(this.anchor,side))missingEstablished=true;
   if(missingEstablished)this.missing(time,'Recupera la mano que estaba participando');else{this.last=time;this.clearHold();this.message=this.label+'Introduce la otra mano cuando lo indique el video';this.observeMotion(time,sample);}return;
  }
  this.last=time;this.lost=-1;this.observeMotion(time,sample);this.observeRoute(sample);
  if(this.stage==='END'&&this.options.pathTolerance>0&&(!this.routeReached(goal.center)||!this.routeMatches(sample,goal.center))){this.clearHold();this.message=this.label+'Completa el último recorrido y llega a la posición final';return;}
  if(this.stage==='MOVE'){for(const ref of goal.alternatives)if(this.movement(sample,ref,true)){this.advance(time,sample,ref);return;}this.message=this.label+(this.motionSamples<this.options.motionSamples?'Haz un desplazamiento continuo; puedes cambiar los dedos':this.excursion<this.options.minDisplacement?'Desplaza un poco más la mano':'Lleva la mano hacia la siguiente posición del video');return;}
  let best=null,score=Infinity;for(const ref of this.stage==='END'&&this.options.pathTolerance>0?[goal.center]:goal.alternatives){const s=this.posture(sample,ref);if(s<score&&this.movement(sample,ref,false)){score=s;best=ref;}}
  if(!best||score>(this.stage==='END'?this.options.finalPoseScale:1)){this.mismatch(time);this.message=this.label+(!best?(this.stage==='END'?'Lleva la mano a la zona final del video':'Acerca la mano a la siguiente posición'):(this.stage==='END'?'Ajusta la posición final de dedos y manos':'Haz el cambio de dedos y orientación del video'));return;}
  const required=this.stage==='END'?this.tolerance.endHoldMs:this.options.poseHoldMs;this.message=this.label+(this.stage==='END'?'Bien, mantén un instante el final':'Bien, cambio de posición reconocido');if(this.hold(time,sample,required)&&(this.stage!=='END'||time-this.began>=this.tolerance.minAttemptMs))this.advance(time,sample,best);
 }
}
