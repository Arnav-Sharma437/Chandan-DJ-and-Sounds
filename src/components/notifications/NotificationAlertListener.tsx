"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Volume2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  playNotificationChime,
  requestMobileNotificationPermission,
  showSystemNotificationPopup,
  unlockNotificationAudio,
} from "@/lib/notifications/soundAndPopup";

interface IncomingPopup {
  id: string;
  title: string;
  message: string;
}

interface NotificationAlertListenerProps {
  /** For Employee portal, pass userId; for Admin portal, leave undefined/null. */
  recipientProfileId?: string | null;
  notificationsHref: string;
  onNewNotification?: () => void;
}

export function NotificationAlertListener({
  recipientProfileId,
  notificationsHref,
  onNewNotification,
}: NotificationAlertListenerProps) {
  const [popup, setPopup] = useState<IncomingPopup | null>(null);
  const [showEnablePrompt, setShowEnablePrompt] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  // Unlock audio on first tap anywhere and check Notification permission
  useEffect(() => {
    const handleGesture = () => {
      unlockNotificationAudio();
    };
    window.addEventListener("pointerdown", handleGesture, { passive: true });
    window.addEventListener("keydown", handleGesture, { passive: true });

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      const timer = setTimeout(() => setShowEnablePrompt(true), 1200);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("pointerdown", handleGesture);
        window.removeEventListener("keydown", handleGesture);
      };
    }

    return () => {
      window.removeEventListener("pointerdown", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, []);

  useEffect(() => {
    const supabase = createClient();

    const triggerAlert = (row: {
      id: string;
      title: string;
      message: string;
    }) => {
      if (seenIdsRef.current.has(row.id)) return;
      seenIdsRef.current.add(row.id);

      playNotificationChime();
      showSystemNotificationPopup(row.title, row.message, notificationsHref);
      setPopup({ id: row.id, title: row.title, message: row.message });
      onNewNotification?.();

      setTimeout(() => {
        setPopup((curr) => (curr?.id === row.id ? null : curr));
      }, 7000);
    };

    const seedOrPoll = async () => {
      let query = supabase
        .from("notifications")
        .select("id, title, message, is_read")
        .order("created_at", { ascending: false })
        .limit(10);

      if (recipientProfileId) {
        query = query.eq("recipient_profile_id", recipientProfileId);
      }

      const { data } = await query;
      const rows = (data ?? []) as Array<{
        id: string;
        title: string;
        message: string;
        is_read: boolean;
      }>;

      if (!initializedRef.current) {
        for (const r of rows) {
          seenIdsRef.current.add(r.id);
        }
        initializedRef.current = true;
        return;
      }

      const newestUnread = rows.find(
        (r) => !r.is_read && !seenIdsRef.current.has(r.id)
      );
      if (newestUnread) {
        triggerAlert(newestUnread);
      } else {
        for (const r of rows) {
          seenIdsRef.current.add(r.id);
        }
      }
    };

    void seedOrPoll();

    // Realtime subscription for instant popup + sound
    const channel = supabase
      .channel(`notif-alerts-${recipientProfileId ?? "admin"}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            recipient_profile_id?: string | null;
            title?: string;
            message?: string;
          };
          if (!row?.id || !row.title) return;
          if (
            recipientProfileId &&
            row.recipient_profile_id !== recipientProfileId
          ) {
            return;
          }
          triggerAlert({
            id: row.id,
            title: row.title,
            message: row.message ?? "",
          });
        }
      )
      .subscribe();

    const interval = setInterval(() => {
      void seedOrPoll();
    }, 20000);

    return () => {
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [notificationsHref, onNewNotification, recipientProfileId]);

  const handleEnableAlerts = async () => {
    await requestMobileNotificationPermission();
    playNotificationChime();
    setShowEnablePrompt(false);
  };

  return (
    <>
      {/* One-tap Mobile Sound & Popup Enable Banner */}
      {showEnablePrompt && !popup && (
        <div className="fixed bottom-20 right-3 left-3 z-50 mx-auto max-w-md rounded-2xl border border-violet-200 bg-white/95 p-3 shadow-xl backdrop-blur-xl sm:left-auto sm:right-6 lg:bottom-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                <Volume2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  Enable Mobile Alerts &amp; Sound
                </p>
                <p className="truncate text-[11px] text-slate-600">
                  Tap Allow for instant popup &amp; chime notifications
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleEnableAlerts}
                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700 cursor-pointer"
              >
                Allow
              </button>
              <button
                type="button"
                onClick={() => setShowEnablePrompt(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Incoming Notification Popup Toast */}
      {popup && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-3 left-3 z-50 mx-auto max-w-md animate-in fade-in slide-in-from-top-3 rounded-2xl border-2 border-violet-600 bg-white/95 p-4 shadow-2xl shadow-violet-900/15 backdrop-blur-xl sm:left-auto sm:right-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">{popup.title}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                {popup.message}
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <Link
                  href={notificationsHref}
                  onClick={() => setPopup(null)}
                  className="text-xs font-bold text-violet-700 hover:underline"
                >
                  Open Notification &rarr;
                </Link>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPopup(null)}
              className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close notification popup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
