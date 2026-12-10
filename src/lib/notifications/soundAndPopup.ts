"use client";

let sharedAudioCtx: AudioContext | null = null;
let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null =
  null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator)
  ) {
    return Promise.resolve(null);
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => null);
  }
  return swRegistrationPromise;
}

/**
 * Unlocks Web Audio on the first user gesture so mobile browsers allow notification chimes.
 */
export function unlockNotificationAudio(): void {
  getAudioContext();
}

/**
 * Plays a crisp 2-tone notification chime using Web Audio API (no external audio file needed).
 */
export function playNotificationChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.24, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + startOffset + duration
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(880, 0, 0.18);
    playTone(1174.66, 0.14, 0.28);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([180, 80, 180]);
    }
  } catch {
    // Ignore audio errors when blocked by browser autoplay policy
  }
}

export async function requestMobileNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  unlockNotificationAudio();
  await ensureServiceWorkerRegistration();
  if (Notification.permission === "granted") {
    return "granted";
  }
  if (Notification.permission === "denied") {
    return "denied";
  }
  return Notification.requestPermission();
}

/**
 * Shows an OS-level system notification via ServiceWorkerRegistration.showNotification()
 * (required by Android Chrome for system tray popups), falling back to window.Notification.
 */
export async function showSystemNotificationPopup(
  title: string,
  body: string,
  targetUrl?: string
): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return;
  }
  if (Notification.permission !== "granted") {
    return;
  }

  try {
    const registration = await ensureServiceWorkerRegistration();
    if (registration && "showNotification" in registration) {
      await registration.showNotification(title, {
        body,
        icon: "/icon.svg",
        badge: "/icon.svg",
        tag: `chandan-dj-${Date.now()}`,
        data: { url: targetUrl ?? "/" },
      });
      return;
    }
  } catch {
    // Fall back to window.Notification
  }

  try {
    const notif = new Notification(title, {
      body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: `chandan-dj-${Date.now()}`,
    });
    notif.onclick = () => {
      window.focus();
      if (targetUrl) {
        window.location.href = targetUrl;
      }
      notif.close();
    };
  } catch {
    // Ignored when browser blocks direct Notification constructor
  }
}
