import { createElement, useEffect, useMemo, useRef } from "react";
import { Platform, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { LEAFLET_CSS, LEAFLET_ICONS, LEAFLET_JS } from "./leaflet-assets";

/** Shown over the map when the tiles cannot load (offline, blocked). */
export const MAP_UNAVAILABLE_MESSAGE =
  "Não conseguimos carregar o mapa agora. Confira a internet. O ponto continua marcado e você pode salvar.";

/**
 * The same notice on a map that only shows the route (courier, tracking):
 * there is nothing to save there (QA R3-64).
 */
export const ROUTE_MAP_UNAVAILABLE_MESSAGE =
  "Não conseguimos carregar o mapa agora. Confira a internet. Os endereços continuam escritos na tela.";

type Point = { latitude: number; longitude: number };
type Marker = Point & { label: string; color: string };

/**
 * The delivery map screen has no written address: point to the delivery
 * status under the map instead (QA R4-29).
 */
export const TRACKING_MAP_UNAVAILABLE_MESSAGE =
  "Não conseguimos carregar o mapa agora. Confira a internet. A situação da entrega continua logo abaixo.";

export function mapHtml(markers: Marker[], draggable: boolean, offlineMessage?: string) {
  const payload = JSON.stringify(markers);
  return `<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1" />
<style>${LEAFLET_CSS}</style>
<style>html,body,#map{margin:0;height:100%;background:#e7efe4}
#pediu-map-off{display:none;position:absolute;left:12px;right:12px;bottom:12px;z-index:1000;padding:10px 12px;border-radius:12px;background:#fff;color:#1d1d1b;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2)}</style>
</head><body><div id="map"></div><div id="pediu-map-off" role="status">${offlineMessage ?? (draggable ? MAP_UNAVAILABLE_MESSAGE : ROUTE_MAP_UNAVAILABLE_MESSAGE)}</div>
<script>${LEAFLET_JS}</script>
<script>
// Leaflet ships inside the app (no unpkg, QA R3-33); only the tiles need the internet.
// Set once the map is drawn: frames the points above the notice, so it does
// not cover a point and its name (QA R4-29). Works whichever comes first.
let makeRoom = null;
function roomBelow() {
  const off = document.getElementById('pediu-map-off');
  return off.style.display === 'block' ? off.offsetHeight + 24 : 16;
}
function showMapOff() {
  const off = document.getElementById('pediu-map-off');
  if (off.style.display === 'block') return;
  off.style.display = 'block';
  if (makeRoom) makeRoom();
}
if (typeof L === 'undefined') { showMapOff(); throw new Error('map unavailable'); }
L.Icon.Default.imagePath = '';
L.Icon.Default.mergeOptions(${JSON.stringify(LEAFLET_ICONS)});
const markers = ${payload};
const first = markers[0] || { latitude: -23.55, longitude: -46.63 };
const map = L.map('map', { zoomControl: true }).setView([first.latitude, first.longitude], 16);
// One point: shift it up once when the notice appears (the pin may have been moved).
makeRoom = () => {
  if (roomBelow() > 16) map.panBy([0, roomBelow() / 2], { animate: false });
};
let tilesLoaded = 0;
let tilesFailed = 0;
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' })
  .on('tileload', () => { tilesLoaded += 1; document.getElementById('pediu-map-off').style.display = 'none'; })
  .on('tileerror', () => { tilesFailed += 1; if (!tilesLoaded && tilesFailed >= 2) showMapOff(); })
  .addTo(map);
// No tile at all after a while (slow or blocked network): say so instead of a gray box.
setTimeout(() => { if (!tilesLoaded) showMapOff(); }, 8000);
function send(lat, lng) {
  const message = JSON.stringify({ type: 'pediu-pin', latitude: lat, longitude: lng });
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message);
  else window.parent.postMessage(message, '*');
}
markers.forEach((marker, index) => {
  const movable = ${draggable ? "true" : "false"} && index === 0;
  // Fixed points (store, courier, destination) get their own color and a
  // visible name, so several pins on one map can be told apart.
  const pin = movable || !marker.color
    ? L.marker([marker.latitude, marker.longitude], { draggable: movable }).addTo(map)
    : L.circleMarker([marker.latitude, marker.longitude], { radius: 10, color: '#FFFFFF', weight: 3, fillColor: marker.color, fillOpacity: 1 }).addTo(map);
  pin.bindPopup(marker.label);
  if (markers.length > 1) {
    const name = document.createElement('span');
    name.textContent = marker.label;
    pin.bindTooltip(name, { permanent: true, direction: 'top', offset: [0, movable || !marker.color ? -32 : -10] });
  }
  if (${draggable ? "true" : "false"} && index === 0) {
    pin.on('dragend', () => {
      const next = pin.getLatLng();
      send(next.lat, next.lng);
    });
    map.on('click', (event) => {
      pin.setLatLng(event.latlng);
      send(event.latlng.lat, event.latlng.lng);
    });
  }
});
if (markers.length > 1) {
  // Room for the names above the points: with 24 px, "Loja Simulada 4" was cut
  // at the left edge and "Seu endereço" touched the right one (QA R3-76).
  makeRoom = () => map.fitBounds(markers.map((marker) => [marker.latitude, marker.longitude]), {
    paddingTopLeft: [Math.min(96, map.getSize().x / 4), 48],
    paddingBottomRight: [Math.min(96, map.getSize().x / 4), roomBelow()],
    animate: false,
  });
}
if (markers.length) {
  makeRoom();
}
</script></body></html>`;
}

function readMessage(raw: unknown, onChange?: (point: Point) => void) {
  if (!onChange || typeof raw !== "string") return;
  try {
    const parsed = JSON.parse(raw) as { type?: string; latitude?: number; longitude?: number };
    if (parsed.type !== "pediu-pin") return;
    if (parsed.latitude == null || parsed.longitude == null) return;
    onChange({ latitude: parsed.latitude, longitude: parsed.longitude });
  } catch {
    // Ignore messages from the map tiles.
  }
}

export function PinMap({
  latitude,
  longitude,
  label = "Ponto da entrega",
  anchorKey,
  onChange,
}: {
  latitude: number;
  longitude: number;
  label?: string;
  anchorKey: string | number;
  onChange: (point: Point) => void;
}) {
  const frozen = useRef<{ key: string; html: string } | null>(null);
  const key = String(anchorKey);
  if (!frozen.current || frozen.current.key !== key) {
    frozen.current = {
      key,
      html: mapHtml([{ latitude, longitude, label, color: "#E20D2A" }], true),
    };
  }
  return <MapFrame html={frozen.current.html} onChange={onChange} />;
}

/**
 * `interactive={false}` lets the touch or wheel pass to the page around the map,
 * so a map inside a scrolling screen does not grab the scroll gesture.
 */
export function RouteMap({
  markers,
  interactive = true,
  height = 240,
  offlineMessage,
}: {
  markers: Marker[];
  interactive?: boolean;
  height?: number;
  /** Notice shown when the tiles cannot load; defaults to ROUTE_MAP_UNAVAILABLE_MESSAGE. */
  offlineMessage?: string;
}) {
  // Rebuilt only when the points change, so a parent re-render does not reload the map.
  const key = JSON.stringify(markers);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => mapHtml(markers, false, offlineMessage), [key, offlineMessage]);
  if (!markers.length) {
    return (
      <View style={{ height: Math.min(height, 220), borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#F4F1EC" }}>
        <Text>O mapa aparece quando a entrega tiver um ponto.</Text>
      </View>
    );
  }
  return <MapFrame html={html} interactive={interactive} height={height} />;
}

function MapFrame({
  html,
  onChange,
  interactive = true,
  height = 240,
}: {
  html: string;
  onChange?: (point: Point) => void;
  interactive?: boolean;
  height?: number;
}) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const listener = (event: MessageEvent) => {
      readMessage(typeof event.data === "string" ? event.data : "", (point) =>
        onChangeRef.current?.(point),
      );
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);

  if (Platform.OS === "web") {
    return createElement("iframe", {
      srcDoc: html,
      style: {
        width: "100%",
        height,
        border: 0,
        borderRadius: 16,
        pointerEvents: interactive ? "auto" : "none",
      },
    });
  }

  return (
    <View
      pointerEvents={interactive ? "auto" : "none"}
      style={{ height, borderRadius: 16, overflow: "hidden" }}
    >
      <WebView
        originWhitelist={["*"]}
        source={{ html }}
        onMessage={(event) =>
          readMessage(event.nativeEvent.data, (point) => onChangeRef.current?.(point))
        }
      />
    </View>
  );
}
