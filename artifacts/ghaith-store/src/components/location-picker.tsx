import 'leaflet/dist/leaflet.css';
import L, { type LeafletMouseEvent, type Marker as LeafletMarker } from 'leaflet';
import { LocateFixed, MapPin } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';

type Coordinates = {
  latitude: number;
  longitude: number;
};

type LocationPickerProps = {
  value: Coordinates | null;
  onChange: (coordinates: Coordinates) => void;
};

const EASTERN_PROVINCE_CENTER: [number, number] = [26.3927, 50.1029];

const markerIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function MapInteractions({ onPick }: { onPick: (coordinates: Coordinates) => void }) {
  useMapEvents({
    click(event: LeafletMouseEvent) {
      onPick({
        latitude: Number(event.latlng.lat.toFixed(7)),
        longitude: Number(event.latlng.lng.toFixed(7)),
      });
    },
  });
  return null;
}

function MapViewport({ coordinates }: { coordinates: Coordinates | null }) {
  const map = useMap();
  useEffect(() => {
    window.setTimeout(() => map.invalidateSize(), 50);
  }, [map]);
  useEffect(() => {
    if (coordinates) map.setView([coordinates.latitude, coordinates.longitude], 17);
  }, [coordinates, map]);
  return null;
}

export function LocationPicker({ value, onChange }: LocationPickerProps) {
  const [draft, setDraft] = useState<Coordinates | null>(value);
  const [saved, setSaved] = useState(Boolean(value));
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const markerRef = useRef<LeafletMarker | null>(null);
  const center = useMemo<[number, number]>(
    () => draft ? [draft.latitude, draft.longitude] : EASTERN_PROVINCE_CENTER,
    [draft],
  );

  useEffect(() => {
    setDraft(value);
    setSaved(Boolean(value));
  }, [value?.latitude, value?.longitude]);

  const chooseLocation = (coordinates: Coordinates) => {
    setDraft(coordinates);
    setSaved(false);
    setError('');
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('تحديد الموقع غير مدعوم في هذا الجهاز');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        chooseLocation({
          latitude: Number(coords.latitude.toFixed(7)),
          longitude: Number(coords.longitude.toFixed(7)),
        });
        setLocating(false);
      },
      () => {
        setError('تعذر الوصول إلى موقعك. اختر الموقع بالنقر على الخريطة.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const saveLocation = () => {
    if (!draft) {
      setError('اختر موقعك على الخريطة أولاً');
      return;
    }
    onChange(draft);
    setSaved(true);
    setError('');
  };

  return (
    <div className="sm:col-span-2" dir="rtl">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <p className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">حدد موقع التوصيل على الخريطة</p>
          <p className="mt-1 font-arabic text-[9px] text-[hsl(var(--muted-foreground))]">اضغط على الموقع أو اسحب الدبوس إلى المكان الصحيح.</p>
        </div>
        <button type="button" onClick={useCurrentLocation} disabled={locating} className="focus-ring flex shrink-0 items-center gap-1.5 rounded-xl border border-[hsl(var(--border))] bg-white px-3 py-2 font-arabic text-[10px] font-bold text-[hsl(var(--primary))] disabled:opacity-60">
          <LocateFixed className="h-4 w-4" />
          {locating ? 'جارٍ التحديد...' : 'استخدم موقعي الحالي'}
        </button>
      </div>

      <div className="h-64 w-full overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]" data-testid="map-location-picker">
        <MapContainer center={center} zoom={draft ? 16 : 11} scrollWheelZoom className="h-full w-full" attributionControl={false}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <MapInteractions onPick={chooseLocation} />
          <MapViewport coordinates={draft} />
          {draft && (
            <Marker
              draggable
              icon={markerIcon}
              position={[draft.latitude, draft.longitude]}
              ref={markerRef}
              eventHandlers={{
                dragend() {
                  const marker = markerRef.current;
                  if (!marker) return;
                  const point = marker.getLatLng();
                  chooseLocation({
                    latitude: Number(point.lat.toFixed(7)),
                    longitude: Number(point.lng.toFixed(7)),
                  });
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      <p className="mt-1 text-left font-sans text-[9px] text-[hsl(var(--muted-foreground))]" dir="ltr">© OpenStreetMap contributors</p>
      <button type="button" onClick={saveLocation} disabled={!draft || saved} className="focus-ring mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-white disabled:opacity-50">
        <MapPin className="h-4 w-4" />
        {saved ? 'تم حفظ الموقع' : 'حفظ الموقع'}
      </button>
      {saved && <p className="mt-2 flex items-center gap-1.5 font-arabic text-[10px] font-bold text-green-700"><MapPin className="h-4 w-4" />سيُحفظ الموقع ضمن عنوان العميل عند حفظ التعديلات.</p>}
      {error && <p className="mt-2 font-arabic text-[10px] text-red-700">{error}</p>}
    </div>
  );
}