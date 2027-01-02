import { knows } from "./registry/discoveries";
import { study } from "./discoveries";
import type { Game, Town } from "./game";
import {
  era,
  facilities,
  lastEra,
  government,
  storageCapacity,
} from "./registry/eras";
import { clamp } from "./world/world";
import { buildSite, accessRoad } from "./world/settlements";
import { has } from "./community";
import { clinic, school, park } from "./registry/services";
import { adultAge } from "./entities/people";
import { sites } from "./registry/projects";
import { reservedStone, support } from "./projects";
import { darkness } from "./solar";
import { races } from "./registry/races";
import { faithOf } from "./faith";
import { temple } from "./registry/faith";
import { climate } from "./climate";
export function develop(g: Game, t: Town) {
  const n = g.nations[t.nation],
    s = t.stock,
    e = t.economy,
    age = era(n.knowledge);
  const tech = (key: import("./registry/discoveries").Discovery) => Number(knows(n, key));
  const funded = n.gold > 0 || age < 4;
  if (n.policy && funded && age >= 4) n.gold--;
  const production = n.policy === 2 && funded,
    green = n.policy === 3 && funded,
    science = n.policy === 1 && funded,
    care = n.policy === 4 && funded;
  const plants = new Set(
    t.houses
      .filter(
        (b) =>
          b.kind >= 11 &&
          b.kind < 11 + facilities.length &&
          b.hp > 0 &&
          g.walk(b.x, b.y),
      )
      .map((b) => b.kind - 11),
  );
  const works = (i: number) => age >= 8 + i && plants.has(i);
  const reserve = reservedStone(g, t);
  if (age >= 8 && s[1] >= 3 && s[2] >= 2 + reserve) {
    const missing = facilities.findIndex(
      (_, i) => age >= 8 + i && !plants.has(i),
    );
    if (missing >= 0) {
      const kind = 11 + missing,
        site = buildSite(g, t, kind);
      if (site) {
        t.houses.push({ ...site, kind, hp: 100, level: 1 });
        accessRoad(g, t, site, age);
        s[1] -= 3;
        s[2] -= 2;
        plants.add(missing);
      }
    }
  }
  const labor = Math.min(6, Math.ceil(t.pop / 10));
  const wind = has(t, sites.wind);
  const solar = works(7);
  e.solar = e.thermal = 0;
  e.wind = wind ? 8 : 0;
  if (solar) {
    const sun = 1 - darkness(g.w.c, g.tick, t.x + 0.5, t.y + 0.5);
    const sky = climate(g.w, g.tick, g.laws, g.fronts, t.x, t.y).sky;
    const transmission = sky === 4 || sky === 5 ? 0.24 : sky === 1 || sky === 3 ? 0.55 : 1;
    e.solar = Math.round((green ? 22 : 15) * sun * transmission);
  } else e.battery = 0;
  e.power = e.solar + e.wind;
  // The battery belongs to the solar facility. Serve local loads first,
  // then draw the reserve and only then start the thermal plant.
  if (e.power < 12 && e.battery) {
    const discharge = Math.min(12 - e.power, e.battery);
    e.battery -= discharge;
    e.power += discharge;
  }
  if (age >= 8) e.coal = Math.min(100, e.coal + labor + (production ? 3 : 0));
  if (works(2)) e.oil = Math.min(100, e.oil + labor + tech("refining"));
  const coalCost = 2 - tech("turbines");
  if (works(1) && e.power < 12 - 2 * tech("meters") && e.coal >= coalCost) {
    e.coal -= coalCost;
    e.thermal = 14;
    e.power += e.thermal;
    e.smog += green ? 1 : 3;
  }
  if (e.coal > 0 && has(t, sites.hoist)) {
    e.coal--;
    s[3] += 2;
  }
  if (works(0) && s[3] > 0 && (e.power >= 2 || e.coal > 0)) {
    if (e.power >= 2) e.power -= 2;
    else {
      e.coal--;
      e.smog += 3;
    }
    s[3]--;
    s[5] += production ? 5 : 3;
    e.smog += (production ? 3 : 1) - 2 * tech("filters");
  }
  if (works(2) && e.oil && s[0] < t.pop * 20) {
    e.oil--;
    s[0] += labor * (has(t, sites.silo) ? 5 : 3);
  }
  if (works(4) && e.power >= 1) {
    e.power--;
    if (!n.satellite && s[5] >= 5 && n.gold >= 5) {
      n.satellite = true;
      n.gold -= 5;
      s[5] -= 5;
      g.log(t, 5, n.name + " · 🛰");
    }
  }
  if (n.satellite) s[0] += labor;
  if (n.satellite) s[2] += tech("survey");
  const chipCost = 2 - tech("silicon");
  if (works(5) && e.power >= chipCost && s[2] > reserve && e.chips < 80) {
    s[2]--;
    e.power -= chipCost;
    e.chips += has(t, sites.lab) ? 5 : 3;
  }
  if (age >= 13 && e.chips && works(0) && e.power >= 1) {
    e.power--;
    s[5] += 2 + tech("cad");
  }
  e.signal = +(works(6) && e.power >= 1);
  if (e.signal) {
    e.power--;
    n.gold += 2 * tech("payments") + labor * (has(t, sites.exchange) ? 2 : 1);
  }
  e.ai = +(works(8) && e.power >= 4 && e.chips > 0);
  if (e.ai) {
    e.power -= 4;
    e.chips--;
    const productivity = has(t, sites.robotics) ? 2 : 1;
    s[5] += 3 * productivity;
    s[0] += labor * (2 * productivity + 3 * tech("precision"));
    if (tech("maintenance")) {
      const damaged = t.houses.filter(b => b.hp > 0 && b.hp < 100).sort((a,b) => a.hp - b.hp)[0];
      if (damaged) damaged.hp = Math.min(100, damaged.hp + 6);
    }
  }
  support(g, t);
  if (solar && e.solar && !e.thermal && e.power > 2) {
    const charge = Math.min(storageCapacity - e.battery, e.power - 2);
    e.battery += charge;
    e.power -= charge;
  }
  const garden = has(t, park);
  e.smog = clamp(
    e.smog - (green ? 8 : works(7) ? 5 : 1) - Number(garden) * (1 + 3 * tech("greenbelt")) - (wind ? 3 : 0),
    0,
    100,
  );
  e.health =
    (age >= 7 ? 18 : 0) +
    (has(t, clinic) ? 14 : 0) +
    (has(t, sites.aqueduct) ? 8 : 0) +
    (age >= 9 && e.power ? 22 : 0) +
    (care ? 20 : 0) +
    (faithOf(n) >= 60 && has(t, temple) ? 10 : 0) +
    e.ai * 18 + e.signal * 8 * tech("telehealth");
  e.health = Math.min(100, e.health);
  if (g.turn % 100 === 0) {
    if (age >= 4) {
      const taxable = Math.min(s[5], n.tax + 1);
      s[5] -= taxable;
      n.gold += taxable * (age >= 6 ? 2 : 1);
      e.literacy = clamp(
        e.literacy +
          1 +
          Number(has(t, school)) * 2 +
          Number(has(t, sites.press)) * 3 +
          Number(age >= 6) +
          Number(science) * 3 +
          e.signal * 2,
        0,
        100,
      );
    }
    const satisfied = s[0] > t.pop && e.smog < 65;
    e.approval = clamp(
      e.approval +
        (e.power ? 2 * tech("lighting") : 0) + (satisfied ? 1 : -3) +
        Number(garden) +
        (age >= 4 ? (1 - n.tax) * 2 : 0) +
        (care ? 1 : 0),
      0,
      100,
    );
    t.loyalty = clamp(
      t.loyalty +
        (e.approval < 35 ? -6 : e.approval >= 70 ? 2 : 0) +
        (e.smog > 70 ? -3 : 0),
      0,
      100,
    );
    if (
      electionDue(g, t) &&
      e.approval < 55 &&
      g.towns.find((city) => city.nation === t.nation && city.pop) === t
    ) {
      let candidate = t.mayor;
      if (candidate === n.king) {
        for (let i = 0; i < g.p.count; i++)
          if (
            g.p.hp[i] &&
            g.p.age[i] >= adultAge &&
            g.towns[g.p.town[i]].nation === t.nation &&
            i !== n.king
          ) {
            candidate = i;
            break;
          }
      }
      if (
        n.king !== candidate &&
        g.p.hp[candidate] &&
        g.p.age[candidate] >= adultAge
      ) {
        n.king = candidate;
        g.log(t, 1, n.name + " · " + g.p.name(candidate));
        e.approval = 60;
      }
    }
  }
  const bonus =
    (has(t, sites.observatory) ? 3 : 0) +
    (has(t, 7) ? 2 * tech("salons") : 0) + (science ? 4 : 0) +
    (age >= 4 ? 1 : 0) +
    (age >= 6 ? 1 : 0) +
    (age >= 7 ? 1 : 0) +
    e.signal * 2 +
    (e.chips ? 1 : 0);
  const gain =
    6 +
    Math.floor(e.literacy / 40) +
    (g.p.trait[n.king] === 1 ? 3 : 0) +
    n.culture +
    races[t.race ?? 0].study +
    bonus;
  return Math.max(1, Math.floor((gain * (s[0] ? 1 : 0.5)) / (1 + age * 0.12)));
}
function electionDue(g: Game, t: Town) {
  return (
    g.turn % 600 === 0 && government(era(g.nations[t.nation].knowledge)) >= 2
  );
}
export function advance(g: Game) {
  const research = new Map<
    number,
    { town: Town; points: number; count: number }
  >();
  for (const t of g.towns)
    if (t.pop && g.at(t.nation) % 20 === 0) {
      const points = develop(g, t),
        a = research.get(t.nation);
      if (!a) research.set(t.nation, { town: t, points, count: 1 });
      else {
        a.points = Math.max(a.points, points);
        a.count++;
      }
    }
  for (const [id, a] of research) {
    if (!g.laws.research) break;
    const n = g.nations[id],
      before = era(n.knowledge);
    n.knowledge = Math.min(
      lastEra * 100,
      n.knowledge + a.points + Math.min(3, a.count - 1),
    );
    study(g, a.town);
    if (era(n.knowledge) > before)
      g.log(a.town, 5, n.name + " · " + era(n.knowledge));
  }
}
