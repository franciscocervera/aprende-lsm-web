import {distance,palmSize,sampleChange} from './geometry.js';
const LEVEL={gap:[350,500,1050],hold:[550,450,300],stable:[.15,.20,.28],flexMax:[50,65,90],shape:[.36,.48,.70],meanFlex:[24,34,48],travel:[.50,.80,1.12],duration:[15000,20000,28000],checkpoint:[80,60,40]};
function valid(s){return s&&s.points?.length===21&&s.flex?.length===10&&s.points.every(p=>p.length===2&&p.every(Number.isFinite))&&s.flex.every(Number.isFinite)&&palmSize(s)>=2;}
// Adaptación del motor secuencial para K, Ñ, Q, X y Z.
export class SequenceMotionEngine {
 constructor(samples,mirrored=true,level=2){if(samples.length<12||!samples.every(valid))throw Error('Referencia dinámica incompleta.');this.level=level;this.mirrored=mirrored;
  const lengths=[0];let excursion=0;for(let i=1;i<samples.length;i++)lengths[i]=lengths[i-1]+sampleChange(samples[i-1],samples[i]);for(const s of samples)excursion=Math.max(excursion,sampleChange(samples[0],s));if(excursion<.16||lengths.at(-1)<.4)throw Error('El video no muestra movimiento suficiente.');
  this.keys=[samples[0]];let previous=0;for(let k=1;k<7;k++){let j=previous+1;while(j<samples.length-1&&lengths[j]<lengths.at(-1)*k/7)j++;if(j<samples.length-1){this.keys.push(samples[j]);previous=j;}}this.keys.push(samples.at(-1));if(this.keys.length<4)throw Error('Referencia de movimiento insuficiente.');this.reset();
 }
 get progress(){return this.stage==='SUCCESS'?100:this.stage==='END'?90:Math.floor(this.target*85/this.keys.length);}
 reset(){this.stage='START';this.anchor=this.stable=this.checkpoint=null;this.last=this.holdTime=this.began=this.lostSince=-1;this.target=0;this.message='1/3 · Forma la postura inicial del video';}
 missing(time,reason){if(this.stage==='SUCCESS')return;this.holdTime=-1;this.stable=null;if(this.lostSince<0)this.lostSince=time;if(time-this.lostSince>LEVEL.gap[this.level]){this.reset();this.message=reason+'. Vuelve a la postura inicial';}else this.message=reason+'. Recupera la mano para continuar';}
 matches(actual,reference,moving){let sum=0,flex=0,dir=this.mirrored?-1:1;for(let i=1;i<21;i++)sum+=Math.hypot((actual.points[i][0]-actual.points[0][0])/palmSize(actual)-dir*(reference.points[i][0]-reference.points[0][0])/palmSize(reference),(actual.points[i][1]-actual.points[0][1])/palmSize(actual)-(reference.points[i][1]-reference.points[0][1])/palmSize(reference));for(let i=0;i<10;i++){let diff=Math.abs(actual.flex[i]-reference.flex[i]);if(diff>LEVEL.flexMax[this.level])return false;flex+=diff;}if(sum/20>LEVEL.shape[this.level]||flex/10>LEVEL.meanFlex[this.level])return false;
  if(moving){const first=this.keys[0],ax=(actual.points[0][0]-this.anchor.points[0][0])/palmSize(this.anchor),ay=(actual.points[0][1]-this.anchor.points[0][1])/palmSize(this.anchor),rx=dir*(reference.points[0][0]-first.points[0][0])/palmSize(first),ry=(reference.points[0][1]-first.points[0][1])/palmSize(first);if(Math.hypot(ax-rx,ay-ry)>LEVEL.travel[this.level])return false;}return true;
 }
 update(time,s){if(this.stage==='SUCCESS')return;if(!valid(s)){this.missing(time,'No hay una lectura válida');return;}if(this.last>=0&&(time<=this.last||time-this.last>LEVEL.gap[this.level])){this.reset();this.message='Se perdió la continuidad. Vuelve al inicio';return;}if(this.anchor&&this.anchor.side!==s.side){this.reset();this.message='Cambió la mano. Vuelve al inicio';return;}this.last=time;this.lostSince=-1;
  if(this.stage==='START'||this.stage==='HOLD'){
   if(!this.matches(s,this.keys[0],false)){this.stage='START';this.holdTime=-1;this.stable=null;this.message='Ajusta la postura inicial o activa Espejo';return;}
   if(!this.stable||distance(this.stable.points[0],s.points[0])/palmSize(s)>LEVEL.stable[this.level]){this.stable=s;this.holdTime=time;}
   this.stage='HOLD';this.message='1/3 · Mantén la postura inicial';if(time-this.holdTime>=LEVEL.hold[this.level]){this.anchor=s;this.checkpoint=s;this.began=time;this.target=1;this.stage='MOVE';this.holdTime=-1;this.stable=null;}return;
  }
  if(time-this.began>LEVEL.duration[this.level]){this.reset();this.message='Tiempo agotado. Vuelve al inicio';return;}
  if(!this.matches(s,this.keys[this.target],true)){this.holdTime=-1;this.message=`Imita el movimiento en orden: etapa ${this.target} de ${this.keys.length-1}`;return;}
  if(this.target<this.keys.length-1){const expected=sampleChange(this.keys[this.target-1],this.keys[this.target]);if(sampleChange(this.checkpoint,s)<Math.max(.025,expected*.4)){this.holdTime=-1;this.message='Realiza el movimiento; mantener la mano quieta no completa la secuencia';return;}if(this.holdTime<0){this.holdTime=time;return;}if(time-this.holdTime<LEVEL.checkpoint[this.level])return;this.checkpoint=s;this.target++;this.holdTime=-1;this.stable=null;this.message='2/3 · Continúa el recorrido';return;}
  const expected=sampleChange(this.keys[this.target-1],this.keys[this.target]);if(sampleChange(this.checkpoint,s)<Math.max(.025,expected*.4)){this.holdTime=-1;return;}this.stage='END';if(!this.stable||sampleChange(this.stable,s)>LEVEL.stable[this.level]){this.stable=s;this.holdTime=time;}if(this.holdTime<0)this.holdTime=time;this.message='3/3 · Mantén la postura final';if(time-this.holdTime>=LEVEL.hold[this.level]&&time-this.began>=800){this.stage='SUCCESS';this.message='¡Secuencia de referencia completada!';}
 }
}

