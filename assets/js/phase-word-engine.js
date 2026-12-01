import {palmSize,frameChange} from './geometry.js';
import {WordPracticeEngine} from './word-engine.js';

// Compara gestos sin confundir el movimiento conjunto de dos manos con una seña.
export function phaseChange(a,b){
 let delta=0,common=[];
 for(const [side,p] of Object.entries(a.hands||{})){
  const q=b.hands?.[side];if(!q)continue;common.push(side);
  let shape=0,flex=0;
  for(let i=1;i<21;i++)shape+=Math.hypot((p.points[i][0]-p.points[0][0])/palmSize(p)-(q.points[i][0]-q.points[0][0])/palmSize(q),(p.points[i][1]-p.points[0][1])/palmSize(p)-(q.points[i][1]-q.points[0][1])/palmSize(q));
  for(let i=0;i<10;i++)flex+=Math.abs(p.flex[i]-q.flex[i]);
  delta=Math.max(delta,shape/20,flex/1200);
 }
 if(common.length>=2){
  const [s0,s1]=common,p0=a.hands[s0],p1=a.hands[s1],q0=b.hands[s0],q1=b.hands[s1],ps=(palmSize(p0)+palmSize(p1))/2,qs=(palmSize(q0)+palmSize(q1))/2;
  delta=Math.max(delta,Math.hypot((p1.points[0][0]-p0.points[0][0])/ps-(q1.points[0][0]-q0.points[0][0])/qs,(p1.points[0][1]-p0.points[0][1])/ps-(q1.points[0][1]-q0.points[0][1])/qs));
 }else if(common.length===1){const p=a.hands[common[0]],q=b.hands[common[0]];delta=Math.max(delta,Math.hypot(q.points[0][0]-p.points[0][0],q.points[0][1]-p.points[0][1])/((palmSize(p)+palmSize(q))/2));}
 return delta;
}

