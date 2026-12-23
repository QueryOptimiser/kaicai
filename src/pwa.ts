// 离线功能和自动更新。
// 发布新版本以后: 手机一联网就会在背后下载新版本, 下载好了自动换上, 不用按任何东西。

export function registerServiceWorker(beforeReload: () => void): void {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;

  // 第一次安装时不需要重新载入, 之后有新版本接手才需要
  const hadController = navigator.serviceWorker.controller !== null;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    beforeReload();
    location.reload();
  });

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      const check = () => {
        if (navigator.onLine) reg.update().catch(() => {});
      };
      // 每次回到这个 app, 还有每小时, 都看看有没有新版本
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      setInterval(check, 60 * 60 * 1000);
    } catch {
      /* 装不了离线功能时, 联网照样能用 */
    }
  };

  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', () => void register());
}
