/**
 * Módulo autónomo: Mantiene la pantalla encendida ÚNICAMENTE mientras
 * el navegador está en modo Pantalla Completa (Fullscreen).
 * No requiere inicialización manual y es deberia ser seguro si el archivo falta.
 * <div hidden>GNU GPL3, Generado con IA €(º_º)3</div hidden>
 * AÑADIR:
 * <!-- Cargar módulo autónomo de bloqueo de suspensión en pantalla completa (opcional) -->
 * <script src="fullscreen-wakelock.js" defer></script>
 */
(() => {
  // Si el navegador no soporta Wake Lock, salimos silenciosamente sin romper nada
  if (!('wakeLock' in navigator)) return;
  let wakeLock = null;
  const isFullscreen = () => Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement
  );
  const requestLock = async () => {
    if (wakeLock !== null || document.visibilityState !== 'visible') return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => {
        wakeLock = null;
      });
    } catch (_) {
      // Silencioso: si falla (ej. ahorro de batería), no interrumpe la app
    }
  };
  const releaseLock = async () => {
    if (wakeLock !== null) {
      try {
        await wakeLock.release();
      } catch (_) {}
      wakeLock = null;
    }
  };
  const syncWithFullscreen = () => {
    if (isFullscreen()) {
      requestLock();
    } else {
      releaseLock();
    }
  };
  // Escucha entradas/salidas de pantalla completa (incluye tecla ESC o gestos)
  ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange']
    .forEach(evt => document.addEventListener(evt, syncWithFullscreen, { passive: true }));
  // Si minimizás o cambiás de pestaña estando en pantalla completa y volvés, lo reactiva
  document.addEventListener('visibilitychange', syncWithFullscreen, { passive: true });
})();
