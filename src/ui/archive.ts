function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("pixelworld", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("worlds");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function slot(name: string, file?: Blob) {
  const db = await database();
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const tx = db.transaction("worlds", file ? "readwrite" : "readonly"),
        store = tx.objectStore("worlds");
      const request = file ? store.put(file, name) : store.get(name);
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
