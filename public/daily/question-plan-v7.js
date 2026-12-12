(function(root){"use strict";
const rank={A1:1,A2:2,B1:3,B2:4,C1:5};
const counts=[3,4,5,6,7];
const size=n=>counts[Math.min(4,Math.max(0,n-1))];
const band=n=>["A1","A2","B1","B2","C1"][Math.min(4,Math.max(0,n-1))];
const clean=w=>String(w.en||"").toLowerCase().replace(/[^a-z]/g,"");
const difficulty=w=>((rank[w.level]||3)*100)+Math.min(60,clean(w).length*3)+(String(w.en).split(/\s+/).length-1)*5;
const order=(a,b)=>difficulty(a)-difficulty(b)||String(a.en).localeCompare(String(b.en))||String(a.id).localeCompare(String(b.id));
function allocate(vocab,g,route,topic,level){
 g.questionRoutes=g.questionRoutes||{};let stages=g.questionRoutes[route]||(g.questionRoutes[route]={});
 const byId=new Map(vocab.map(w=>[w.id,w]));
 if(Array.isArray(stages[level]))return {words:stages[level].map(id=>byId.get(id)).filter(Boolean),replay:true,added:0};
 const used=new Set(Object.values(g.questionRoutes).flatMap(x=>Object.values(x||{}).filter(Array.isArray).flat()));
 const free=vocab.filter(w=>!used.has(w.id)&&clean(w));
 const target=topic.startsWith("core-")?topic.slice(5):band(level);
 const subject=free.filter(w=>w.cat===topic).sort(order);
 // Each stage draws from an increasingly difficult quantile of the chosen group.
 // Keep a floor based on earlier stages, where feasible; avoid consuming all of a short specialty at the start.
 const previous=Object.entries(stages).filter(([n])=>+n<level).flatMap(([,ids])=>ids.map(id=>byId.get(id)).filter(Boolean));
 const floor=previous.length?Math.max(...previous.map(difficulty)):0;
 const takeCount=size(level);
 const quota=topic.startsWith("core-")?takeCount:Math.min(takeCount,Math.ceil(subject.length/Math.max(1,6-level)));
 const harder=subject.filter(w=>difficulty(w)>=floor);
 let chosen=(harder.length>=quota?harder:subject).slice(0,quota);
 let ids=new Set(chosen.map(w=>w.id));
 const fallback=free.filter(w=>!ids.has(w.id)&&w.cat==="core-"+target).sort(order);
 const near=fallback.filter(w=>difficulty(w)>=floor);
 const extra=(near.length>=takeCount-chosen.length?near:fallback).slice(0,takeCount-chosen.length);
 chosen.push(...extra);ids=new Set(chosen.map(w=>w.id));
 if(chosen.length<takeCount){
 const others=free.filter(w=>!ids.has(w.id)).sort((a,b)=>Math.abs((rank[a.level]||3)-(rank[target]||3))-Math.abs((rank[b.level]||3)-(rank[target]||3))||order(a,b));
 chosen.push(...others.slice(0,takeCount-chosen.length));
 }
 chosen.sort(order);if(chosen.length)stages[level]=chosen.map(w=>w.id);
 return {words:chosen,replay:false,added:chosen.filter(w=>w.cat!==topic).length};
}
root.AnnieQuestionPlan={allocate,size,difficulty,band};
})(typeof window!=="undefined"?window:globalThis);