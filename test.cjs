const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const js=fs.readFileSync('web/app.js','utf8');new vm.Script(js);
const run=(i,omit)=>vm.runInNewContext(js.slice(0,js.indexOf('const q=id'))+'\nprojectCase(cases[i],new Set(omit))',{i,omit});
assert.equal(run(0,[]).refs.length,4);
assert.equal(run(0,[]).groups.length,2);
const changed=run(0,['VisionBench A']);
assert.equal(changed.refs.length,1); assert.equal(changed.label,'Support narrowed'); assert.equal(changed.dimensions[1].after,0);
assert.equal(changed.dimensions[0].after,1); assert.equal(run(1,['Collection A']).label,'Support remains');
assert.equal(run(2,[]).label,'Evidence incomplete'); assert.equal(run(0,['VisionBench A','Holdout B']).refs.length,0);
console.log('Passed: syntax, source deduplication, coverage changes, stable case, untested case and all excluded.');

const frame=fs.readFileSync('web/frame.js','utf8');new vm.Script(frame);
const {stackPose,pitch}=vm.runInNewContext(frame.slice(0,frame.indexOf('(()=>{'))+';({stackPose,pitch:STACK_PITCH})');
function bounds([,y,z,r,t,angle]){
  const center=y*Math.cos(pitch)-z*Math.sin(pitch);
  const extent=t*Math.cos(pitch)+r*Math.abs(Math.sin(pitch))*(Math.abs(Math.sin(angle))+Math.abs(Math.cos(angle)));
  return [center-extent,center+extent];
}
for (let i=0;i<720;i++){
  const a=i*Math.PI/360,time=i/9;
  for (const [hero,count] of [[true,3],[false,1],[false,2],[false,3],[false,5]]) {
    const order=Array.from({length:count+(hero?0:1)},(_,k)=>k-(hero?0:1));
    for(const d of [0,.2,.5,.8,1]){
      const lanes=order.map(k=>bounds(stackPose(hero,count,k,time,a,d)));
      lanes.slice(1).forEach((lane,k)=>assert.ok(lane[0]-lanes[k][1]>.04,'The projected layers must remain separate'));
    }
  }
}
console.log('Passed: stack gaps across a full turn and intermediate exclude/restore positions.');
