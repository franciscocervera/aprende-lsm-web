import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {PhaseWordPracticeEngine,phaseChange} from '../assets/js/phase-word-engine.js';
import {createStagePlan} from '../assets/js/word-engine.js';
const catalog=JSON.parse(readFileSync(new URL('../data/lessons.json',import.meta.url)));
const colors=catalog.modules.find(m=>m.id==='colores');
assert.equal(colors.lessons.length,19);
for(const lesson of colors.lessons){
 assert.equal(lesson.validation.phaseValidation,true,lesson.id);
 assert.ok(existsSync(new URL(`../assets/videos/${lesson.video}.mp4`,import.meta.url)),lesson.id);
 assert.ok(existsSync(new URL(`../assets/posters/${lesson.video}.webp`,import.meta.url)),lesson.id);
}
const hand=(dx=0)=>({points:Array.from({length:21},(_,i)=>[150+i*8+dx,120+i*4]),flex:Array(10).fill(30)});
const keys=Array.from({length:5},(_,i)=>({timeMs:i*250,hands:{Right:hand(i*18)}}));
const options={phaseValidation:true,stages:3,pathTolerance:.65,sharedRouteOrigin:true,minMotionMs:250,phasePositionTolerance:.9};
const engine=new PhaseWordPracticeEngine(keys,{},true,options);
assert.equal(engine.stage,'START');assert.equal(engine.progress,0);
assert.ok(createStagePlan(keys,3,true).every(g=>g.alternatives.length));
assert.ok(phaseChange(keys[0],keys[4])>phaseChange(keys[0],keys[1]));
engine.update(100,{timeMs:100,hands:{}});assert.equal(engine.stage,'START');
engine.reset();assert.equal(engine.phaseMotionMs,0);
console.log('OK: módulo Colores, posters, reconocimiento por fases y planes.');
