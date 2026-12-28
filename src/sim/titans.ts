import {glory} from "./heroes"
import {reservedStone} from "./projects";
import {has} from "./community"
import {watchtower} from "./registry/services"
import {sites} from "./registry/projects"
import {knows} from "./registry/discoveries"
import type {Game} from "./game"
import {water} from "./registry/materials"
import {cast} from "./disasters"
import {hash} from "./math/rng"
export type Titan={x:number;y:number;kind:number;hp:number;born:number;frozen:number; hide?:number; volley?: {x:number;y:number;hit:number;damage:number}}
const beasts=["Горнило","Буревестник","Камнеглот"]
const spells=new Set(["Горнило","Буревестник","Камнеглот","Кара","Кольцо огня","Ледяная печать","Звездопад","Пепельный ливень","Рой","Смерть","Возрождение","Фонтан","Остров","Кратер","Молниевод"])
function fallen(g:Game,defended=false){
 g.titans=g.titans.filter(t=>{
   if(t.hp>0)return true
   g.fx(t.x,t.y,0)
   g.log(t,6,"Повержен · "+beasts[t.kind])
   g.w.write(t.x,t.y,13)
   const near=defended?g.nearest(t):-1
   if(near>=0)glory(g,near,t,4)
   return false
 })
}
// Titans harden with the world they are called into. A handful of villages
// meets the beast of old; a continent of watchtowers needs more salvos, so it
// still reaches the walls. Divine powers ignore the hide.
export const toughness=(g:Game)=>{
 let people=0
 for(const t of g.towns)people+=t.pop
 return Math.min(4,1+Math.floor(people/250)/4)
}
export function invoke(g:Game,name:string,x:number,y:number,r:number){
 if(!spells.has(name)) return false
 const kind=beasts.indexOf(name),{w,p,tick}=g
 if(kind>=0){
   if(g.titans.length<12){
     g.titans.push({x,y,kind,hp:300,born:tick,frozen:0,hide:toughness(g)})
     g.log({x,y},3,name)
     g.fx(x,y,2)
   }
   return true
 }
 if(name==="Кара"||name==="Ледяная печать"){
   for(const t of g.titans)if(Math.hypot(x-t.x,y-t.y)<=r){
     if(name==="Кара")t.hp-=100
     else t.frozen=tick+100
   }
   fallen(g)
   g.fx(x,y,2)
   if(name==="Кара")return true
 }
 if(name==="Смерть"){p.near(x,y,r,i=>g.death(i));g.fx(x,y,0);return true}
 if(name==="Возрождение")g.brush("Исцеление",x,y,r)
 if(name==="Звездопад"||name==="Рой"){
   const stars=name==="Звездопад",n=stars?3:8
   if(stars && g.hazards.length>45)return true
   for(let i=0;i<n;i++){
     const a=i*2*Math.PI/n
     const u=Math.min(w.c.width-1,Math.max(0,x+Math.round(Math.sin(a)*r)))
     const v=Math.min(w.c.height-1,Math.max(0,y-Math.round(Math.cos(a)*r)))
     if(stars)cast(g,4,u,v,0)
     else g.brush("Пчёлы",u,v,0)
   }
   return true
 }
 if(name==="Молниевод"){
   for(let i=0;i<5;i++)g.brush("Молния",x+Math.round(i*r/4),y,1)
   return true
 }
 for(let v=Math.max(0,y-r);v<=Math.min(w.c.height-1,y+r);v++)
 for(let u=Math.max(0,x-r);u<=Math.min(w.c.width-1,x+r);u++){
   const d=Math.hypot(u-x,v-y)
   if(d>r)continue
   const m=w.read(u,v)
   switch(name){
     case "Кольцо огня":if(d>r-1.4&&!water(m))w.write(u,v,9);break
     case "Ледяная печать":if(water(m))w.write(u,v,23);break
     case "Пепельный ливень":if([4,5,9,14,15,25].includes(m))w.write(u,v,10);break
     case "Возрождение":if([9,10,20].includes(m))w.write(u,v,4);break
     case "Фонтан":w.write(u,v,d===0?18:2);break
     case "Кратер":w.write(u,v,d>r*.8?6:8,Math.floor(45+125*d/Math.max(1,r)));break
     case "Остров":w.write(u,v,d>r*.78?3:d<r*.47?5:4);break
   }
 }
 return true
}
export const flight = 6;

