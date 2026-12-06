"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/me/actions";
import { alertError, alertOk, alertWarn, btnPrimary, btnSecondary } from "@/components/ui";
import { copy } from "@/lib/copy";

type Status = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/** URL-safe base64 → bytes, as PushManager.subscribe() wants the server key. */
function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

async function currentStatus(): Promise<Status> {
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!supported) return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** "Install the app" (Android/desktop Chrome) or a note that it's installed (SPEC 4.17). */
function subscribeStandalone(onChange: () => void) {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", onChange);
  window.addEventListener("appinstalled", onChange);
  return () => {
    query.removeEventListener("change", onChange);
    window.removeEventListener("appinstalled", onChange);
  };
}

export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const standalone = useSyncExternalStore(subscribeStandalone, isStandalone, () => false);
  const [justInstalled, setJustInstalled] = useState(false);
  const installed = standalone || justInstalled;

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => {
      setJustInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return <p className="text-sm text-muted">✓ {copy.push.installed}</p>;
  if (!prompt) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className={btnSecondary}
        onClick={async () => {
          await prompt.prompt();
          await prompt.userChoice;
          setPrompt(null);
        }}
      >
        📲 {copy.push.install}
      </button>
      <span className="text-sm text-muted">{copy.push.installHint}</span>
    </div>
  );
}

/** Turn notifications on or off for this device, and send a test. */
export function PushSettings() {
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    currentStatus().then(setStatus, () => setStatus("unsupported"));
  }, []);

  function turnOn() {
    setMessage(null);
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setStatus(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js"));
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
        const result = await savePushSubscription(sub.toJSON());
        if (!result.ok) {
          await sub.unsubscribe();
          setMessage({ ok: false, text: result.message ?? copy.push.saveFailed });
          return;
        }
        setStatus("on");
      } catch {
        setMessage({ ok: false, text: copy.push.saveFailed });
      }
    });
  }

  function turnOff() {
    setMessage(null);
    startTransition(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setStatus("off");
    });
  }

  function test() {
    setMessage(null);
    startTransition(async () => {
      const result = await sendTestPush();
      setMessage({ ok: result.ok, text: result.message ?? copy.push.testFailed });
    });
  }

  if (!VAPID_PUBLIC_KEY) return <p className="text-sm text-muted">{copy.push.notConfigured}</p>;
  if (status === "loading") return <p className="text-sm text-muted">{copy.common.loading}</p>;
  if (status === "unsupported") return <p className="text-sm text-muted">{copy.push.unsupported}</p>;
  if (status === "ios-install") return <p className={alertWarn}>{copy.push.iosInstall}</p>;
  if (status === "denied") return <p className={alertWarn}>{copy.push.denied}</p>;

  return (
    <div className="space-y-3">
      {status === "on" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto font-semibold text-win">🔔 {copy.push.on}</p>
          <button type="button" className={btnSecondary} disabled={pending} onClick={test}>
            {copy.push.sendTest}
          </button>
          <button type="button" className={btnSecondary} disabled={pending} onClick={turnOff}>
            {copy.push.turnOff}
          </button>
        </div>
      ) : (
        <button type="button" className={`${btnPrimary} min-h-12`} disabled={pending} onClick={turnOn}>
          🔔 {pending ? copy.push.turningOn : copy.push.turnOn}
        </button>
      )}
      {message && (
        <p className={message.ok ? alertOk : alertError} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
