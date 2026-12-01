const VERSION='0.10.14';
const CDN=`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
export class HandModel{
 constructor(){this.detector=null;this.mode=null;this.delegate=null;this.module=null;this.resolver=null;}
 async init(){if(this.detector)return;let module;try{module=await import(`${CDN}/vision_bundle.mjs`);}catch(error){throw new Error('No se pudo descargar MediaPipe. Comprueba tu conexión a Internet.');}
  this.module=module;this.resolver=await module.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  try{this.detector=await this.createDetector('GPU');this.delegate='GPU';}
  catch(error){this.detector=await this.createDetector('CPU');this.delegate='CPU';}
  this.mode='VIDEO';
 }
 async createDetector(delegate){return this.module.HandLandmarker.createFromOptions(this.resolver,{baseOptions:{modelAssetPath:new URL('../model/hand_landmarker.task',import.meta.url).href,delegate},runningMode:this.mode||'VIDEO',numHands:2,minHandDetectionConfidence:.45,minHandPresenceConfidence:.45,minTrackingConfidence:.45});}
 async switchMode(mode){if(this.mode!==mode){await this.detector.setOptions({runningMode:mode});this.mode=mode;}}
 async setDetectionConfidence(value){await this.detector.setOptions({minHandDetectionConfidence:value,minHandPresenceConfidence:value});}
 async useCpuDelegate(){if(this.delegate==='CPU')return false;const replacement=await this.createDetector('CPU');this.detector?.close();this.detector=replacement;this.delegate='CPU';return true;}
 detectVideo(input,timestamp){return this.detector.detectForVideo(input,timestamp);}
 detectImage(image){return this.detector.detect(image);}
 close(){this.detector?.close();this.detector=null;this.mode=null;this.delegate=null;this.module=null;this.resolver=null;}
}
