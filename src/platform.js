import { Capacitor } from '@capacitor/core';

export const isNative = () => Capacitor.isNativePlatform();
export async function saveFile(name, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/json' });
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
    const safe = name.replace(/[\\/:*?"<>|]/g, '_');
    try {
      await Filesystem.writeFile({ path: 'TripBoard/' + safe, data: b64, directory: Directory.Documents, recursive: true });
    } catch (e) { /* documents may be blocked; still share from cache */ }
    const w = await Filesystem.writeFile({ path: safe, data: b64, directory: Directory.Cache });
    try { await Share.share({ title: safe, files: [w.uri] }); } catch (e) { /* user closed share sheet */ }
    return 'native';
  }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'web';
}
export async function openExternal(url) {
  window.open(url, '_blank', 'noopener');
}
