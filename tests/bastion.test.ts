import {test,expect} from "vitest";
import {beginStory} from "../src/sim/scenarios";
import {restore,save} from "../src/sim/save";
import {march} from "../src/sim/titans";
import {watchtower} from "../src/sim/registry/services";
import {sites} from "../src/sim/registry/projects";

const start=()=>beginStory("bastion");
test("shot paid exactly once and follows a target across a reload",()=>{
 const g=start(), city=g.towns[0], stone=city.stock[2];
 for(let i=0;i<12;i++) g.step();
 expect(city.stock[2]).toBe(stone-1);
 expect(g.titans[0].volley).toMatchObject({hit:18,damage:36});
 const other=restore(save(g));
 for(let i=0;i<6;i++){g.step();other.step()}
 expect(g.titans[0].hp).toBe(264);
 expect(city.stock[2]).toBe(stone-1);
 expect(save(g)===save(other)).toBe(true);
});
test("invalid damage, timing, source or wave rejected",()=>{
 const g=start();
 for(let i=0;i<12;i++)g.step();
 for(const change of [{hit:12},{hit:19},{x:-1},{y:512},{damage:53},{damage:-1}]){
  const data=JSON.parse(save(g));
  Object.assign(data.data.titans[0].volley, change);
  expect(()=>restore(JSON.stringify(data))).toThrow();
 }
 const raw=JSON.parse(save(g));
 raw.data.story.waves=3;
 expect(()=>restore(JSON.stringify(raw))).toThrow();
});
test("fort range, empty supply and ruins",()=>{
 const g=start(), c=g.towns[0], b=c.houses.find(v=>v.kind===watchtower)!;
 g.tick=12;
 g.titans[0].x=278;
 march(g);
 expect(g.titans[0].volley).toBeUndefined();
 b.kind=sites.fortress;
 b.hp=0;
 march(g);
 expect(g.titans[0].volley).toBeUndefined();
 b.hp=100;
 c.stock[2]=0;
 march(g);
 expect(g.titans[0].volley).toBeUndefined();
 c.stock[2]=1;
 march(g);
 expect(g.titans[0].volley?.damage).toBe(46);
});
test("three waves, no duplicate spawns on reload, no phantom victory",()=>{
 let g=start();
 for(const size of [1,1,2]){
  expect(g.titans.length).toBe(size);
  for(const t of [...g.titans])for(let i=0;i<3;i++)g.brush("Кара",t.x,t.y,1);
  for(let i=0;i<10;i++)g.step();
  g=restore(save(g));
  for(let i=0;i<80;i++)g.step();
 }
 expect(g.story?.done).toEqual([10,100,190]);
 expect(g.titans.length).toBe(0);
 expect(g.history.filter(a=>a.type===9)).toHaveLength(3);
});
test("a dead city cannot win by destroying the last titan",()=>{
 const g=start();
 g.brush("Смерть",250,250,20);
 for(let i=0;i<3;i++)g.brush("Кара",274,250,1);
 for(let i=0;i<100;i++)g.step();
 expect(g.story?.done).toEqual([-1,-1,-1]);
});

test.each([
  [6,36,true], [17,36,true], [18,36,false], [5,36,false], [6,37,false], [0,36,false],
] as const)("interception at %i ticks, %i health", (delay,hp,intercept)=>{
  const g=start();
  g.tick=60;
  const near=g.titans[0];
  near.x=252;
  const far={...near,x:266,hp,born:g.tick-44+delay};
  g.titans.push(far);
  march(g);
  expect(!!far.volley).toBe(intercept);
  expect(!!near.volley).toBe(!intercept);
});

test("stormwing does not overshoot a town axis at the map boundary",()=>{
  const g=start(),t=g.titans[0];
  Object.assign(g.towns[0],{x:0,y:240});
  Object.assign(t,{kind:1,x:1,y:250});
  g.tick=4;
  march(g);
  expect([t.x,t.y]).toEqual([0,248]);
});
