import {expect,test,vi} from "vitest";
import {beginStory} from "../src/sim/scenarios";
import {Camera} from "../src/render/camera";
import {SiegeCamera} from "../src/render/siegeCamera";
import {march,predictStrike,periods} from "../src/sim/titans";
import {save} from "../src/sim/save";

for(const [kind,spell] of ["Кольцо огня","Молния","Разлом"].entries()){
  for(const freeze of [0,39]) test("forecast "+spell+" frozen "+freeze,()=>{
    const g=beginStory("bastion"),t=g.titans[0];
    g.towns[0].stock[2]=0;
    Object.assign(t,{kind,frozen:freeze,x:271,y:251});
    const before=save(g),hit=predictStrike(g,t)!;
    expect(save(g)===before).toBe(true);
    expect(hit.left%periods[kind]).toBe(0);
    const cast=vi.spyOn(g,"brush").mockImplementation(()=>{});
    for(g.tick=1;g.tick<hit.left;g.tick++)march(g);
    expect(cast).not.toHaveBeenCalled();
    march(g);
    expect(cast).toHaveBeenCalledWith(spell,hit.u,hit.v,hit.radius);
  });
}
test("lethal volley prevents warning and attack",()=>{
  const g=beginStory("bastion"), t=g.titans[0];
  g.tick=40;
  t.hp=12;
  t.volley={hit:44,damage:12,x:250,y:250};
  expect(predictStrike(g,t)).toBeNull();
  g.tick=44; march(g);
  expect(g.titans).toHaveLength(0);
});
test.each([[360,740],[1440,900],[740,360]])("siege camera at %i x %i",(w,h)=>{
  const g=beginStory("bastion"),c=new Camera(g.w.c),s=new SiegeCamera();
  Object.assign(c,{w,h,x:246,y:252,z:4});
  s.toggle(c);
  expect(s.update(g,c,16,false)?.kind).toBe(0);
  for(const target of [g.towns[0],g.titans[0]]){
    const p=c.worldToScreen(target.x,target.y);
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(w);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(h);
  }
  g.brush("Буревестник",225,250,0);
  s.cycle(g);
  expect(s.update(g,c,16,true)?.kind).toBe(1);
  g.titans.pop();
  expect(s.update(g,c,16,true)?.kind).toBe(0);
  g.titans=[];
  expect(s.update(g,c,16,true)).toBeUndefined();
  s.toggle(c);
  expect(c).toMatchObject({x:246,y:252,z:4});
});
