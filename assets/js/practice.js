import {HandModel} from './mediapipe-adapter.js';
import {HandTracker,analyzeStillLandmarks,drawHands} from './geometry.js';
import {StaticPracticeEngine} from './static-engine.js';
import {WordPracticeEngine} from './word-engine.js';
import {PhaseWordPracticeEngine} from './phase-word-engine.js';
import {SequenceMotionEngine,JMotionEngine} from './motion-engine.js';
import {getWordReference,getMotionReference} from './references.js';
import {detectStaticReference} from './static-reference.js';
const app=document.getElementById('practice-app');
if(app){
 const lesson=JSON.parse(app.dataset.lesson);
 const $=id=>document.getElementById(id);
 const camera=$('camera-video'),canvas=$('overlay'),stage=$('camera-stage'),placeholder=$('camera-placeholder'),preparing=$('preparing-overlay'),success=$('success-overlay');
 const startButton=$('camera-start'),stopButton=$('camera-stop'),resetButton=$('practice-reset'),mirrorButton=$('toggle-mirror');
 const referenceButton=$('reference-expand'),referenceGrid=$('practice-grid');
 if(referenceButton&&referenceGrid){
  referenceButton.addEventListener('click',()=>{
   const expanded=referenceGrid.classList.toggle('reference-expanded');
   referenceButton.setAttribute('aria-expanded',String(expanded));
   referenceButton.setAttribute('aria-label',expanded?'Reducir referencia':'Ampliar referencia');
   referenceButton.querySelector('.reference-expand-label').textContent=expanded?'Reducir':'Ampliar';
  });
 }
 const model=new HandModel();let tracker=null,engine=null,reference=null,stream=null,ready=false,running=false,preparingNow=false,mirrored=true,requestId=0,lastAnalyzed=0,staticEngine=new StaticPracticeEngine(lesson.id),referenceAspect=1,completed=false,autoNext=null;
 function showLoading(value,detail='',progress=0){preparing.classList.toggle('hidden',!value);if(value){$('preparing-label').textContent=detail;$('preparing-progress').style.width=`${Math.max(2,Math.min(100,progress))}%`;}}
 function feedback(title,description,percent=0,state='normal'){$('feedback-title').textContent=title;$('feedback-text').textContent=description;$('feedback-percent').textContent=Math.round(Math.max(0,Math.min(100,percent)))+'%';$('feedback-bar').style.width=$('feedback-percent').textContent;$('feedback-icon').textContent=state==='success'?'✓':state==='error'?'!':state==='ready'?'✓':'◎';$('feedback').classList.toggle('is-error',state==='error');}
 function updateCameraUi(on){stage.classList.toggle('active',on);placeholder.classList.toggle('hidden',on);stopButton.disabled=!on;startButton.disabled=on;$('camera-indicator').classList.toggle('live',on);$('camera-indicator-text').textContent=on?'Cámara activa':'Cámara apagada';$('hands-dot').classList.toggle('live',on);$('hands-label').textContent=on?'Buscando manos':'Esperando cámara';}
 function setSuccess(){if(completed)return;completed=true;success.classList.remove('hidden');feedback('¡Seña completada!','Has realizado el ejercicio correctamente.',100,'success');if(app.dataset.next){autoNext=setTimeout(()=>{if(completed&&running)location.assign(app.dataset.next);},3000);}}
 function stop(){running=false;ready=false;cancelAnimationFrame(requestId);if(autoNext){clearTimeout(autoNext);autoNext=null;}stream?.getTracks().forEach(track=>track.stop());stream=null;camera.pause();camera.srcObject=null;canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);showLoading(false);success.classList.add('hidden');completed=false;preparingNow=false;tracker?.reset();engine?.reset();staticEngine.reset();updateCameraUi(false);feedback('Cámara detenida','Puedes volver a activar la cámara cuando quieras.',0);}
 function restart(){if(autoNext){clearTimeout(autoNext);autoNext=null;}completed=false;success.classList.add('hidden');engine?.reset();tracker?.reset();staticEngine.reset();lastAnalyzed=0;feedback(ready?'Preparado para practicar':'Todo listo para comenzar',ready?'Realiza la seña siguiendo la referencia.':'Activa la cámara para iniciar la práctica.',0,ready?'ready':'normal');}
 async function loadRecognitionImage(){
  const visual=$('reference-image');
  if(!visual)throw Error('No se encontró la imagen de referencia.');
  const source=visual.dataset.recognitionSrc;
  if(!source)throw Error('No se indicó una imagen original para MediaPipe.');
  const image=new Image();
  image.decoding='async';
  await new Promise((resolve,reject)=>{
   image.onload=resolve;
   image.onerror=()=>reject(Error('No se pudo cargar la imagen original de referencia.'));
   image.src=source;
   if(image.complete){if(image.naturalWidth)resolve();else reject(Error('La imagen original de referencia está dañada.'));}
  });
  if(image.decode)await image.decode().catch(()=>{});
  if(!image.naturalWidth||!image.naturalHeight)throw Error('La imagen original de referencia está dañada.');
  return image;
 }
 async function prepareReference(){
  const status=(value)=>{$('preparing-label').textContent=value;};const progress=(value)=>{$('preparing-progress').style.width=Math.max(2,value)+'%';};
  if(lesson.kind==='static'){
   status('Cargando la imagen original de referencia…');const img=await loadRecognitionImage();
   await model.switchMode('IMAGE');
   status('Identificando los puntos de la mano…');
   const result=await detectStaticReference(model,img,progress);
   if(!result){
    console.warn('Sin detección en referencia original', {lesson:lesson.id,image:img.src,width:img.naturalWidth,height:img.naturalHeight,delegate:model.delegate});
    throw Error(`MediaPipe no identificó la mano en la referencia de ${lesson.title}. Se probaron varias escalas y niveles de confianza. La imagen podría requerir una referencia de puntos validada.`);
   }
   reference=result.landmarks;referenceAspect=result.aspect;progress(100);
   console.info('Referencia estática detectada', {lesson:lesson.id,...result.details,delegate:model.delegate});
   await model.switchMode('VIDEO');return;
  }
  if(lesson.kind==='word'){
   status('Preparando los puntos de referencia de la palabra…');reference=await getWordReference(lesson,model,progress);engine=lesson.validation?.phaseValidation?new PhaseWordPracticeEngine(reference.keys,lesson.tolerance,true,lesson.validation):new WordPracticeEngine(reference.keys,lesson.tolerance,true,lesson.validation);return;
  }
  status('Analizando el movimiento original de la letra…');reference=await getMotionReference(lesson,model,progress);
  const samples=reference.keys.map(s=>({points:s.points,flex:s.flex,side:s.side}));engine=lesson.id==='letra_j'?new JMotionEngine(samples,false):new SequenceMotionEngine(samples,false,2);
 }
 function readCamera(time){if(!ready||!running||!camera.videoWidth||completed)return;if(time-lastAnalyzed<60)return;lastAnalyzed=time;
  try{
   const result=model.detectVideo(camera,time);drawHands(canvas,result.landmarks,mirrored);const count=result.landmarks.length;
   $('hands-label').textContent=count===0?'No se detectan manos':count===1?'1 mano detectada':`${count} manos detectadas`;
   if(lesson.kind==='static'){
    const resultStatic=staticEngine.update(time,result.landmarks,reference,camera.videoWidth/camera.videoHeight,referenceAspect);
    if(resultStatic.complete){setSuccess();return;}
    if(resultStatic.status==='holding')feedback('Mantén la postura','La forma coincide. Mantén la mano en posición.',resultStatic.progress,'ready');
    else if(resultStatic.status==='recovering')feedback('Mantén la posición','Recuperando la lectura de tu mano.',resultStatic.progress,'ready');
    else if(resultStatic.status==='missing')feedback('Coloca una mano frente a la cámara','Mantén la mano completa dentro del encuadre.',0);
    else feedback(resultStatic.match?.close?'¡Vas bien! Ajusta la mano':'Imita la forma de la referencia',resultStatic.match?.close?'Acerca los dedos a la posición mostrada.':'Orienta tu mano como en la imagen y vuelve a intentarlo.',resultStatic.progress);
    return;
   }
   const frame=tracker.read(result,camera.videoWidth,camera.videoHeight,time);
   if(lesson.kind==='word'){
    engine.update(time,frame);
   }else{
    const hands=Object.values(frame.hands);const sample=hands.length===1?hands[0]:null;
    if(!sample)engine.missing(time,'Coloca una mano en la cámara');else engine.update(time,sample);
   }
   const progress=engine.progress||0;feedback(progress>0?'Continúa con la seña':'Sigue la referencia',engine.message,progress,progress>0?'ready':'normal');
   if(engine.stage==='SUCCESS')setSuccess();
  }catch(error){console.error('Error de reconocimiento:',error);feedback('No se pudo analizar este fotograma','Reinicia la práctica si el problema continúa.',0,'error');}
 }
 function frameLoop(time){if(!running)return;readCamera(time);requestId=requestAnimationFrame(frameLoop);}
 async function start(){if(preparingNow||running)return;if(!navigator.mediaDevices?.getUserMedia){feedback('La cámara no está disponible','Abre la página con HTTPS o desde localhost y utiliza un navegador compatible.',0,'error');return;}
  preparingNow=true;startButton.disabled=true;showLoading(true,'Solicitando acceso a la cámara…',3);feedback('Preparando tu práctica','Autoriza el acceso a la cámara cuando el navegador lo solicite.',0);
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}}});camera.srcObject=stream;await camera.play();
   showLoading(true,'Cargando MediaPipe y el modelo de manos…',10);await model.init();tracker=new HandTracker(mirrored);
   showLoading(true,'Preparando las referencias de la seña…',20);await prepareReference();await model.switchMode('VIDEO');restart();running=true;ready=true;preparingNow=false;
   updateCameraUi(true);showLoading(false);feedback('Reconocimiento activo','Observa la referencia y realiza la seña frente a la cámara.',0,'ready');requestId=requestAnimationFrame(frameLoop);
  }catch(error){console.error(error);const message=error.name==='NotAllowedError'?'Has denegado el permiso de cámara. Habilítalo en la configuración del navegador.':error.name==='NotFoundError'?'No se encontró una cámara en el dispositivo.':error.message||'No se pudo iniciar el reconocimiento.';stop();feedback('No se pudo iniciar la práctica',message,0,'error');startButton.disabled=false;}
 }
 startButton.addEventListener('click',start);
 stopButton.addEventListener('click',stop);
 resetButton.addEventListener('click',restart);
 mirrorButton.addEventListener('click',()=>{mirrored=!mirrored;camera.style.transform=mirrored?'scaleX(-1)':'none';mirrorButton.setAttribute('aria-pressed',String(mirrored));mirrorButton.querySelector('span').textContent=`Espejo: ${mirrored?'sí':'no'}`;if(tracker)tracker=new HandTracker(mirrored);if(lesson.kind==='word'&&engine)engine.mirror=mirrored;else if(engine)engine.mirrored=!mirrored;restart();});
 window.addEventListener('pagehide',stop);
}
