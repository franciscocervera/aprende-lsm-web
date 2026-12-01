import assert from 'node:assert/strict';
import {compareStatic} from '../assets/js/geometry.js';
import {StaticPracticeEngine} from '../assets/js/static-engine.js';
import {SequenceMotionEngine} from '../assets/js/motion-engine.js';

const shape=Array.from({length:21},(_,i)=>({x:Math.sin(i*1.7)*.045+(i%5)*.009,y:.03+(i%5)*.035+Math.floor(i/5)*.01}));
shape[0]={x:0,y:0};shape[9]={x:.015,y:.13};
function landmarks(ratio,dx=.46,dy=.3,source=shape){
 return source.map(p=>({x:dx+p.x/ratio,y:dy+p.y}));
}
const camera=landmarks(16/9);
const still=landmarks(1920/2236,.3,.4);
const settings={actualAspect:16/9,referenceAspect:1920/2236};
assert.ok(compareStatic(camera,still,settings).correct,'Una forma idéntica debe coincidir con proporciones distintas');
assert.equal(compareStatic(camera,still,settings).progress,100);
const changed=landmarks(16/9,.46,.3,shape.map((p,i)=>i===8?{x:p.x+.14,y:p.y-.12}:p));
assert.equal(compareStatic(changed,still,settings).correct,false,'Una punta mal colocada no debe aceptarse');
const oneUnreliable=landmarks(16/9,.46,.3,shape.map((p,i)=>i===6?{x:p.x+.075,y:p.y}:p));
assert.equal(compareStatic(oneUnreliable,still,settings).correct,true,'Se tolera un punto interior atípico');
assert.equal(compareStatic(oneUnreliable,still,{...settings,allowOutlier:false}).correct,false,'El modo estricto debe rechazar atípicos');
const rotated=landmarks(16/9,.46,.3,shape.map(p=>({x:p.x*Math.cos(.12)-p.y*Math.sin(.12),y:p.x*Math.sin(.12)+p.y*Math.cos(.12)})));
assert.equal(compareStatic(rotated,still,settings).correct,true,'Las rotaciones pequeñas deben compensarse');
const invalid=Array.from({length:21},(_,i)=>i===10?{x:NaN,y:0}:{x:0,y:0});
assert.equal(compareStatic(invalid,still,settings).correct,false,'No se aceptan coordenadas inválidas');

const engine=new StaticPracticeEngine('letra_a');
let output=engine.update(100,[camera],still,settings.actualAspect,settings.referenceAspect);
assert.equal(output.status,'holding');
for(let time=160;time<=340;time+=60)output=engine.update(time,[camera],still,settings.actualAspect,settings.referenceAspect);
const before=engine.heldMs;
output=engine.update(400,[],still,settings.actualAspect,settings.referenceAspect);
assert.equal(output.status,'recovering','Un fotograma perdido no debe reiniciar');
output=engine.update(460,[camera],still,settings.actualAspect,settings.referenceAspect);
assert.equal(output.status,'holding');assert.ok(engine.heldMs>=before,'Se preserva el avance al recuperar la mano');
for(let time=520;time<=940;time+=60)output=engine.update(time,[camera],still,settings.actualAspect,settings.referenceAspect);
assert.equal(output.complete,true,'La letra se acepta después de la permanencia requerida');

engine.reset();engine.update(100,[camera],still,settings.actualAspect,settings.referenceAspect);
engine.update(160,[camera],still,settings.actualAspect,settings.referenceAspect);
const farHand=landmarks(16/9,.78,.58);
output=engine.update(220,[changed,farHand],still,settings.actualAspect,settings.referenceAspect);
assert.equal(output.status,'recovering','No se acumulan aciertos de otra mano mientras la original está activa');
output=engine.update(430,[],still,settings.actualAspect,settings.referenceAspect);
assert.equal(output.status,'missing','La racha se pierde tras una interrupción prolongada');
assert.equal(engine.heldMs,0);
output=engine.update(490,[farHand],still,settings.actualAspect,settings.referenceAspect);
assert.equal(output.status,'holding');assert.equal(engine.heldMs,0,'Una mano nueva empieza desde cero');
const strict=new StaticPracticeEngine('letra_v');
assert.equal(strict.settings.allowOutlier,false);
assert.ok(strict.settings.meanMax<engine.settings.meanMax);

const samples=Array.from({length:16},(_,i)=>({
 points:Array.from({length:21},(_,j)=>[j*4+i*7,(j%5)*7+Math.floor(j/5)*10]),flex:Array(10).fill(30),side:'Left'
}));
const motion=new SequenceMotionEngine(samples,false,2);
motion.update(100,samples[0]);assert.equal(motion.stage,'HOLD');
motion.update(1100,samples[0]);assert.equal(motion.stage,'MOVE','Los cortes breves son tolerados en movimientos secuenciales');
console.log('OK: proporciones, rotación, tolerancia geométrica, permanencia, continuidad y selección de mano.');