const TRACKS=[[0,5,9,13,17],[13,17],[5,9],[20]];
const J_TOL={shape:.60,stability:.25,initialMs:350,finalMs:350,durationMs:23000,minTurn:21*Math.PI/180,minBend:.16};
function pointForTrack(sample,track){const indices=TRACKS[track];return [indices.reduce((s,i)=>s+sample.points[i][0],0)/indices.length,indices.reduce((s,i)=>s+sample.points[i][1],0)/indices.length];}
function smooth(old,p){return old?[old[0]*.45+p[0]*.55,old[1]*.45+p[1]*.55]:[...p];}
function appendPath(path,p){if(!path.length||distance(path.at(-1),p)>=.08)path.push([...p]);}
function curve(path){if(path.length<5)return null;const lengths=[0];for(let i=1;i<path.length;i++)lengths[i]=lengths[i-1]+distance(path[i-1],path[i]);const total=lengths.at(-1);if(total<.1)return null;const q=[];let j=1;for(let k=0;k<5;k++){const want=total*k/4;while(j<path.length-1&&lengths[j]<want)j++;const u=(want-lengths[j-1])/Math.max(1e-9,lengths[j]-lengths[j-1]);q.push([0,1].map(d=>path[j-1][d]+u*(path[j][d]-path[j-1][d])));}
 const ax=q[2][0]-q[0][0],ay=q[2][1]-q[0][1],bx=q[4][0]-q[2][0],by=q[4][1]-q[2][1];if(Math.hypot(ax,ay)<.15||Math.hypot(bx,by)<.15)return null;const signed=Math.atan2(ax*by-ay*bx,ax*bx+ay*by),dx=q[4][0]-q[0][0],dy=q[4][1]-q[0][1],chord=Math.hypot(dx,dy);if(chord<.25)return null;let bend=0;for(let k=1;k<4;k++)bend=Math.max(bend,Math.abs(dx*(q[k][1]-q[0][1])-dy*(q[k][0]-q[0][0]))/chord);return {length:total,bend,turn:Math.abs(signed),sign:Math.sign(signed)};
}
// J usa el detector de curva original, distinto del recorrido por hitos de las otras letras.
export class JMotionEngine {
 constructor(samples,mirrored=true){if(samples.length<12||!samples.every(valid))throw Error('Referencia de J incompleta');this.reference=samples;this.mirrored=mirrored;this.tolerance=J_TOL;this.track=-1;this.referenceSign=0;for(let k=0;k<TRACKS.length;k++){const path=[];let filtered=null;for(const s of samples){let p=pointForTrack(s,k).map(v=>v/palmSize(samples[0]));filtered=smooth(filtered,p);appendPath(path,filtered);}const c=curve(path);if(c&&c.length>=.8&&c.bend>=.18&&c.turn>=23*Math.PI/180&&c.turn<165*Math.PI/180){this.track=k;this.referenceSign=c.sign;break;}}
  if(this.track<0)throw Error('No se observa una curva clara en la referencia de J.');this.reset();
 }
 get progress(){return this.stage==='SUCCESS'?100:this.stage==='END'?90:this.curveSeen?70:this.stage==='MOVE'?35:this.stage==='HOLD'?10:0;}
 reset(){this.stage='START';this.anchor=this.previous=this.stable=null;this.last=this.holdTime=this.began=this.lostSince=-1;this.route=[];this.filtered=null;this.curveSeen=false;this.uncertain=false;this.tipReliable=true;this.message='Forma la postura inicial A';}
 restart(reason){this.reset();this.message=reason+'. Vuelve a A';}
 missing(time,reason){if(this.stage==='SUCCESS')return;if(this.lostSince<0)this.lostSince=time;this.uncertain=true;this.holdTime=-1;this.stable=null;this.message=reason+'. Esperando lectura clara';if(time-this.lostSince>=900)this.restart('No pude observar una parte necesaria');}
 shape(s,t){let sum=0;for(let i=1;i<21;i++)sum+=Math.hypot((s.points[i][0]-s.points[0][0])/palmSize(s)-(this.mirrored?-1:1)*(t.points[i][0]-t.points[0][0])/palmSize(t),(s.points[i][1]-s.points[0][1])/palmSize(s)-(t.points[i][1]-t.points[0][1])/palmSize(t));return sum/20;}
 posture(s,t){if(!this.tipReliable||this.shape(s,t)>this.tolerance.shape)return false;let sum=0;for(let i=0;i<10;i++){const diff=Math.abs(s.flex[i]-t.flex[i]);if(diff>(i>=8?50:65))return false;sum+=diff;}return sum/10<=37;}
 tipPlausible(s){const bone=distance(s.points[19],s.points[20])/palmSize(s);if(bone<.045||bone>.8)return false;if(s.flex[8]<45&&s.flex[9]<45&&distance(s.points[17],s.points[20])/palmSize(s)<.28)return false;if(this.previous){let dx=(s.points[20][0]-s.points[17][0])/palmSize(s)-(this.previous.points[20][0]-this.previous.points[17][0])/palmSize(this.previous),dy=(s.points[20][1]-s.points[17][1])/palmSize(s)-(this.previous.points[20][1]-this.previous.points[17][1])/palmSize(this.previous);if(Math.hypot(dx,dy)>.7&&distance(pointForTrack(s,0),pointForTrack(this.previous,0))/palmSize(s)<.2)return false;}return true;}
 update(time,s){if(this.stage==='SUCCESS')return;if(!valid(s)){this.missing(time,'No pude leer la mano');return;}if(this.last>=0&&time<=this.last){this.restart('Lectura fuera de orden');return;}if((this.last>=0&&time-this.last>900)||(this.lostSince>=0&&time-this.lostSince>=900)){this.restart('Se perdió la continuidad');return;}if(this.anchor&&this.anchor.side!==s.side){this.restart('Cambió la mano detectada');return;}
  this.tipReliable=this.tipPlausible(s);if(this.previous&&distance(pointForTrack(this.previous,0),pointForTrack(s,0))/palmSize(this.previous)>.8){this.missing(time,'Salto de detección de la palma');return;}if((this.stage==='MOVE'||this.stage==='END')&&this.track===3&&!this.tipReliable){this.missing(time,'Meñique dudoso; no puedo confirmar la curva');return;}
  this.last=time;this.uncertain=false;this.lostSince=-1;
  if(this.stage==='START'||this.stage==='HOLD'){
   if(!this.posture(s,this.reference[0])){this.holdTime=-1;this.stable=null;this.stage='START';this.message=this.tipReliable?'Ajusta la postura A; usa Espejo si corresponde':'No pude observar claramente el meñique';this.previous=s;return;}
   if(!this.stable||this.holdTime<0||distance(pointForTrack(this.stable,0),pointForTrack(s,0))/palmSize(s)>this.tolerance.stability){this.stable=s;this.holdTime=time;}
   this.stage='HOLD';this.message='Mantén la postura A';if(time-this.holdTime>=this.tolerance.initialMs){this.anchor=s;this.began=time;this.stage='MOVE';this.holdTime=-1;this.stable=null;this.route=[];this.filtered=null;}
   this.previous=s;return;
  }
  if(time-this.began>this.tolerance.durationMs){this.restart('Se agotó el tiempo');return;}
  if(!this.curveSeen){let p=pointForTrack(s,this.track).map(v=>v/palmSize(this.anchor));this.filtered=smooth(this.filtered,p);appendPath(this.route,this.filtered);if(this.route.length>500){this.restart('Movimiento demasiado largo');return;}const c=curve(this.route);if(c&&c.length>=.8&&c.length<=10&&c.bend>=this.tolerance.minBend&&c.turn>=this.tolerance.minTurn&&c.turn<165*Math.PI/180&&c.sign===this.referenceSign*(this.mirrored?-1:1)&&time-this.began>=600)this.curveSeen=true;}
  this.previous=s;if(!this.curveSeen){this.message=this.tipReliable?'Realiza la curva; no hay un recorrido fijo':'Meñique dudoso: observando la palma';return;}
  if(!this.posture(s,this.reference.at(-1))){this.stage='MOVE';this.holdTime=-1;this.stable=null;this.message=this.tipReliable?'Curva observada. Forma la postura final B':'Curva observada; muestra el meñique para verificar B';return;}
  if(!this.stable||this.holdTime<0||distance(pointForTrack(this.stable,0),pointForTrack(s,0))/palmSize(s)>this.tolerance.stability){this.stable=s;this.holdTime=time;}
  this.stage='END';this.message='Mantén la postura B';if(time-this.holdTime>=this.tolerance.finalMs){this.stage='SUCCESS';this.message='¡Postura A, curva y postura B completadas!';}
 }
}