// A garrison has one salvo per round. Reserve targets before the next
// town aims so two towers can cover a wave without wasting ammunition.
function defend(g: Game) {
  for (const t of g.titans) {
    if (!t.volley || t.volley.hit > g.tick) continue;
    t.hp -= t.volley.damage;
    delete t.volley;
    g.fx(t.x,t.y,1);
  }
  fallen(g,true);
  if (g.tick % 12 || !g.titans.length) return;
  for (const city of g.towns) {
    if (!city.pop || city.stock[2] <= reservedStone(g, city)) continue;
    const fort = has(city, sites.fortress);
    if (!fort && !has(city, watchtower)) continue;
    const crew = Math.min(city.soldiers, city.pop, 6);
    const armour = knows(g.nations[city.nation], "armour") && has(city,6);
    const salvo = 12 + 4*crew + (fort ? 10 : 0) + (armour ? 6 : 0);
    const range = (fort ? 32 : 24) ** 2;
    let best: Titan | undefined, damage = 0;
    let bestDistance = Infinity, bestDeadline = Infinity;
    for (const target of g.titans) {
      const d = (target.x-city.x)**2 + (target.y-city.y)**2;
      if (target.volley || d > range) continue;
      // A shot lands before movement on its hit tick. Interrupt a lethal
      // threat now if waiting for the next salvo would be too late.
      const hit = Math.ceil(salvo / (target.hide ?? 1));
      const age = g.tick - target.born;
      const dueNow = target.frozen <= g.tick && age % periods[target.kind] === 0;
      const delay = dueNow ? 0 : strikeDelay(g, target)!;
      const deadline = target.hp <= hit && delay >= flight && delay < flight + 12
        ? delay : Infinity;
      if (deadline > bestDeadline || (deadline === bestDeadline && d >= bestDistance)) continue;
      best = target;
      damage = hit;
      bestDeadline = deadline;
      bestDistance = d;
    }
    if (!best) continue;
    city.stock[2]--;
    best.volley = {x:city.x,y:city.y,hit:g.tick+flight,damage};
  }
}

export const periods = [44,32,56] as const;

// Both the forecast and the simulation use this single movement rule.
function move(g:Game,t:Titan,age:number){
  const goal=g.towns[g.nearest(t)]
  const h=hash(t.born,Math.floor(age/64),g.w.c.seed+t.kind)
  const dx=goal?Math.sign(goal.x-t.x):(h%3)-1
  const dy=goal?Math.sign(goal.y-t.y):((h>>>4)%3)-1
  const speed=t.kind===1&&goal&&Math.hypot(goal.x-t.x,goal.y-t.y)>4?2:1
  const x=goal ? t.x+dx*Math.min(speed,Math.abs(goal.x-t.x)) : t.x+dx
  const y=goal ? t.y+dy*Math.min(speed,Math.abs(goal.y-t.y)) : t.y+dy
  if(g.w.inside(x,y)){t.x=x;t.y=y}
  return goal
}
function impact(t:Titan,goal?:{x:number;y:number}){
  const reach=(d:number)=>Math.max(-8,Math.min(8,d))
  return {
    u:t.kind===1&&goal?t.x+reach(goal.x-t.x):t.x,
    v:t.kind===1&&goal?t.y+reach(goal.y-t.y):t.y,
    radius:t.kind===0?7:4
  }
}
// Assumes no further player actions, casualties or changes of settlement.
export function strikeDelay(g:Game,t:Titan){
  const period=periods[t.kind], age=g.tick-t.born
  const first=Math.max(age+1,t.frozen-t.born)
  const due=Math.ceil(first/period)*period
  if(t.volley && t.volley.damage>=t.hp && t.volley.hit<=t.born+due) return null
  return due-age
}
export function predictStrike(g:Game,t:Titan){
  const left=strikeDelay(g,t)
  if(left===null)return null
  const age=g.tick-t.born, first=Math.max(age+1,t.frozen-t.born), due=age+left
  const ghost={...t}
  let goal
  for(let a=Math.ceil(first/4)*4;a<=due;a+=4) goal=move(g,ghost,a)
  return {...impact(ghost,goal),left:due-age}
}

export function march(g:Game){
 defend(g)
 for(const t of g.titans){
   const age=g.tick-t.born
   if(t.frozen>g.tick || age%4)continue
   const goal=move(g,t,age)
   if(age%periods[t.kind])continue
   const {kind}=t
   const {u,v,radius}=impact(t,goal)
   g.brush(["Кольцо огня","Молния","Разлом"][kind],u,v,radius)
   g.fx(u,v,kind===1?2:0)
   g.p.near(u,v,radius,i=>{
     if(g.p.hp[i]<=45)g.death(i)
     else g.p.hp[i]-=45
   })
 }
}