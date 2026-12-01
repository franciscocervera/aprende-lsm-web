import {HandTracker,frameChange} from './geometry.js';
const STORE='lsm-reference-cache-v2';
function openDb(){return new Promise((resolve,reject)=>{if(!('indexedDB' in window)){resolve(null);return;}const req=indexedDB.open(STORE,1);req.onupgradeneeded=()=>req.result.createObjectStore('references');req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);});}
async function fromCache(key){const db=await openDb();if(!db)return null;return new Promise(resolve=>{const tx=db.transaction('references','readonly');const req=tx.objectStore('references').get(key);req.onsuccess=()=>{db.close();resolve(req.result||null)};req.onerror=()=>{db.close();resolve(null)};});}
async function toCache(key,value){const db=await openDb();if(!db)return;return new Promise(resolve=>{const tx=db.transaction('references','readwrite');tx.objectStore('references').put(value,key);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();resolve()};});}
function required(value,error){if(!value)throw Error(error);}
function sameSides(a,b){return Object.keys(a.hands).length===Object.keys(b.hands).length&&Object.keys(a.hands).every(s=>s in b.hands);}

// Selecciona hitos según el recorrido y conserva las fases con dos manos.
export function buildWordReference(frames,duration,recoverSparseMotion=false){
 required(duration>=1000&&duration<=60000,'El video debe durar entre 1 y 60 segundos.');
 let previous=-1;const visible=[];
 for(const f of frames){required(f.timeMs>previous&&f.timeMs<duration,'Tiempo de video inválido.');previous=f.timeMs;if(Object.keys(f.hands).length&&Object.values(f.hands).some(h=>h.points[0][1]<850))visible.push(f);}
 required(visible.length>=10,'No se ven suficientes manos en el video de referencia.');
 let start=visible[0].timeMs,end=visible.at(-1).timeMs;
 let selected=frames.filter(f=>f.timeMs>=start&&f.timeMs<=end&&Object.keys(f.hands).length);
 let firstStable=-1,lastStable=-1;
 for(let i=0;i+2<selected.length;i++){
  const dt=selected[i+2].timeMs-selected[i].timeMs;
  if(dt>=200&&dt<=400&&[i+1,i+2].every(k=>sameSides(selected[i],selected[k])&&frameChange(selected[i],selected[k])<=.25)){
   if(firstStable<0)firstStable=i+1;lastStable=i+1;
  }
 }
 if(firstStable>=0&&lastStable>firstStable&&selected[lastStable].timeMs-selected[firstStable].timeMs>=900){selected=selected.slice(firstStable,lastStable+1);start=selected[0].timeMs;end=selected.at(-1).timeMs;}
 required(end-start>=900,'La seña visible del video es demasiado corta.');
 const cumulative=[0];let gap=0;
 for(let i=1;i<selected.length;i++){gap=Math.max(gap,selected[i].timeMs-selected[i-1].timeMs);cumulative.push(cumulative[i-1]+Math.min(2,frameChange(selected[i-1],selected[i])));}
 required(gap<=700,'El video pierde las manos durante demasiado tiempo.');
 required(cumulative.at(-1)>=.6,'No se distingue suficiente movimiento en el video.');
 const count=Math.min(12,Math.max(5,Math.floor((end-start)/650+.5)+2));const indices=new Set([0,selected.length-1]);
 for(let k=1;k<count-1;k++){const target=cumulative.at(-1)*k/(count-1);const i=cumulative.findIndex((v,index)=>index>0&&v>=target);if(i>=0)indices.add(i);}
 let run=-1;for(let i=0;i<=selected.length;i++){if(i<selected.length&&Object.keys(selected[i].hands).length===2){if(run<0)run=i;}else if(run>=0){if(i-run>=2)indices.add(run+Math.trunc((i-run)/2));run=-1;}}
 let keys=[];for(const i of [...indices].sort((a,b)=>a-b)){const f=selected[i];if(keys.length&&sameSides(keys.at(-1),f)&&frameChange(keys.at(-1),f)<.13)continue;keys.push(f);}
 const last=selected.at(-1);if(keys.at(-1).timeMs!==last.timeMs){if(sameSides(keys.at(-1),last)&&frameChange(keys.at(-1),last)<.13)keys[keys.length-1]=last;else keys.push(last);}
 if(recoverSparseMotion&&keys.length<4){while(keys.length<4){let best=null,bestDiff=.02;for(const f of selected){if(keys.some(k=>k.timeMs===f.timeMs))continue;let diff=Math.min(...keys.map(k=>frameChange(k,f)));if(diff>bestDiff){best=f;bestDiff=diff;}}if(!best)break;keys.push(best);keys.sort((a,b)=>a.timeMs-b.timeMs);}}
 required(keys.length>=4,'El video no muestra cuatro hitos de movimiento distintos.');
 const first=Object.keys(keys[0].hands),primary=first.reduce((winner,side)=>selected.filter(f=>side in f.hands).length>selected.filter(f=>winner in f.hands).length?side:winner,first[0]);
 keys=keys.map(f=>({timeMs:f.timeMs,hands:Object.fromEntries([primary,...Object.keys(f.hands).filter(s=>s!==primary)].filter(s=>s in f.hands).map(s=>[s,f.hands[s]]))}));
 return {schema:1,durationMs:duration,keys,quality:{sampledFrames:selected.length,keyCount:keys.length,largestGapMs:gap}};
}
function waitEvent(element,event,timeout=12000){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(Error(`No se pudo procesar el video (${event}).`));},timeout);const onEvent=()=>{cleanup();resolve();};const onError=()=>{cleanup();reject(Error('Error al decodificar el video.'));};const cleanup=()=>{clearTimeout(timer);element.removeEventListener(event,onEvent);element.removeEventListener('error',onError);};element.addEventListener(event,onEvent,{once:true});element.addEventListener('error',onError,{once:true});});}
async function seekFrame(video,time){if(Math.abs(video.currentTime-time)>.001){const ready=waitEvent(video,'seeked');video.currentTime=time;await ready;}if(video.readyState<2)await waitEvent(video,'loadeddata');}
export async function mapVideo({src,model,word=true,recoverSparseMotion=false,onProgress=()=>{}}){
 const video=document.createElement('video');video.src=src;video.muted=true;video.playsInline=true;video.preload='auto';video.crossOrigin='anonymous';video.style.display='none';document.body.appendChild(video);
 try{
  if(video.readyState<1)await waitEvent(video,'loadedmetadata',20000);const duration=Math.round(video.duration*1000);
  required(Number.isFinite(duration)&&duration>0,'No se pudo determinar la duración del video.');
  if(word)required(duration>=1000&&duration<=60000,'El video debe durar entre 1 y 60 segundos.');else required(duration>=1200&&duration<=30000,'La letra dinámica requiere un video de entre 1.2 y 30 segundos.');
  const width=video.videoWidth,height=video.videoHeight,ratio=Math.min(1,(word?960:1080)/Math.max(width,height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const tracker=new HandTracker(false);const frames=[];
  await model.switchMode('VIDEO');
  for(let t=0;t<duration;t+=100){
   await seekFrame(video,Math.min(t/1000,video.duration-.001));ctx.drawImage(video,0,0,canvas.width,canvas.height);
   const result=model.detectVideo(canvas,performance.now());const f=tracker.read(result,width,height,t);frames.push(f);
   onProgress(Math.min(100,Math.round((t+100)/duration*100)));
  }
  if(word)return buildWordReference(frames,duration,recoverSparseMotion);
  return buildMotionReference(frames);
 }finally{video.pause();video.removeAttribute('src');video.load();video.remove();}
}
export function buildMotionReference(frames){
 const segments=[];let segment=[];
 const finish=()=>{if(segment.length)segments.push(segment);segment=[];};
 for(const frame of frames){const available=Object.entries(frame.hands);if(available.length!==1)continue;const [side,hand]=available[0];const sample={points:hand.points,flex:hand.flex,side,timeMs:frame.timeMs};const prior=segment.at(-1);
  if(!prior){segment.push(sample);continue;}
  const gap=sample.timeMs-prior.timeMs;
  if(prior.side!==sample.side||gap<=0||gap>300){finish();segment.push(sample);continue;}
  const missing=Math.trunc(gap/100)-1;
  for(let n=1;n<=missing;n++){const ratio=n/(missing+1);segment.push({side,timeMs:prior.timeMs+n*100,points:prior.points.map((xy,i)=>xy.map((v,j)=>v+(sample.points[i][j]-v)*ratio)),flex:prior.flex.map((v,i)=>v+(sample.flex[i]-v)*ratio)});}
  segment.push(sample);
 }
 finish();segments.sort((a,b)=>b.length-a.length);
 for(const candidate of segments){if(candidate.length<12)continue;const start=candidate[0].timeMs,normalized=candidate.map(s=>({...s,timeMs:s.timeMs-start}));
  if(normalized.every((s,i)=>i===0||s.timeMs-normalized[i-1].timeMs>=1&&s.timeMs-normalized[i-1].timeMs<=150))return {schema:1,keys:normalized};
 }
 throw Error('No hay una secuencia continua de manos en el video de esta letra.');
}
export async function getWordReference(lesson,model,onProgress){const key=lesson.id;
 const url=`assets/references/${encodeURIComponent(key)}.json`;
 const response=await fetch(url,{cache:'force-cache'});if(response.ok){const ref=await response.json();if(ref.keys?.length>=4){onProgress(100);return ref;}}
 const cached=await fromCache(key);if(cached?.schema===1&&cached.keys?.length>=4){onProgress(100);return cached;}
 const generated=await mapVideo({src:lesson.video,model,word:true,recoverSparseMotion:lesson.recoverSparseMotion,onProgress});await toCache(key,generated);return generated;
}
export async function getMotionReference(lesson,model,onProgress){const key=lesson.id;const cached=await fromCache(key);if(cached?.schema===1&&cached.keys?.length>=12){onProgress(100);return cached;}
 const generated=await mapVideo({src:lesson.video,model,word:false,onProgress});await toCache(key,generated);return generated;
}
