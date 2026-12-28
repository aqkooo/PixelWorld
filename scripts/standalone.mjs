// Produce a single self-contained offline page from the Vite build.
import { readFileSync, writeFileSync } from "node:fs";
const read = (name) => readFileSync("dist/" + name, "utf8");
let html = read("index.html");
const script = html.match(
  /<script [^>]*src="\/(assets\/[^"]+)"[^>]*><\/script>/,
);
const css = html.match(/<link [^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/);
let code = read(script[1]);
const worker = code.match(
  /new URL\("\/(assets\/worker-[^"]+)",import.meta.url\)/,
);
code = code.replace(
  worker[0],
  () =>
    "URL.createObjectURL(new Blob([" +
    JSON.stringify(read(worker[1])) +
    '],{type:"text/javascript"}))',
);
// Vite bundles the worker as a classic script. A page opened straight from
// disk has an opaque origin, where a classic blob worker is the safe choice.
code = code.replace(
  /(\],\{type:"text\/javascript"\}\)\)),\{type:"module"\}/,
  "$1",
);
html = html
  .replace(script[0], "")
  .replace(css[0], () => "<style>" + read(css[1]) + "</style>")
  .replace(
    "</body>",
    () =>
      '<script type="module">' +
      code.replaceAll("</script", "<\\/script") +
      "</script></body>",
  );
writeFileSync("dist/PixelWorld.html", html);
