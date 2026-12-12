(function(root){"use strict";
const W=800,H=360,GROUND=290,RABBIT_X=128,WIDTH=36;
function make(level,total=3){return {level,total,x:0,y:0,vy:0,lives:3,gate:0,phase:"run",inv:0,obstacles:[],next:360,checkpoint:0,correct:0}}
function jump(s){if(s.phase==="run"&&s.y<=0.01){s.vy=620;return true}return false}
function tick(s,dt){if(s.phase!=="run")return;dt=Math.min(.04,Math.max(0,dt));const speed=175+(s.level-1)*25;const gateAt=(s.gate+1)*1000;
s.x+=speed*dt;s.inv=Math.max(0,s.inv-dt);s.y+=s.vy*dt;s.vy-=1450*dt;if(s.y<=0){s.y=0;s.vy=0}
while(s.next<s.x+W+100&&s.next<gateAt-175){s.obstacles.push({x:s.next,h:26+s.level*4+((Math.floor(s.next/70)+s.level)%3)*5});s.next+=325-(s.level-1)*22}
s.obstacles=s.obstacles.filter(o=>o.x>s.x-90);
for(const o of s.obstacles){let x=o.x-s.x+RABBIT_X;if(s.inv<=0&&x<RABBIT_X+WIDTH-5&&x+28>RABBIT_X+5&&s.y<o.h-3){s.lives--;s.inv=1.4;if(s.lives<=0){s.phase="lost";return}}}
if(s.x>=gateAt){s.x=gateAt;s.phase="question";s.y=0;s.vy=0}}
function answer(s,ok){if(s.phase!=="question")return false;if(!ok){s.lives--;if(s.lives<=0)s.phase="lost";return false}s.correct++;s.gate++;s.checkpoint=s.x;s.obstacles=[];s.next=s.x+350;s.inv=.7;s.phase=s.gate>=s.total?"won":"run";return true}
root.RabbitCore={W,H,GROUND,RABBIT_X,make,jump,tick,answer};
})(typeof window!=="undefined"?window:globalThis);