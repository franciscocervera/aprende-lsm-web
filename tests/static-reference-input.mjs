import assert from 'node:assert/strict';
import {detectStaticReference} from '../assets/js/static-reference.js';

const calls=[];
const canvas={width:0,height:0,getContext:()=>({setTransform(){},clearRect(){},drawImage(){},translate(){},scale(){},imageSmoothingEnabled:true,imageSmoothingQuality:'high'})};
globalThis.document={createElement(tag){assert.equal(tag,'canvas');return canvas;}};
const landmarks=Array.from({length:21},(_,i)=>({x:.3+i*.01,y:.35+i*.01,z:0}));
const model={
 delegate:'GPU',
 async setDetectionConfidence(value){calls.push(['confidence',value]);},
 detectImage(input){calls.push(['detect',input.width,input.height]);return {landmarks: input.width===879?[landmarks]:[]};},
 async useCpuDelegate(){this.delegate='CPU';calls.push(['cpu']);return true;},
 async switchMode(mode){calls.push(['mode',mode]);}
};
const result=await detectStaticReference(model,{naturalWidth:1920,naturalHeight:2236});
assert.equal(result.landmarks.length,21);
assert.equal(result.details.side,1024);
assert.equal(result.details.width,879);
assert.equal(result.details.height,1024);
assert.deepEqual(calls[0],['confidence',.45]);
assert.deepEqual(calls.at(-1),['confidence',.45]);
assert.equal(calls.some(x=>x[0]==='cpu'),false);

const failModel={...model,
 detectImage(input){return {landmarks:[]};},
 async useCpuDelegate(){this.delegate='CPU';return true;}
};
assert.equal(await detectStaticReference(failModel,{naturalWidth:1920,naturalHeight:2236}),null);
assert.equal(failModel.delegate,'CPU');
console.log('OK: JPEG original usado para crear lienzos de 1024 px, reintentos y restauración de umbrales.');
