import { periods, predictStrike } from "../sim/titans";
import { flight } from "../sim/titans";
import type {Game} from "../sim/game"
import type {Camera} from "./camera"
import {bitmap,type Context} from "./pixel"
const sprites=[
["..r...........r..","..gr..rr.rr..rg..","..ogrrooroor rgo..".replace(" ",""),"...roodddd door...".replace(" ",""),"....dggddggd....","..rdoddddddodr..",".rooddggggddoor.","rododddggdddodor","rgddrodggdorddgr","dd..drog gord..dd".replace(" ",""),"....odrrrrdo....","...rodd..ddor...","...ggdd..ddgg..."],
["c..............c","bc.....cc.....cb","cbc...cbbc...cbc",".cbc..dggd..cbc.",".bbbcdbbbbdcbbb.","..cbbbwwwwbbbc..","..bbdcbbbbcdbb..","..bd..cbbc..db..",".d....dbbd....d.",".....gb..bg.....","......c..c......",".....c....c....."],
["......nnn.......","....nwsssn.n....","...nssnnssnsn...","..nsddssddssn...",".nssvvd dvvsnsn..".replace(" ",""),"nsnssddddssnsnsn","nsdsdwwwwdsnsdsn","ssdsddddddsssdss","nddsdwwwwdsndddn","dd..snvvvns...dd","...nsdddddsn....","..nsssd..dsssn..","..ddddd..ddddd.."]]
const ink:Record<string,string>={r:"#ed4026",o:"#ff8a23",g:"#ffe953",d:"#271935",b:"#3274c7",c:"#6afaff",w:"#f9fff2",n:"#c7ac8e",s:"#736073",v:"#a1f545"}
function body(kind:number,beat:number){
 return bitmap("titan."+kind+"."+beat,22,21,p=>{
   for(const outline of [true,false])sprites[kind].forEach((row,y)=>[...row].forEach((ch,x)=>{
    if(ch===".")return
    const edge=x<4||x>=12
    const lift=kind===1&&edge?beat*2:y>10&&((x<8)===(beat===1))?1:0
    p.box(x+(outline?2:3),y+3+lift-(outline?1:0),outline?3:1,outline?3:1,outline?"#170f23":ink[ch])
   }))
 })
}
export const titanScale=(z:number)=>Math.max(2,Math.min(8,Math.round(z*.57)))
export function drawTitans(ctx:Context,g:Game,c:Camera,motion:boolean){
 for(const t of g.titans){
   const a=c.worldToScreen(t.x+.5,t.y+.5),x=Math.round(a.x),y=Math.round(a.y)
   const s=titanScale(c.z)
   if(t.volley){
     const origin=c.worldToScreen(t.volley.x+.5,t.volley.y+.5)
     const f=1-(t.volley.hit-g.tick)/flight
     const size=Math.max(2,Math.min(6,Math.round(c.z*.45)))
     ctx.save()
     for(let i=4;i>=0;i--){
       const u=Math.max(0,f-i*.045)
       const px=origin.x+(x-origin.x)*u
       const py=origin.y+(y-origin.y-8*s)*u-4*u*(1-u)*Math.min(65,5*c.z)
       ctx.fillStyle=i>1?"#ef7334":i?"#ffd44d":"#fff9cf"
       ctx.globalAlpha=1-i*.18
       ctx.fillRect(Math.round(px),Math.round(py),size,size)
     }
     ctx.restore()
   }
   if(x< -14*s||y< -8*s||x>c.w+14*s||y>c.h+25*s)continue
   const age=g.tick-t.born,ice=t.frozen>g.tick,beat=motion&&!ice?(age>>2)%2:0
   const top=y-(t.kind===1?20:17)*s,period=periods[t.kind],charge=(age%period)/period
   ctx.save()
   ctx.imageSmoothingEnabled=false
   ctx.fillStyle="#27102188"
   ctx.beginPath();ctx.ellipse(x,y,8*s,2*s,0,0,Math.PI*2);ctx.fill()
   if(!ice && charge>.6){
    ctx.strokeStyle=["#ff8b29","#62faff","#bdff51"][t.kind]
    ctx.lineWidth=2
    const hit=predictStrike(g,t)
    if(hit){
      const centre=c.worldToScreen(hit.u+.5,hit.v+.5)
      const r=Math.max(4,hit.radius*c.z)
      ctx.save()
      ctx.setLineDash([5,4])
      ctx.beginPath();ctx.arc(centre.x,centre.y,r,0,Math.PI*2);ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath();ctx.arc(centre.x,centre.y,r+3,-Math.PI/2,Math.PI*2*charge-Math.PI/2);ctx.stroke()
      ctx.restore()
    }
   }
   const hue=ice?"#9afaff":["#ff862a","#56eeff","#b8ff57"][t.kind]
   if(motion&&!ice){
    ctx.fillStyle=hue
    for(let i=0;i<12;i++){
      const f=(age+17*i)%24/24
      ctx.globalAlpha=1-f
      ctx.fillRect(Math.round(x+Math.sin(i*13+f)*9*s),Math.round(y-f*14*s),Math.ceil(s*.45),Math.ceil(s*.7))
    }
    ctx.globalAlpha=1
   }
   ctx.shadowColor=hue
   ctx.shadowBlur=ice?12:Math.round(3+charge*8)
   ctx.drawImage(body(t.kind,beat),x-11*s,top,22*s,21*s)
   ctx.shadowBlur=0
   ctx.fillStyle="#261327";ctx.fillRect(x-8*s-1,top-4,16*s+2,6)
   ctx.fillStyle=ice?"#62edff":"#ff5841";ctx.fillRect(x-8*s,top-3,Math.ceil(16*s*t.hp/300),4)
   ctx.restore()
 }
}