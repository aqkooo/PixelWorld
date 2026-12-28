import {test,expect} from "vitest"
import {Game} from "../src/sim/game"
import {templates,samplePixel} from "../src/sim/world/world"
import {restore,save} from "../src/sim/save"
import {beginStory} from "../src/sim/scenarios"
import {tools} from "../src/sim/registry/tools"
const game=()=>new Game({width:512,height:512,template:4,seed:123})
test.each(templates)("generation: %s",name=>{
 for(const size of [512,10000]){
 const c={width:size,height:size,template:templates.indexOf(name),seed:222}
 for(const x of [0,255,256,size/2,size-1])for(const y of [0,size/2,size-1]){
 const a=samplePixel(c,x,y)
 expect(a).toEqual(samplePixel(c,x,y))
 expect(a.m).toBeGreaterThanOrEqual(0)
 expect(a.m).toBeLessThan(29)
 }
 }
})
test.each(tools.Титаны.slice(0,3))("march, attack, reload and slay %s",name=>{
 const g=game()
 g.found(140,140,10)
 g.brush(name,120,120,0)
 for(let i=0;i<30;i++)g.step()
 expect(g.titans[0].x).toBeGreaterThan(120)
 const b=restore(save(g))
 for(let i=0;i<30;i++){g.step();b.step()}
 expect(save(b)===save(g)).toBe(true)
 const {x,y}=g.titans[0]
 g.brush("Ледяная печать",x,y,4)
 for(let i=0;i<50;i++)g.step()
 expect(g.titans[0]).toMatchObject({x,y})
 for(let i=0;i<3;i++)g.brush("Кара",x,y,4)
 expect(g.titans).toHaveLength(0)
 expect(g.w.read(x,y)).toBe(13)
})
test("reap once and reload empty village",()=>{
 const g=game()
 g.found(140,140,12)
 for(let i=0;i<2;i++)g.brush("Смерть",140,140,16)
 expect(g.p.hp.some(Boolean)).toBe(false)
 expect(restore(save(g)).towns[0].pop).toBe(0)
})
test("atomic blast kills frozen titan",()=>{
 const g=game()
 for(const n of ["Горнило","Ледяная печать","Царь-бомба"])g.brush(n,120,120,5)
 for(let i=0;i<70;i++)g.step()
 expect(g.titans).toHaveLength(0)
})
test("terrain powers affect the rim and centre independently",()=>{
 const g=game()
 const apply=(name:string)=>g.brush(name,100,100,8)
 apply("Остров")
 expect([g.w.read(100,100),g.w.read(108,100)]).toEqual([5,3])
 apply("Кольцо огня")
 expect([g.w.read(100,100),g.w.read(108,100)]).toEqual([5,9])
 apply("Пепельный ливень")
 expect(g.w.read(108,100)).toBe(10)
 apply("Возрождение")
 expect(g.w.read(108,100)).toBe(4)
 apply("Фонтан")
 expect(g.w.read(101,100)).toBe(2)
 apply("Ледяная печать")
 expect(g.w.read(101,100)).toBe(23)
 apply("Кратер")
 expect(g.w.read(108,100)).toBe(6)
 apply("Молниевод")
 expect(g.effects.filter(e=>e.id===2)).toHaveLength(6)
})
test("invalid titan saves are rejected and old saves still load",()=>{
 const g=game()
 const old=JSON.parse(save(g))
 delete old.data.titans
 expect(restore(JSON.stringify(old)).titans).toEqual([])
 for(let i=0;i<15;i++)g.brush("Горнило",i,i,0)
 expect(g.titans.length).toBe(12)
 g.titans[0].kind=3
 expect(()=>restore(save(g))).toThrow()
})
test("new brushes at map edge",()=>{
 const g=game()
 for(const n of ["Остров","Кольцо огня","Пепельный ливень","Возрождение","Фонтан","Ледяная печать","Кратер","Молниевод","Рой","Звездопад"])g.brush(n,0,0,12)
 expect(g.animals.length).toBe(8)
 expect(g.hazards.length).toBe(3)
 expect(()=>restore(save(g))).not.toThrow()
})
test("titans called into a crowded world shrug off part of each salvo",()=>{
 const g=beginStory("bastion"), t=g.titans[0]
 t.hide=4
 for(let i=0;i<12;i++)g.step()
 expect(t.volley?.damage).toBe(9)
 const other=restore(save(g))
 expect(other.titans[0].hide).toBe(4)
 for(const hide of [0,.5,5,"2",null]){
  const raw=JSON.parse(save(g))
  raw.data.titans[0].hide=hide
  expect(()=>restore(JSON.stringify(raw))).toThrow()
 }
})
