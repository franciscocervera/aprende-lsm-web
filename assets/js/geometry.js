export const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[0,9],[9,10],[10,11],[11,12],[0,13],[13,14],[14,15],[15,16],[0,17],[17,18],[18,19],[19,20],[5,9],[9,13],[13,17]];
const JOINTS = [[1,2,3],[2,3,4],[5,6,7],[6,7,8],[9,10,11],[10,11,12],[13,14,15],[14,15,16],[17,18,19],[18,19,20]];
export function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
export function palmSize(hand){return Math.max(2,...[[0,5],[0,9],[0,13],[0,17],[5,17]].map(([a,b])=>distance(hand.points[a],hand.points[b])));}
export function frameChange(a,b){if(!a||!b)return 0;let maximum=0;for(const [side,hand] of Object.entries(a.hands)){const next=b.hands[side];if(!next)continue;let sum=0;for(let i=0;i<21;i++)sum+=distance(hand.points[i],next.points[i])/palmSize(hand);maximum=Math.max(maximum,sum/21);}return maximum;}
export function sampleChange(a,b){const norm=palmSize(a);let sum=0,tip=0,flex=0;for(let i=0;i<21;i++)sum+=distance(a.points[i],b.points[i])/norm;for(const i of [4,8,12,16,20])tip=Math.max(tip,distance(a.points[i],b.points[i])/norm);for(let i=0;i<10;i++)flex=Math.max(flex,Math.abs(a.flex[i]-b.flex[i])/180);return Math.max(sum/21,tip*.35,flex);}
function readFlex(world){const angles=[];for(const [a,b,c] of JOINTS){let u=['x','y','z'].map(k=>world[a][k]-world[b][k]);let v=['x','y','z'].map(k=>world[c][k]-world[b][k]);const norm=Math.hypot(...u)*Math.hypot(...v);if(norm<1e-12)return null;const cos=Math.max(-1,Math.min(1,u.reduce((sum,n,i)=>sum+n*v[i],0)/norm));angles.push(180-Math.acos(cos)*180/Math.PI);}return angles;}
export class HandTracker{
 constructor(mirrorX=true){this.mirrorX=mirrorX;this.previous={};}
 reset(){this.previous={};}
 read(result,width,height,time){const candidates=[];const landmarks=result?.landmarks||[], world=result?.worldLandmarks||[];
  for(let i=0;i<Math.min(2,landmarks.length);i++){
   const points=landmarks[i],ww=world[i];if(points?.length!==21||ww?.length!==21)continue;
   if(points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1))continue;
   const out=points.map(p=>[(this.mirrorX?1-p.x:p.x)*width/height*1000,p.y*1000]);const flex=readFlex(ww);if(!flex)continue;
   const label=result.handedness?.[i]?.[0]?.categoryName||'Right';const hand={points:out,flex,side:label};
   if(palmSize(hand)<8)continue;candidates.push({label,hand});
  }
  const options=candidates.length===2?[['Left','Right'],['Right','Left']]:candidates.length===1?[['Left'],['Right']]:[[]];
  let best=options[0],lowest=Infinity;
  for(const assignment of options){let cost=0;for(let i=0;i<candidates.length;i++){const side=assignment[i],{label,hand}=candidates[i];const old=this.previous[side];if(!old||time-old.time>1100)cost+=12+(label===side?0:.8);else cost+=Math.min(8,distance(old.hand.points[0],hand.points[0])/Math.max(8,palmSize(old.hand)))+hand.flex.reduce((s,v,j)=>s+Math.abs(v-old.hand.flex[j]),0)/1800;}
   if(cost<lowest){lowest=cost;best=assignment;}
  }
  const hands={};candidates.forEach((item,i)=>{const side=best[i];hands[side]={...item.hand,side};this.previous[side]={hand:hands[side],time};});
  return {timeMs:time,hands};
 }
}
export function analyzeStillLandmarks(result){const points=result?.landmarks?.[0];if(!points||points.length!==21)return null;return points.map(p=>({x:p.x,y:p.y,z:p.z}));}
// Compara posiciones en un espacio con la misma escala horizontal y vertical.
export function compareStatic(actual,reference,options={}){
 if(!Array.isArray(actual)||actual.length!==21||!Array.isArray(reference)||reference.length!==21||
    [...actual,...reference].some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))
  return {progress:0,correct:false,close:false,mean:Infinity,worst:Infinity};
 const settings=typeof options==='object'&&options!==null?options:{};
 const aspect=value=>Number.isFinite(value)&&value>0?value:1;
 const actualAspect=aspect(settings.actualAspect),referenceAspect=aspect(settings.referenceAspect);
 const meanMax=settings.meanMax??.23,worstMax=settings.worstMax??.50;
 const project=(points,ratio,flip)=>{
  const x0=points[0].x,y0=points[0].y;
  const centered=points.map(p=>[(p.x-x0)*ratio*flip,p.y-y0]);
  const length=Math.hypot(...centered[9]);
  return length>=.01?centered.map(([x,y])=>[x/length,y/length]):null;
 };
 const live=project(actual,actualAspect,1);
 if(!live)return {progress:0,correct:false,close:false,mean:Infinity,worst:Infinity};
 const compare=flip=>{
  const ref=project(reference,referenceAspect,flip);
  if(!ref)return null;
  // Solo se corrigen inclinaciones pequeñas para conservar la orientación de la seña.
  const angle=Math.atan2(live[9][1],live[9][0])-Math.atan2(ref[9][1],ref[9][0]);
  const wrapped=Math.atan2(Math.sin(angle),Math.cos(angle));
  const rotation=Math.abs(wrapped)<=12*Math.PI/180?wrapped:0;
  const cos=Math.cos(rotation),sin=Math.sin(rotation);
  let mean=0,worst=0,secondWorst=0,worstIndex=0;
  for(let i=0;i<21;i++){
   const [x,y]=ref[i];const err=Math.hypot(live[i][0]-(x*cos-y*sin),live[i][1]-(x*sin+y*cos));
   mean+=err;
   if(err>worst){secondWorst=worst;worst=err;worstIndex=i;}
   else if(err>secondWorst)secondWorst=err;
  }
  return {mean:mean/21,worst,secondWorst,worstIndex};
 };
 const candidates=[compare(1),compare(-1)].filter(Boolean);
 if(!candidates.length)return {progress:0,correct:false,close:false,mean:Infinity,worst:Infinity};
 candidates.sort((a,b)=>Math.max(a.mean/meanMax,a.worst/worstMax)-Math.max(b.mean/meanMax,b.worst/worstMax)||a.mean-b.mean);
 const best=candidates[0];
 // Se admite un único punto intermedio anómalo, nunca una punta de dedo.
 const interior=[1,2,3,5,6,7,9,10,11,13,14,15,17,18,19];
 const acceptableWorst=best.worst<=worstMax||settings.allowOutlier!==false&&interior.includes(best.worstIndex)&&best.worst<=worstMax*1.2&&best.secondWorst<=worstMax;
 const correct=best.mean<=meanMax&&acceptableWorst;
 const quality=Math.min(meanMax/Math.max(best.mean,.0001),worstMax/Math.max(best.worst,.0001));
 const close=best.mean<=meanMax*1.8&&best.worst<=worstMax*1.7;
 return {...best,correct,close,progress:correct?100:Math.max(0,Math.min(99,Math.floor(quality*100)))};
}
export function drawHands(canvas,landmarks,mirror=true){const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;const scale=devicePixelRatio||1;if(canvas.width!==Math.round(width*scale)||canvas.height!==Math.round(height*scale)){canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);}const ctx=canvas.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,width,height);if(!landmarks?.length)return;
 const video=canvas.parentElement.querySelector('video');const vw=video?.videoWidth||width,vh=video?.videoHeight||height;
 const factor=Math.min(width/vw,height/vh),fwidth=vw*factor,fheight=vh*factor,offsetX=(width-fwidth)/2,offsetY=(height-fheight)/2;
 const xy=p=>[offsetX+(mirror?1-p.x:p.x)*fwidth,offsetY+p.y*fheight];
 for(const hand of landmarks){if(!hand||hand.length!==21)continue;ctx.lineWidth=3;ctx.lineCap='round';ctx.strokeStyle='#65dfb6';ctx.fillStyle='#fff';ctx.shadowColor='rgba(9,40,28,.3)';ctx.shadowBlur=3;for(const [a,b] of BONES){const p=xy(hand[a]),q=xy(hand[b]);ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();}for(const p of hand){ctx.beginPath();ctx.arc(...xy(p),3.5,0,Math.PI*2);ctx.fill();}ctx.shadowBlur=0;}
}