// Validación por fases utilizada por el módulo Colores en Android.
export class PhaseWordPracticeEngine extends WordPracticeEngine{
 reset(){super.reset();this.phaseWindow=[];this.phaseLastEvidence=-1;this.phaseMotionMs=0;this.phaseRequiredMovement=this.options.minDisplacement;this.phaseMotionConfirmed=false;this.phaseMoveGoalSeen=false;this.phaseMoveGoalReference=null;this.phasePoseSeen=false;this.phasePoseChecked=-1;this.phasePoseSamples=0;this.phasePoseLastGood=-1;}
 get progress(){return this.stage==='SUCCESS'?100:this.stage==='START'?0:this.stage==='MOVE'?15:this.stage==='POSE'?50:this.plan.length===3?75:80;}
 hold(time,sample,required){if(this.stage==='POSE'){
  if(!this.stable)this.stable=sample;if(this.lastGood>=0)this.held+=Math.min(150,time-this.lastGood);this.lastGood=this.lastMatch=time;return this.held>=required;
 }return super.hold(time,sample,required);}
 missing(time,reason){super.missing(time,reason);if(!this.phaseMotionConfirmed){this.motionSamples=0;this.phaseMotionMs=0;this.excursion=0;this.phaseWindow=[];this.phaseLastEvidence=-1;}}
 phaseRegion(actual,ref){if(!this.hasHands(actual,ref))return false;const sides=Object.keys(ref.hands).sort();if(sides.length<2)return true;
  const r0=ref.hands[sides[0]],r1=ref.hands[sides[1]],a0=this.hand(actual,sides[0]),a1=this.hand(actual,sides[1]),rs=(palmSize(r0)+palmSize(r1))/2,as=(palmSize(a0)+palmSize(a1))/2;
  return Math.hypot((a1.points[0][0]-a0.points[0][0])/as-this.sideDirection*(r1.points[0][0]-r0.points[0][0])/rs,(a1.points[0][1]-a0.points[0][1])/as-(r1.points[0][1]-r0.points[0][1])/rs)<=this.options.phasePositionTolerance;
 }
 observeMotion(time,sample){if(!this.anchor||this.stage!=='MOVE'||this.phaseMotionConfirmed)return;
  const previous=this.phaseWindow.at(-1);if(previous&&time-previous.timeMs<60)return;
  this.phaseWindow.push({timeMs:time,hands:sample.hands});while(this.phaseWindow.length>16||time-this.phaseWindow[0].timeMs>1500)this.phaseWindow.shift();
  if(!previous||this.phaseWindow.length<3||phaseChange(previous,sample)<this.options.motionNoise*.5)return;
  let span=0,evidence=0;
  for(let first=0;first+2<this.phaseWindow.length;first++){
   const net=phaseChange(this.phaseWindow[first],sample);if(net<this.phaseRequiredMovement)continue;
   let path=0,largest=0;for(let i=first+1;i<this.phaseWindow.length;i++){const step=phaseChange(this.phaseWindow[i-1],this.phaseWindow[i]);path+=step;largest=Math.max(largest,step);}
   if(path>0&&net/path>=.5&&largest<=net*.6){span=time-this.phaseWindow[first].timeMs;evidence=net;break;}
  }
  if(span<120)return;
  if(this.phaseLastEvidence<0||time-this.phaseLastEvidence>Math.max(400,this.options.matchGraceMs)){this.motionSamples=0;this.phaseMotionMs=Math.min(150,span);}
  else this.phaseMotionMs+=Math.min(150,time-this.phaseLastEvidence);
  this.phaseLastEvidence=time;this.motionSamples++;this.excursion=Math.max(this.excursion,evidence);
 }
 startRoute(actual,reference){this.routeLastMatch=actual;const origin=reference||this.route[0];for(const [side,hand] of Object.entries(origin.hands)){this.routeReferenceStarts[side]=hand;this.routeActualStarts[side]=this.hand(actual,side);}}
 routeMatches(actual,ref){let matched=false;const origin=this.options.sharedRouteOrigin?Object.keys(this.route[0].hands)[0]:null;
  for(const [side,r] of Object.entries(ref.hands)){
   const a=this.hand(actual,side);if(!a)continue;
   const base=origin||side,r0=this.routeReferenceStarts[base],a0=this.routeActualStarts[base];if(!r0||!a0)continue;
   const rx=this.sideDirection*(r.points[0][0]-r0.points[0][0])/palmSize(r0),ry=(r.points[0][1]-r0.points[0][1])/palmSize(r0),ax=(a.points[0][0]-a0.points[0][0])/palmSize(a0),ay=(a.points[0][1]-a0.points[0][1])/palmSize(a0);
   if(Math.hypot(ax-rx,ay-ry)<=this.options.pathTolerance)matched=true;
  }return matched;
 }
 observeRoute(actual){if(this.options.pathTolerance<=0||!this.routeLastMatch)return;
  while(this.routeTarget<this.route.length){const ref=this.route[this.routeTarget];if(!Object.keys(ref.hands).some(side=>this.hand(actual,side)))return;
   for(const [side,hand] of Object.entries(ref.hands)){if(!(side in this.routeReferenceStarts)){this.routeReferenceStarts[side]=hand;this.routeActualStarts[side]=this.hand(actual,side);}if(!this.routeActualStarts[side]&&this.hand(actual,side))this.routeActualStarts[side]=this.hand(actual,side);}
   if(!this.routeMatches(actual,ref))return;
   if(frameChange(this.route[this.routeTarget-1],ref)>=this.options.minDisplacement&&frameChange(this.routeLastMatch,actual)<Math.max(this.options.motionNoise,this.tolerance.minMotion))return;
   this.routeLastMatch=actual;this.routeTarget++;
  }
 }
 routeComplete(){return this.options.pathTolerance<=0||this.routeTarget>=this.route.length;}
 commonHands(actual,ref){const a={},r={};for(const [side,hand] of Object.entries(ref.hands)){const got=this.hand(actual,side);if(got){a[side]=got;r[side]=hand;}}return Object.keys(a).length?[{timeMs:actual.timeMs,hands:a},{timeMs:ref.timeMs,hands:r}]:null;}
 observePhasePose(){if(this.plan.length!==4||this.stage!=='MOVE'||(this.motionSamples===0&&!(this.options.pathTolerance>0&&this.routeTarget>1))||this.phasePoseSeen)return;
  const goal=this.plan[2];for(const actual of this.phaseWindow){if(actual.timeMs<=this.phasePoseChecked)continue;this.phasePoseChecked=actual.timeMs;
   let matches=false;for(const ref of goal.alternatives){const common=this.commonHands(actual,ref);if(!common)continue;
    const min=Math.max(.06,Math.min(.15,phaseChange(this.referenceAnchor,common[1])*.3));
    if(phaseChange(this.anchor,common[0])>=min&&this.posture(common[0],common[1])<=1&&this.phaseRegion(common[0],common[1])&&this.movement(common[0],common[1],false)){matches=true;break;}
   }
   if(!matches)continue;if(this.phasePoseLastGood<0||actual.timeMs-this.phasePoseLastGood>this.options.matchGraceMs)this.phasePoseSamples=0;
   this.phasePoseLastGood=actual.timeMs;this.phasePoseSamples++;if(this.phasePoseSamples>=2){this.phasePoseSeen=true;return;}
  }
 }
 advance(time,actual,reference){if(!this.anchor){this.anchor=actual;this.referenceAnchor=reference;let expected=0;for(const key of this.route)expected=Math.max(expected,phaseChange(reference,key));this.phaseRequiredMovement=Math.max(this.options.minDisplacement,Math.min(.45,expected*this.tolerance.minMotionRatio));}
  this.motionPrevious=actual;this.lastMotionTime=time;this.motionSamples=0;this.phaseMotionMs=0;this.excursion=0;this.clearHold();this.phaseWindow=[{timeMs:time,hands:actual.hands}];this.phaseLastEvidence=-1;
  this.target++;this.lost=-1;if(this.target===this.plan.length){this.stage='SUCCESS';this.message='¡Palabra completada!';return;}
  const kind=this.plan[this.target].kind;this.stage=kind==='END'?'END':kind==='POSE'?'POSE':'MOVE';this.message=this.label+(this.stage==='END'?'Llega a la posición final':this.stage==='POSE'?'Cambia la posición de dedos y manos':'Continúa el desplazamiento del video');
 }
 update(time,sample){if(this.stage==='SUCCESS'||(this.last>=0&&time<=this.last))return;if(!sample||!Object.keys(sample.hands||{}).length){this.missing(time,'Coloca las manos en la cámara');return;}
  if(this.last>=0&&time-this.last>this.tolerance.lostGraceMs){this.reset();this.last=time;this.message='Se perdió la continuidad. Repite desde el inicio';return;}
  if(this.lost>=0&&time-this.lost>this.tolerance.lostGraceMs){this.reset();this.last=time;this.message='Se perdió la mano. Repite desde el inicio';return;}
  const goal=this.plan[this.target];
  if(this.stage==='START'){
   const priorSwap=this.swap;let chosen=false,best=Infinity,reference=goal.center;
   for(const assignment of [false,true]){this.swap=assignment;for(const ref of goal.alternatives){const score=this.posture(sample,ref);if(score<best&&this.phaseRegion(sample,ref)){best=score;reference=ref;chosen=assignment;}}}
   this.swap=chosen;this.last=time;if(best>1){this.mismatch(time);this.message=this.label+'Ajusta la posición inicial de dedos y manos';return;}
   this.lost=-1;if(priorSwap!==this.swap)this.clearHold();this.message=this.label+'Bien, mantén un instante el inicio';
   if(this.hold(time,sample,this.tolerance.startHoldMs)){if(this.options.pathTolerance>0)this.startRoute(sample,reference);this.began=time;this.advance(time,sample,reference);}return;
  }
  if(time-this.began>this.tolerance.maxAttemptMs){this.reset();this.last=time;this.message='Vamos otra vez desde el inicio';return;}
  if(this.options.pathTolerance>0)this.observeRoute(sample);
  if(this.stage==='POSE'&&this.phasePoseSeen){if(!this.routeComplete()){this.last=time;this.lost=-1;this.message=this.label+'Continúa el recorrido antes de la posición final';return;}this.last=time;this.lost=-1;this.advance(time,sample,goal.center);return;}
  if(!this.hasHands(sample,goal.center)){
   let missingEstablished=false;for(const side of Object.keys(goal.center.hands))if(!this.hand(sample,side)&&this.referenceAnchor.hands[side]&&this.hand(this.anchor,side))missingEstablished=true;
   if(missingEstablished){this.last=time;if(this.lost<0)this.lost=time;this.clearHold();this.observeMotion(time,sample);this.observePhasePose();this.message=this.label+'Recupera la mano que estaba participando; conserva la fase';}
   else{this.last=time;this.clearHold();this.message=this.label+'Introduce la otra mano cuando lo indique el video';this.observeMotion(time,sample);this.observePhasePose();}return;
  }
  this.last=time;this.lost=-1;this.observeMotion(time,sample);this.observePhasePose();
  if(this.stage==='MOVE'){
   const routeMilestone=this.options.pathTolerance>0&&(this.plan.length===3?this.routeComplete():this.routeReached(goal.center));
   const measured=this.motionSamples>=this.options.motionSamples&&this.phaseMotionMs>=this.options.minMotionMs&&this.excursion>=this.phaseRequiredMovement;
   if(!measured&&!routeMilestone){this.message=this.label+'Inicio reconocido. Realiza el movimiento de la seña';return;}
   for(const ref of goal.alternatives)if(this.movement(sample,ref,false)&&this.phaseRegion(sample,ref)&&this.posture(sample,ref)<=1){this.phaseMoveGoalSeen=true;this.phaseMoveGoalReference=ref;break;}
   if(this.phaseMoveGoalSeen||routeMilestone){const routeReady=this.options.pathTolerance<=0||(this.plan.length===3?this.routeComplete():routeMilestone);
    if(!routeReady){this.message=this.label+'Completa el recorrido de la seña';return;}
    this.phaseMotionConfirmed=true;this.advance(time,sample,this.phaseMoveGoalReference||goal.center);return;
   }
   this.message=this.label+'Continúa el movimiento hacia la siguiente posición';return;
  }
  let best=null,score=Infinity;for(const ref of goal.alternatives){const current=this.posture(sample,ref);if(current<score&&this.movement(sample,ref,false)&&this.phaseRegion(sample,ref)){score=current;best=ref;}}
  if(!best||score>(this.stage==='END'?this.options.finalPoseScale:1)){this.mismatch(time);this.message=this.label+(!best?'Acerca las manos a la siguiente posición':'Ajusta la posición de dedos y manos');return;}
  if(this.stage==='END'&&!this.routeComplete()){this.clearHold();this.message=this.label+'Completa el recorrido antes de validar la posición final';return;}
  const required=this.stage==='END'?this.tolerance.endHoldMs:this.options.poseHoldMs;this.message=this.label+(this.stage==='END'?'Bien, mantén un instante el final':'Bien, cambio de posición reconocido');
  if(this.hold(time,sample,required)&&(this.stage!=='END'||time-this.began>=this.tolerance.minAttemptMs)){
   if(this.stage==='POSE'&&!this.routeComplete()){this.phasePoseSeen=true;this.message=this.label+'Continúa el recorrido antes de la posición final';return;}
   this.advance(time,sample,best);
  }
 }
}
