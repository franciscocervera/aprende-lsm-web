import {analyzeStillLandmarks} from './geometry.js';

// El reconocimiento parte siempre del JPEG original; los lienzos solo ajustan su entrada al modelo.
export async function detectStaticReference(model, image, progress = () => {}) {
 const width=image.naturalWidth||image.width;
 const height=image.naturalHeight||image.height;
 if(!(width>0&&height>0))throw Error('La imagen de referencia original está vacía.');
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('2d',{willReadFrequently:true});
 if(!context)throw Error('El navegador no permite procesar la imagen de referencia.');
 const attempts=[
  {side:1024}, {side:768}, {side:1280},
  {side:1024,crop:.10}, {side:768,crop:.14},
  {side:1024,flip:true}, {side:768,crop:.10,flip:true},
 ];
 const run=attempt=>{
  const crop=attempt.crop||0;
  const sx=Math.round(width*crop),sy=Math.round(height*crop);
  const sw=width-2*sx,sh=height-2*sy;
  const factor=Math.min(1,attempt.side/Math.max(sw,sh));
  canvas.width=Math.max(1,Math.round(sw*factor));
  canvas.height=Math.max(1,Math.round(sh*factor));
  context.setTransform(1,0,0,1,0,0);
  context.clearRect(0,0,canvas.width,canvas.height);
  context.imageSmoothingEnabled=true;
  context.imageSmoothingQuality='high';
  if(attempt.flip){context.translate(canvas.width,0);context.scale(-1,1);}
  context.drawImage(image,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
  const landmarks=analyzeStillLandmarks(model.detectImage(canvas));
  return landmarks?{landmarks,aspect:canvas.width/canvas.height,details:{side:attempt.side,crop,flip:!!attempt.flip,width:canvas.width,height:canvas.height}}:null;
 };
 const total=attempts.length*2;
 let executed=0;
 try{
  for(const confidence of [.45,.25]){
   await model.setDetectionConfidence(confidence);
   for(const attempt of attempts){
    const result=run(attempt);
    executed++;
    progress(Math.min(95,Math.round(100*executed/total)));
    if(result)return result;
   }
  }
  // Algunos dispositivos inicializan GPU pero no producen detecciones en imágenes.
  try{
   if(await model.useCpuDelegate()){
    await model.switchMode('IMAGE');
    await model.setDetectionConfidence(.25);
    for(const attempt of attempts){
     const result=run(attempt);
     if(result)return result;
    }
   }
  }catch(error){console.warn('No se pudo reintentar el reconocimiento por CPU:',error);}
  return null;
 }finally{
  await model.setDetectionConfidence(.45);
 }
}
