"use client";

export interface GpsCaptureResult {
  lat: number | null;
  lng: number | null;
  status: "Captured" | "Permission Denied" | "Unavailable";
}

/**
 * Captures real browser GPS coordinates with user permission.
 * Never fabricates coordinates if permission is denied or geolocation is unavailable.
 */
export function captureBrowserGps(timeoutMs = 8000): Promise<GpsCaptureResult> {
  if (typeof window === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve({
      lat: null,
      lng: null,
      status: "Unavailable",
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          status: "Captured",
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({ lat: null, lng: null, status: "Permission Denied" });
        } else {
          resolve({ lat: null, lng: null, status: "Unavailable" });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      }
    );
  });
}

export function formatGpsLocation(
  lat: number | null | undefined,
  lng: number | null | undefined,
  status: string | null | undefined
): string {
  if (typeof lat === "number" && typeof lng === "number") {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
  return status || "Not Captured";
}
