// Browser-side alerts for the end of a block. Only meaningful in the browser,
// and only while the page is open: a locked phone or a closed tab cannot play
// sounds or show notifications from here.

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let audio: AudioContext | null = null;

/** Call from a tap (for example "Start"): browsers only allow audio after a user gesture. */
export function unlockAudio(): void {
  try {
    const Ctx = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    // no audio available: stay silent
  }
}

/** Three short rising beeps. */
export function playChime(): void {
  try {
    unlockAudio();
    if (!audio) return;
    const start = audio.currentTime + 0.02;
    [660, 880, 1100].forEach((freq, i) => {
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      const t = start + i * 0.22;
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(audio!.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  } catch {
    // ignore
  }
}

export function notificationState(): NotificationPermission | "unsupported" {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

/** Shows a notification, but only if the person has allowed them. */
export function notify(title: string, body: string): void {
  try {
    if (notificationState() === "granted") new Notification(title, { body, tag: "focus-timer" });
  } catch {
    // some mobile browsers only allow notifications through a service worker
  }
}
