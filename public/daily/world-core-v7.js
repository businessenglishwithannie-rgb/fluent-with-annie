(function(root){"use strict";
const shuffle=(a,r=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function deck(words,all,level,selected,r=Math.random){return selected.map(w=>{let candidates=words.filter(x=>x.vi!==w.vi);if(level>=3){const same=all.filter(x=>x.vi!==w.vi&&x.pos&&x.pos===w.pos&&x.level===w.level);candidates=[...same,...candidates]}let wrong=[...new Set(shuffle(candidates,r).map(x=>x.vi))];if(wrong.length<2)wrong=[...new Set([...wrong,...shuffle(all.filter(x=>x.vi!==w.vi),r).map(x=>x.vi)])];return {w,options:shuffle([w.vi,...wrong.slice(0,2)],r)}})}
function make(type,level,questions){return {type,level,questions,pos:0,hp:3,correct:0,combo:0,phase:"play",boss:questions.length,player:{x:0,y:0},letters:"",used:[],air:100}}
function answer(s,ok){if(s.phase!=="play")return false;if(ok){s.correct++;s.combo++;s.boss--;s.phase="right"}else{s.hp=Math.max(0,s.hp-1);s.combo=0;s.phase=s.hp?"wrong":"lost"}return true}
function next(s){if(s.phase==="wrong"){s.phase="play";return}if(s.phase!=="right")return;s.pos++;s.phase=s.pos===s.questions.length?"won":"play";s.letters="";s.used=[]}
const maps=[[".......",".......",".......",".......",".......",".......","......."],[".......","..#.#..","..#.#..","..#.#..","..#.#..",".......","......."],[".......",".#.#.#.",".#.#.#.",".#.#.#.",".#.#.#.",".......","......."],[".......",".###.#.",".....#.",".###.#.","...#...","##...#.","......."],[".......",".#####.",".......",".#####.", ".......",".#####.","......."]];
function maze(level){return maps[(level-1)%maps.length].map(x=>x.split(""))}
function step(grid,p,dx,dy){let x=p.x+dx,y=p.y+dy;if(grid[y]?.[x]!==".")return false;p.x=x;p.y=y;return true}
function letters(word,r=Math.random,level=1){let target=word.toLowerCase().replace(/[^a-z]/g,"");let bank=shuffle([...target,..."aeirst".slice(0,Math.min(6,level+1))],r);return {target,bank}}
root.WorldCore={shuffle,deck,make,answer,next,maze,step,letters};
})(typeof window!=="undefined"?window:globalThis);