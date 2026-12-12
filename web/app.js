const cases=[
 {title:"Does it follow complex prompts?",claim:"This image model reliably follows complex prompts.",tag:"TEXT TO IMAGE",focus:["Object attributes","Spatial relationships","New benchmarks"],notes:"Illustrative test case. The study cards and outcomes are fictional.",refs:[
 ["A1","Compositional Image Trial","VisionBench A",["Object attributes","Spatial relationships"],"The model matched the requested colors and common left/right placements on VisionBench A."],
 ["A2","Prompt Fidelity Replication","VisionBench A",["Object attributes","Spatial relationships"],"The replication reused the benchmark’s prompts and labels."],
 ["A3","Compositional Model Comparison","VisionBench A",["Object attributes"],"The authors compared colors and materials using the same benchmark."],
 ["B1","Unseen Attribute Check","Holdout B",["Object attributes","New benchmarks"],"The model handled the requested object attributes on a separate holdout. Spatial relationships were not tested."]]},
 {title:"What survives a source removal?",claim:"The classifier transfers to a new image collection.",tag:"GENERALISATION",focus:["External image collection","Independent comparison"],notes:"Illustrative test case. These examples are not research findings.",refs:[
 ["A1","Campus Image Study","Collection A",["External image collection","Independent comparison"],"The team tested a previously unseen collection and compared against its own held-out baseline."],
 ["B1","Second-Site Replication","Collection B",["External image collection","Independent comparison"],"A separate site repeated the comparison with independently collected images."],
 ["B2","Reanalysis of Site B","Collection B",["External image collection"],"This follow-up reuses the same held-out image collection."]]},
 {title:"When evidence is missing",claim:"A better benchmark score predicts fewer production errors.",tag:"INSUFFICIENT EVIDENCE",focus:["Higher benchmark score","Production error rate"],notes:"Illustrative test case. These examples are not research findings.",refs:[
 ["A1","Benchmark Evaluation","Benchmark C",["Higher benchmark score"],"The model improved its benchmark result. No production deployment was studied."],
 ["A2","Benchmark Score Audit","Benchmark C",["Higher benchmark score"],"The audit checked the reported improvement using the same evaluation set."]]}
];
function projectCase(c,removed){
 const groups=[...new Set(c.refs.map(r=>r[2]))];
 const refs=c.refs.filter(r=>!removed.has(r[2]));
 const dimensions=c.focus.map(key=>({key,before:new Set(c.refs.filter(r=>r[3].includes(key)).map(r=>r[2])).size,after:new Set(refs.filter(r=>r[3].includes(key)).map(r=>r[2])).size}));
 const lost=dimensions.filter(x=>x.before&&!x.after).length, missing=dimensions.filter(x=>!x.after).length;
 return {groups,refs,dimensions,lost,missing,label:lost?"Support narrowed":missing?"Evidence incomplete":"Support remains"};
}
const q=id=>document.getElementById(id);
const select=q("case");
let index=0,removed=new Set();
function node(tag,cls,label){const el=document.createElement(tag);if(cls)el.className=cls;if(label!==undefined)el.textContent=label;return el;}
for(let i=0;i<cases.length;i++){const op=node("option","",cases[i].title);op.value=String(i);select.append(op);}
function render(){
 const c=cases[index],r=projectCase(c,removed);
 q("tag").textContent=c.tag;q("claim").textContent=c.claim;q("notes").textContent=c.notes;
 if(q("status").textContent!==r.label)q("status").textContent=r.label;
 q("delta").textContent=removed.size?removed.size+" excluded":"All included";
 q("reset").disabled=!removed.size;
 const root=q("groups");root.replaceChildren();
 window.dispatchEvent(new CustomEvent("claimframe:state",{detail:{excluded:r.groups.map(g=>removed.has(g))}}));
 r.groups.forEach(g=>{
   const off=removed.has(g),b=node("button","group"),text=node("span");
   b.type="button";b.setAttribute("aria-pressed",String(off));b.dataset.group=g;
   const n=c.refs.filter(x=>x[2]===g).length;
   text.append(node("strong","",g),node("small","",n+(n===1?" source card":" source cards")));
   b.append(text,node("b","",off?"Restore":"Exclude"));
   b.addEventListener("click",()=>{off?removed.delete(g):removed.add(g);render();[...root.children].find(el=>el.dataset.group===g)?.focus();});
   root.append(b);
 });
 const metrics=q("metrics");metrics.replaceChildren();
 for(const [number,label] of [[r.refs.length+" / "+c.refs.length,"source cards left"],[(r.groups.length-removed.size)+" / "+r.groups.length,"benchmark groups left"]]){
   const box=node("div","metric");box.append(node("strong","",number),node("span","",label));metrics.append(box);
 }
 const ds=q("dimensions");ds.replaceChildren();
 for(const d of r.dimensions){
   const row=node("div","dimension"),tone=d.after?"kept":d.before?"lost":"missing";
   row.append(node("span","",d.key),node("strong",tone,d.after?"Supported":d.before?"Support removed":"Not tested"));ds.append(row);
 }
 const holder=q("refs");const opened=new Set([...holder.querySelectorAll("details[open]")].map(a=>a.dataset.ref));holder.replaceChildren();
 for(const [id,title,group,dimensions,excerpt] of c.refs){
   const card=node("details","ref");card.dataset.ref=id;card.open=opened.has(id);
   card.setAttribute("aria-disabled",String(removed.has(group)));
   card.append(node("summary","",id+" · "+title),node("small","",group+(removed.has(group)?" · Excluded":" · Included")),node("p","",excerpt),node("small","", "Tests: "+dimensions.join(", ")));holder.append(card);
 }
}
select.addEventListener("change",()=>{index=Number(select.value);removed=new Set();q("refs").replaceChildren();render();});
q("reset").addEventListener("click",()=>{removed=new Set();render();q("groups").firstElementChild?.focus();});
q("export").addEventListener("click",()=>{
 const c=cases[index],r=projectCase(c,removed);
 const msg=["ClaimFrame • Review prototype","ILLUSTRATIVE DATA — NOT STUDY RESULTS","",c.claim,"", "Result: "+r.label,"Excluded benchmarks: "+([...removed].join(", ")||"None"),"",...r.dimensions.map(d=>d.key+": "+d.before+" before, "+d.after+" after"),"",...r.refs.map(x=>x[0]+" | "+x[1]+" | "+x[2]+" | "+x[4])].join("\n");
 const url=URL.createObjectURL(new Blob([msg],{type:"text/plain"})), a=node("a");
 a.href=url;a.download="claimframe-evidence-report.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
render();
