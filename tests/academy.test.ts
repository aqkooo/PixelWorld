import { test, expect } from "vitest";
import { beginStory } from "../src/sim/scenarios";
import { discoveries, knows, researchSteps } from "../src/sim/registry/discoveries";
import { research, study, validAcademy, inherit } from "../src/sim/discoveries";
import { save, restore } from "../src/sim/save";
import { advance, develop } from "../src/sim/industry";
import { arrival, travelSpeed } from "../src/sim/exchange";

test("all 34 choices replace only their own era after full research", () => {
  const g = beginStory("spark"), n = g.nations[0];
  expect(research(g,0,"frames")).toBe(false);
  expect(research(g,0,"unknown")).toBe(false);
  expect(research(g,0,false)).toBe(true);
  expect(new Set(discoveries.flat().map(x=>x.id)).size).toBe(34);
  for (const [age,pair] of discoveries.entries()) {
    n.knowledge = age*100;
    for (const item of pair) {
      const previous = n.academy!.learned[age];
      expect(research(g,0,item.id)).toBe(true);
      for(let i=1;i<researchSteps(age);i++) study(g,g.towns[0]);
      expect(n.academy!.learned[age]).toBe(previous);
      study(g,g.towns[0]);
      expect(knows(n,item.id)).toBe(true);
      expect(validAcademy(n)).toBe(true);
      expect(research(g,0,item.id)).toBe(false);
    }
  }
  expect(restore(save(g)).nations[0].academy).toEqual(n.academy);
});

test("one research tick per country and freeze, reload, cancel, secession",()=>{
  const g=beginStory("spark"), n=g.nations[0];
  g.found(274,250,8);
  expect(g.towns.length).toBe(2);
  g.towns[1].nation=0;
  advance(g);
  expect(n.academy!.work).toBe(1);
  g.laws.research=false;
  advance(g);
  expect(n.academy!.work).toBe(1);
  const child=inherit(n.academy)!;
  expect(child.current).toBeNull();
  expect(child.learned).not.toBe(n.academy!.learned);
  const copy=restore(save(g));
  expect(copy.nations[0].academy).toEqual(n.academy);
  expect(research(copy,0,"cancel")).toBe(true);
  expect(copy.nations[0].academy!.auto).toBe(false);
});

test("old saves still work, reject illegal or inconsistent research",()=>{
  const g=beginStory("hearths");
  expect(restore(save(g)).nations[0].academy).toBeUndefined();
  const raw=JSON.parse(save(beginStory("spark")));
  const a=raw.data.nations[0].academy;
  for(const bad of [null,{work:-1},{work:1},{auto:1},{current:"frames"},{current:"flint",work:4},{learned:["flint"]}]){
    raw.data.nations[0].academy=bad && {...a,...bad};
    expect(()=>restore(JSON.stringify(raw))).toThrow();
  }
});

test("research bonuses use the carrier's nation and mode",()=>{
  const g=beginStory("spark"), t=g.towns[0], n=g.nations[0];
  n.knowledge=1600;
  for(const [mode,age,bonus] of [[1,8,2],[2,10,3],[3,11,5]]){
    const base=travelSpeed(g,t,mode,true);
    n.academy!.learned[age]=discoveries[age][mode===3?0:1].id;
    expect(travelSpeed(g,t,mode,true)).toBe(base+bonus);
  }
});

test("sea charts change the camp deadline estimate and only boost marine caravans",()=>{
  const g=beginStory("spark"), t=g.towns[0], n=g.nations[0];
  n.knowledge=600;
  const land=arrival(g,t,0,24);
  n.academy!.learned[6]="compass";
  expect(arrival(g,t,0,24)).toBe(land);
  expect(travelSpeed(g,t,0,false,true)).toBe(1);
  expect(travelSpeed(g,t,0,true,true)).toBe(4);
  expect(arrival(g,t,0,24,true)).toBe(21);
});

test("AI farm and maintenance give distinct, non-stacking outcomes",()=>{
  const g=beginStory("spark"), t=g.towns[0], n=g.nations[0];
  n.knowledge=1600;
  t.stock[1]=0;
  t.economy.coal=10;
  t.economy.chips=10;
  for(const kind of [12,19]) t.houses.push({x:t.x,y:t.y,kind,level:1,hp:90});
  t.houses[0].hp=43;
  const food=t.stock[0];
  n.academy!.learned[16]="precision";
  develop(g,t);
  expect(t.economy.ai).toBe(1);
  expect(t.stock[0]-food).toBe(10);
  expect(t.houses[0].hp).toBe(43);
  n.academy!.learned[16]="maintenance";
  develop(g,t);
  expect(t.stock[0]-food).toBe(14);
  expect(t.houses[0].hp).toBe(49);
  expect(t.houses[1].hp).toBe(90);
});
