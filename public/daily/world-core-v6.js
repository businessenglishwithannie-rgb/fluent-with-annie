(function(root){"use strict";
const shuffle=(a,r=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function deck(words,all,level,missed={},r=Math.random){let ordered=[...words].sort((a,b)=>a.en.localeCompare(b.en));let weak=shuffle(ordered.filter(w=>missed[w.id]?.known===false),r);let start=((level-1)*5)%ordered.length;let rotated=ordered.slice(start).concat(ordered.slice(0,start));let picked=[...new Map([...weak.slice(0,2),...rotated].map(w=>[w.id,w])).values()].slice(0,5);
return picked.map(w=>{let wrong=[...new Set(shuffle(words.filter(x=>x.vi!==w.vi),r).map(x=>x.vi))];if(wrong.length<2)wrong=[...new Set([...wrong,...shuffle(all.filter(x=>x.vi!==w.vi),r).map(x=>x.vi)])];return {w,options:shuffle([w.vi,...wrong.slice(0,2)],r)}})}
function make(type,level,questions){return {type,level,questions,pos:0,hp:3,correct:0,combo:0,phase:"play",boss:questions.length,player:{x:0,y:0},letters:"",used:[],air:100}}
function answer(s,ok){if(s.phase!=="play")return false;if(ok){s.correct++;s.combo++;s.boss--;s.phase="right"}else{s.hp=Math.max(0,s.hp-1);s.combo=0;s.phase=s.hp?"wrong":"lost"}return true}
function next(s){if(s.phase==="wrong"){s.phase="play";return}if(s.phase!=="right")return;s.pos++;s.phase=s.pos===s.questions.length?"won":"play";s.letters="";s.used=[]}
const maps=[[".......","..#.#..","..#.#..","..#.#..","..#.#..",".......","......."],[".......",".#.#.#.",".#.#.#.",".#.#.#.",".#.#.#.",".......","......."],[".......","..###..",".......",".#.#.#.",".......",".#.#.#.","......."]];
function maze(level){return maps[(level-1)%maps.length].map(x=>x.split(""))}
function step(grid,p,dx,dy){let x=p.x+dx,y=p.y+dy;if(grid[y]?.[x]!==".")return false;p.x=x;p.y=y;return true}
function letters(word,r=Math.random){let target=word.toLowerCase().replace(/[^a-z]/g,"");let bank=shuffle([...target,..."aeirst".slice(0,Math.min(3,Math.max(1,8-target.length)))],r);return {target,bank}}
root.WorldCore={shuffle,deck,make,answer,next,maze,step,letters};
})(typeof window!=="undefined"?window:globalThis);