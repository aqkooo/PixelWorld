import type { Game } from "../sim/game";
import { strikeDelay, type Titan } from "../sim/titans";
import type { Camera } from "./camera";

export class SiegeCamera {
  private original?: {x:number;y:number;z:number};
  private subject?: Titan;
  get active() { return !!this.original; }

  stop(c:Camera, restore=false) {
    if(restore && this.original) {
      Object.assign(c,this.original);
      c.z=Math.max(c.min,c.z);
      c.pan(0,0);
    }
    this.original=undefined;
    this.subject=undefined;
  }

  toggle(c:Camera) {
    if(this.active) this.stop(c,true);
    else this.original={x:c.x,y:c.y,z:c.z};
  }

  cycle(g:Game) {
    if(this.active && g.titans.length)
      this.subject=g.titans[(g.titans.indexOf(this.subject!)+1)%g.titans.length];
  }

  update(g:Game,c:Camera,ms:number,motion:boolean) {
    if(!this.active) return;
    if(!this.subject || !g.titans.includes(this.subject)){
      this.subject=g.titans.reduce<Titan|undefined>((best,t)=>
        !best || Math.hypot(c.x-t.x,c.y-t.y)<Math.hypot(c.x-best.x,c.y-best.y)?t:best,undefined);
    }
    const t=this.subject;
    if(!t) return;
    const goal=g.towns[g.nearest(t)];
    const target=goal && Math.hypot(t.x-goal.x,t.y-goal.y)<=45?goal:t;
    const z=Math.max(c.min,Math.min(15,c.w/(Math.abs(target.x-t.x)+30),
      Math.max(100,c.h-175)/(Math.abs(target.y-t.y)+36)));
    const mix=motion ? 1-Math.exp(-Math.max(0,ms)/130) : 1;
    c.x+=((target.x+t.x+1)/2-c.x)*mix;
    c.y+=((target.y+t.y+1)/2-c.y)*mix;
    c.z+=(z-c.z)*mix;
    c.pan(0,0);
    return {kind:t.kind,hp:t.hp,left:strikeDelay(g,t) ?? 0,
      ice:Math.max(0,t.frozen-g.tick),index:g.titans.indexOf(t)+1};
  }
}
