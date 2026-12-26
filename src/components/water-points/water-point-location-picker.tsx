"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, MapPin, X } from "lucide-react";
import { parseCoordinatePair } from "@/lib/domain/analytics";
import { Button } from "@/components/ui/button";

interface WaterPointLocationPickerProps {
  latitude: string;
  longitude: string;
  onSelect: (lat: string, lng: string) => void;
  disabled?: boolean;
}

const DEFAULT_KARACHI_VIEW: [number, number] = [24.8607, 67.0011];

/**
 * Opt-in click-to-pin Leaflet coordinate picker for WaterPointForm (Task T07).
 * - Editing an existing site initializes the picker/pin at saved coordinates.
 * - Clicking the map updates the manual latitude/longitude inputs.
 * - Manual edits to latitude/longitude sync back to (or clear) the pin.
 * - Opening the picker NEVER sets default coordinates or saves automatically.
 */
export function WaterPointLocationPicker({
  latitude,
  longitude,
  onSelect,
  disabled = false,
}: WaterPointLocationPickerProps) {
  const initialCoords = parseCoordinatePair(latitude, longitude);
  const [open, setOpen] = useState(Boolean(initialCoords));
  const [tileError, setTileError] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onSelectRef.current = onSelect;
    disabledRef.current = disabled;
  }, [onSelect, disabled]);

  useEffect(() => {
    if (!open || !containerRef.current) return;

    let cancelled = false;
    let mapInstance: import("leaflet").Map | null = null;

    (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;

      const currentCoords = parseCoordinatePair(latitude, longitude);
      mapInstance = L.map(containerRef.current, {
        center: currentCoords
          ? [currentCoords.lat, currentCoords.lng]
          : DEFAULT_KARACHI_VIEW,
        zoom: currentCoords ? 15 : 11,
        scrollWheelZoom: false,
      });
      mapRef.current = mapInstance;

      const tiles = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }
      );
      tiles.on("tileerror", () => {
        if (!cancelled) setTileError(true);
      });
      tiles.addTo(mapInstance);

      if (currentCoords) {
        markerRef.current = L.circleMarker(
          [currentCoords.lat, currentCoords.lng],
          {
            radius: 9,
            fillColor: "#0e7c7b",
            color: "#ffffff",
            weight: 2.5,
            opacity: 1,
            fillOpacity: 0.95,
          }
        ).addTo(mapInstance);
      }

      mapInstance.on("click", (e: import("leaflet").LeafletMouseEvent) => {
        if (disabledRef.current) return;
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        onSelectRef.current(String(lat), String(lng));
      });
    })();

    return () => {
      cancelled = true;
      markerRef.current = null;
      mapRef.current = null;
      if (mapInstance) {
        mapInstance.remove();
      }
    };
    // Initialize map only when picker is opened/closed; pin updates handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Synchronize manual latitude/longitude edits with the map pin & view.
  useEffect(() => {
    const map = mapRef.current;
    if (!open || !map) return;

    const coords = parseCoordinatePair(latitude, longitude);
    if (!coords) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    (async () => {
      const L = await import("leaflet");
      if (!mapRef.current) return;
      if (markerRef.current) {
        markerRef.current.setLatLng([coords.lat, coords.lng]);
      } else {
        markerRef.current = L.circleMarker([coords.lat, coords.lng], {
          radius: 9,
          fillColor: "#0e7c7b",
          color: "#ffffff",
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.95,
        }).addTo(mapRef.current);
      }
      mapRef.current.panTo([coords.lat, coords.lng], { animate: true });
    })();
  }, [open, latitude, longitude]);

  if (!open) {
    return (
      <div className="pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          <MapPin className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
          Open Map Picker (optional)
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">
          Click on the map to populate Latitude &amp; Longitude. Nothing is
          saved until you submit the form.
        </p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
        >
          <X className="h-3 w-3" aria-hidden="true" />
          Hide Map
        </button>
      </div>

      <div className="overflow-hidden rounded-[6px] border border-border">
        <div
          ref={containerRef}
          className="h-[240px] w-full cursor-crosshair bg-[#eceee9]"
          aria-label="Click to select water point coordinates"
        />
        {tileError ? (
          <div className="flex items-center gap-2 border-t border-[#e7d4a8] bg-[#faf3e3] px-3 py-2 text-[11px] text-[#6f4700]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Map tiles could not load. You can still enter verified coordinates
            manually above.
          </div>
        ) : null}
      </div>
    </div>
  );
}
