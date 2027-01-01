import { Capacitor } from '@capacitor/core';
export const native = Capacitor.isNativePlatform();
export const os = Capacitor.getPlatform() as 'ios' | 'android' | 'web';
/** True when running inside the claude.ai browser preview, which blocks outside network, GPS and health apps. */
export const preview = import.meta.env.MODE === 'preview';
type Claude = { use(n: string): Promise<any> };
export const claude = (): Claude | undefined => (globalThis as any).claude;
export const cap = async (n: string) => { try { return preview ? ((await claude()?.use(n)) ?? null) : null; } catch { return null; } };
export const buzz = async (k: 'light' | 'ok' = 'light') => {
  if (!native) return void navigator.vibrate?.(k === 'ok' ? [20, 40, 20] : 10);
  const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
  await (k === 'ok' ? Haptics.notification({ type: NotificationType.Success }) : Haptics.impact({ style: ImpactStyle.Light })).catch(() => {});
};
/** Save a text file: share sheet on phones, a download in browsers. */
export async function saveFile(name: string, text: string, type = 'text/csv') {
  if (native) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const r = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [r.uri] });
    return;
  }
  const d = await cap('downloads');
  if (d) return void (await d.save({ filename: name, data: new Blob([text], { type }) }));
  if (preview) throw new Error('Downloads are not available in this view.');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const remind = async (id: number, title: string, body: string, at: Date, every?: 'day' | 'week' | 'month') => {
  if (!native) return false;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return false;
  await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {});
  await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at, ...(every ? { every, repeats: true } : {}) } }] });
  return true;
};
export const unremind = async (id: number) => { if (native) { const { LocalNotifications } = await import('@capacitor/local-notifications'); await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {}); } };
