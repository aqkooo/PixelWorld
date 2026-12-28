function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("pixelworld", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("worlds");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
// A line about each world, kept beside it so the list opens without unpacking.
export type About = {
  tick: number;
  people: number;
  realms: number;
  width: number;
  height: number;
  time: number;
};
const label = (name: string) => "about:" + name;
export async function shelf(names: string[]) {
  const db = await database();
  try {
    return await new Promise<{ name: string; full: boolean; about?: About }[]>((resolve, reject) => {
      const tx = db.transaction("worlds", "readonly"),
        store = tx.objectStore("worlds");
      const rows = names.map((name) => ({
        name,
        world: store.getKey(name),
        about: store.get(label(name)),
      }));
      tx.oncomplete = () =>
        resolve(rows.map((r) => ({ name: r.name, full: r.world.result !== undefined, about: r.about.result })));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
// Writes a world. Each name in the chain takes what the one before it held, in
// the same transaction, so a crash never leaves half of the move.
export async function keep(name: string, file: Blob, about: About, chain: string[] = []) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("worlds", "readwrite"),
        store = tx.objectStore("worlds");
      const places = [name, ...chain];
      const old = places.map((place) => ({
        world: store.get(place),
        about: store.get(label(place)),
      }));
      old[old.length - 1].about.onsuccess = () => {
        for (let i = places.length - 1; i > 0; i--) {
          const from = old[i - 1];
          if (!from.world.result) continue;
          store.put(from.world.result, places[i]);
          if (from.about.result) store.put(from.about.result, label(places[i]));
          else store.delete(label(places[i]));
        }
        store.put(file, name);
        store.put(about, label(name));
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function slot(name: string) {
  const db = await database();
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const tx = db.transaction("worlds", "readonly"),
        store = tx.objectStore("worlds");
      const request = store.get(name);
      tx.oncomplete = () =>
        request.result ? resolve(request.result) : reject(Error("Пустой слот"));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export function pack(json: string) {
  return new Response(
    new Blob([json]).stream().pipeThrough(new CompressionStream("gzip")),
  ).blob();
}
export async function unpack(file: Blob) {
  const reader = file
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const parts: BlobPart[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > 128 * 1024 * 1024) {
      await reader.cancel();
      throw Error("Слишком большой мир");
    }
    parts.push(value.slice());
  }
  return new Blob(parts).text();
}
