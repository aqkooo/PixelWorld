// The Android shell provides PixelHost. Everywhere else files go through a link.
type Host = { save(name: string, type: string, base64: string): string };
declare global {
  interface Window {
    PixelHost?: Host;
    pixelBack?: () => boolean;
    pixelLeave?: () => Promise<void>;
  }
}
const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
// Returns the place where the shell put the file, or nothing in a browser.
export async function download(blob: Blob, name: string) {
  const host = window.PixelHost;
  if (host) {
    const place = host.save(name, blob.type || "application/octet-stream", await base64(blob));
    if (!place) throw Error("Не удалось сохранить файл");
    return place;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
// The first thing the system Back button should close, topmost first.
export function onBack(steps: (() => boolean)[]) {
  window.pixelBack = () => {
    const open = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);
    if (open) {
      open.close();
      return true;
    }
    return steps.some((step) => step());
  };
}
