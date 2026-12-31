'use client';

import { MapPin, RefreshCw, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { UniLinkLogo, UniLinkPreloader } from '@/components/shared/unilink-logo';
import { apiRequest } from '@/lib/api-client';
import { getAccessToken } from '@/lib/auth';

export interface StoredLocation {
  latitude: number;
  longitude: number;
  locationLabel: string;
  updatedAt: number;
}

const LOCATION_STORAGE_KEY = 'unilink_real_location';

export function getStoredLocation(): StoredLocation | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredLocation;
  } catch {
    return null;
  }
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) throw new Error('geocode failed');
    const data = await res.json();
    const addr = data?.address ?? {};
    const area =
      addr.suburb ||
      addr.neighbourhood ||
      addr.town ||
      addr.city ||
      addr.county ||
      addr.state_district;
    const state = addr.state || addr.country;
    if (area && state && area !== state) return `${area}, ${state}`;
    if (area) return area;
    if (state) return state;
  } catch {
    // fallback to coordinates if offline
  }
  return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
}

async function fallbackIpLocation(): Promise<StoredLocation | null> {
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
    if (!res.ok) return null;
    const data = await res.json();
    const latitude = parseFloat(data.latitude);
    const longitude = parseFloat(data.longitude);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) return null;
    const parts = [data.city, data.region || data.country].filter(Boolean);
    return {
      latitude,
      longitude,
      locationLabel: parts.length > 0 ? parts.join(', ') : `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function syncLocationToBackend(loc: StoredLocation) {
  if (!getAccessToken()) return;
  try {
    await apiRequest('/profiles/location', {
      method: 'PATCH',
      body: JSON.stringify({
        latitude: loc.latitude,
        longitude: loc.longitude,
        locationLabel: loc.locationLabel,
      }),
    });
  } catch {
    // ignore if unauthenticated or admin without student profile
  }
}

export function LocationGate({ children }: { children: React.ReactNode }) {
  const [checked, setChecked] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [granted, setGranted] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 350);
    return () => clearTimeout(timer);
  }, []);

  const requestRealLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setErrorMsg('Your browser does not support GPS location. Please use Chrome or Safari.');
      return;
    }

    setRequesting(true);
    setErrorMsg('');

    const applyLocation = async (saved: StoredLocation) => {
      localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(saved));
      window.dispatchEvent(new CustomEvent('unilink-location-updated', { detail: saved }));
      await syncLocationToBackend(saved);
      setGranted(true);
      setRequesting(false);
    };

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latitude = pos.coords.latitude;
        const longitude = pos.coords.longitude;
        const locationLabel = await reverseGeocode(latitude, longitude);
        await applyLocation({
          latitude,
          longitude,
          locationLabel,
          updatedAt: Date.now(),
        });
      },
      async (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setRequesting(false);
          setErrorMsg(
            'Location permission was blocked. Click the lock/location icon in your browser address bar, set Location to "Allow", and tap Retry.',
          );
          return;
        }

        // Laptop / desktop without hardware GPS: fall back to real IP-based location
        const ipLoc = await fallbackIpLocation();
        if (ipLoc) {
          await applyLocation(ipLoc);
          return;
        }

        setRequesting(false);
        setErrorMsg('Unable to detect your location right now. Check your internet and tap Retry.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  };

  useEffect(() => {
    const existing = getStoredLocation();

    // Verify browser permission state if Permissions API is available
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((perm) => {
          if (perm.state === 'granted' && existing) {
            setGranted(true);
            setChecked(true);
            syncLocationToBackend(existing);
          } else if (perm.state === 'granted' && !existing) {
            setChecked(true);
            requestRealLocation();
          } else {
            // 'prompt' or 'denied' -> block app until user grants location
            localStorage.removeItem(LOCATION_STORAGE_KEY);
            setGranted(false);
            setChecked(true);
          }

          perm.onchange = () => {
            if (perm.state !== 'granted') {
              localStorage.removeItem(LOCATION_STORAGE_KEY);
              setGranted(false);
            }
          };
        })
        .catch(() => {
          setGranted(Boolean(existing));
          setChecked(true);
        });
    } else {
      setGranted(Boolean(existing));
      setChecked(true);
    }
  }, []);

  // Also listen for manual refresh requests from the top-bar pill
  useEffect(() => {
    const onRefresh = () => requestRealLocation();
    window.addEventListener('unilink-request-location', onRefresh);
    return () => window.removeEventListener('unilink-request-location', onRefresh);
  }, []);

  if (!checked || showSplash) {
    return <UniLinkPreloader fullScreen message="Connecting UNIOSUN Campus..." />;
  }

  return (
    <>
      {children}

      {/* Mandatory Full-Screen Location Gate Popup (cannot be dismissed without enabling location) */}
      {!granted && (
        <div className="fixed inset-0 z-[100] bg-[#13111C]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[32px] bg-white border border-[#6C5CE7]/25 p-7 sm:p-8 text-center shadow-2xl space-y-5">
            <div className="flex justify-center">
              <div className="relative">
                <div className="w-20 h-20 rounded-full bg-[#ECE8FF] flex items-center justify-center">
                  <MapPin className="w-9 h-9 text-[#6C5CE7]" />
                </div>
                <div className="absolute -bottom-1 -right-1">
                  <UniLinkLogo size={30} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-[11px] font-extrabold uppercase tracking-wider">
                Location Required
              </span>
              <h2 className="text-2xl font-extrabold text-[#171525]">
                Enable Location to Access <span className="text-[#6C5CE7]">UniConnect</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#65607C] leading-relaxed">
                UniConnect uses your real GPS location to verify nearby UNIOSUN students, show your
                live campus area, and power accurate local matchmaking. You must allow location
                access to continue.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-left flex items-start gap-2.5 text-xs font-semibold text-rose-700">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={requesting}
              onClick={requestRealLocation}
              className="w-full py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {requesting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Detecting your location...
                </>
              ) : (
                <>
                  <MapPin className="w-4 h-4" /> Allow Location Access
                </>
              )}
            </button>

            <p className="text-[11px] text-[#65607C]">
              Your exact coordinates are kept private — only your general area/campus is displayed.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
