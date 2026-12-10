"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Volume2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  ensureServiceWorkerRegistration,
  playNotificationChime,
  requestMobileNotificationPermission,
  showSystemNotificationPopup,
  unlockNotificationAudio,
} from "@/lib/notifications/soundAndPopup";

interface IncomingPopup {
  id: string;
  title: string;
  message: string;
  href: string;
}

interface NotificationAlertListenerProps {
  /** For Employee portal, pass userId; for Admin portal, leave undefined/null. */
  recipientProfileId?: string | null;
  isAdmin?: boolean;
  notificationsHref: string;
  onNewNotification?: () => void;
}

export function NotificationAlertListener({
  recipientProfileId,
  isAdmin = false,
  notificationsHref,
  onNewNotification,
}: NotificationAlertListenerProps) {
  const [popup, setPopup] = useState<IncomingPopup | null>(null);
  const [showEnablePrompt, setShowEnablePrompt] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  // Register Service Worker, unlock audio on first tap, and check Notification permission
  useEffect(() => {
    void ensureServiceWorkerRegistration();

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
      const timer = setTimeout(() => setShowEnablePrompt(true), 800);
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

    const triggerAlert = (row: IncomingPopup) => {
      if (seenIdsRef.current.has(row.id)) return;
      seenIdsRef.current.add(row.id);

      playNotificationChime();
      void showSystemNotificationPopup(row.title, row.message, row.href);
      setPopup(row);
      onNewNotification?.();

      setTimeout(() => {
        setPopup((curr) => (curr?.id === row.id ? null : curr));
      }, 7000);
    };

    const seedOrPoll = async () => {
      let notifQuery = supabase
        .from("notifications")
        .select("id, title, message, is_read")
        .order("created_at", { ascending: false })
        .limit(10);

      if (recipientProfileId) {
        notifQuery = notifQuery.eq("recipient_profile_id", recipientProfileId);
      }

      const [notifRes, leaveRes, advRes] = await Promise.all([
        notifQuery,
        isAdmin
          ? supabase
              .from("leave_requests")
              .select("id, leave_type, from_date, status")
              .eq("status", "Pending")
              .order("created_at", { ascending: false })
              .limit(10)
          : Promise.resolve({ data: null }),
        isAdmin
          ? supabase
              .from("advance_payments")
              .select("id, requested_amount, status")
              .eq("status", "Pending")
              .order("created_at", { ascending: false })
              .limit(10)
          : Promise.resolve({ data: null }),
      ]);

      const notifRows = (notifRes.data ?? []) as Array<{
        id: string;
        title: string;
        message: string;
        is_read: boolean;
      }>;
      const leaveRows = (leaveRes.data ?? []) as Array<{
        id: string;
        leave_type: string;
        from_date: string;
      }>;
      const advRows = (advRes.data ?? []) as Array<{
        id: string;
        requested_amount: number;
      }>;

      if (!initializedRef.current) {
        for (const r of notifRows) seenIdsRef.current.add(`notif-${r.id}`);
        for (const l of leaveRows) seenIdsRef.current.add(`leave-${l.id}`);
        for (const a of advRows) seenIdsRef.current.add(`adv-${a.id}`);
        initializedRef.current = true;
        return;
      }

      const newNotif = notifRows.find(
        (r) => !r.is_read && !seenIdsRef.current.has(`notif-${r.id}`)
      );
      if (newNotif) {
        triggerAlert({
          id: `notif-${newNotif.id}`,
          title: newNotif.title,
          message: newNotif.message,
          href: notificationsHref,
        });
      }

      if (isAdmin) {
        const newLeave = leaveRows.find(
          (l) => !seenIdsRef.current.has(`leave-${l.id}`)
        );
        if (newLeave) {
          triggerAlert({
            id: `leave-${newLeave.id}`,
            title: "New Leave Approval Request",
            message: `${newLeave.leave_type} leave requested starting ${newLeave.from_date}.`,
            href: "/leave-management",
          });
        }

        const newAdv = advRows.find(
          (a) => !seenIdsRef.current.has(`adv-${a.id}`)
        );
        if (newAdv) {
          triggerAlert({
            id: `adv-${newAdv.id}`,
            title: "New Advance Approval Request",
            message: `Employee requested ₹${newAdv.requested_amount} advance.`,
            href: "/advance-payments",
          });
        }
      }

      for (const r of notifRows) seenIdsRef.current.add(`notif-${r.id}`);
      for (const l of leaveRows) seenIdsRef.current.add(`leave-${l.id}`);
      for (const a of advRows) seenIdsRef.current.add(`adv-${a.id}`);
    };

    void seedOrPoll();

    // Realtime subscription for instant popup + sound + badge update
    const channel = supabase
      .channel(`notif-alerts-${recipientProfileId ?? "admin"}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          onNewNotification?.();
          if (payload.eventType === "INSERT") {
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
              id: `notif-${row.id}`,
              title: row.title,
              message: row.message ?? "",
              href: notificationsHref,
            });
          }
        }
      );

    if (isAdmin) {
      channel
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "leave_requests",
          },
          (payload) => {
            onNewNotification?.();
            if (payload.eventType === "INSERT") {
              const row = payload.new as {
                id?: string;
                leave_type?: string;
                from_date?: string;
                status?: string;
              };
              if (row?.id && row.status === "Pending") {
                triggerAlert({
                  id: `leave-${row.id}`,
                  title: "New Leave Approval Request",
                  message: `${row.leave_type ?? "Leave"} requested for ${
                    row.from_date ?? "upcoming date"
                  }.`,
                  href: "/leave-management",
                });
              }
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "advance_payments",
          },
          (payload) => {
            onNewNotification?.();
            if (payload.eventType === "INSERT") {
              const row = payload.new as {
                id?: string;
                requested_amount?: number;
                status?: string;
              };
              if (row?.id && row.status === "Pending") {
                triggerAlert({
                  id: `adv-${row.id}`,
                  title: "New Advance Approval Request",
                  message: `Employee requested ₹${
                    row.requested_amount ?? 0
                  } advance.`,
                  href: "/advance-payments",
                });
              }
            }
          }
        );
    }

    channel.subscribe();

    // Fast 4-second poll fallback so counts & popups stay instant on mobile
    const interval = setInterval(() => {
      void seedOrPoll();
      onNewNotification?.();
    }, 4000);

    return () => {
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [isAdmin, notificationsHref, onNewNotification, recipientProfileId]);

  const handleEnableAlerts = async () => {
    await requestMobileNotificationPermission();
    playNotificationChime();
    setShowEnablePrompt(false);
  };

  return (
    <>
      {/* One-tap Mobile Sound & System Notification Enable Banner */}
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
                  Allow system popups &amp; notification chime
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
          className="fixed top-4 right-3 left-3 z-50 mx-auto max-w-md rounded-2xl border-2 border-violet-600 bg-white/95 p-4 shadow-2xl shadow-violet-900/15 backdrop-blur-xl sm:left-auto sm:right-6"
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
                  href={popup.href}
                  onClick={() => setPopup(null)}
                  className="text-xs font-bold text-violet-700 hover:underline"
                >
                  Open Now &rarr;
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
