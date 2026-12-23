export interface MapPoint {
  latitude: number;
  longitude: number;
}

export interface MapMarker extends MapPoint {
  id: string;
  label: string;
}

export interface MapColors {
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  card: string;
  border: string;
}

export interface MapProps {
  /** Billboards drawn as price labels. */
  markers?: MapMarker[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Where the map looks; changing it moves the map. */
  center?: MapPoint;
  zoom?: number;
  /** A fixed pin in the middle: the person moves the map under it to choose a point. */
  picker?: boolean;
  onCenterChange?: (center: MapPoint) => void;
  /** False for a still map that only shows a place. */
  interactive?: boolean;
  accessibilityLabel: string;
}

export type MapCommand =
  | { type: "markers"; markers: MapMarker[]; fit: boolean }
  | { type: "select"; id: string | null }
  | { type: "center"; latitude: number; longitude: number; zoom?: number };

export type MapEvent =
  | { type: "ready" }
  | { type: "select"; id: string | null }
  | { type: "center"; latitude: number; longitude: number };

// Mexico, for a map with nothing on it yet.
export const DEFAULT_CENTER: MapPoint = { latitude: 23.6345, longitude: -102.5528 };

/** The page a map view shows: Mapbox's dark map, Maddi's price labels, and a message channel in both directions. */
export function mapHtml(options: {
  token: string;
  colors: MapColors;
  center: MapPoint;
  zoom: number;
  picker: boolean;
  interactive: boolean;
}): string {
  const { token, colors, center, zoom, picker, interactive } = options;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link href="https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.css" rel="stylesheet">
<script src="https://api.mapbox.com/mapbox-gl-js/v3.8.0/mapbox-gl.js"></script>
<style>
html,body,#map{margin:0;padding:0;width:100%;height:100%;background:${colors.background};overflow:hidden}
.price{font:600 13px -apple-system,system-ui,Roboto,sans-serif;padding:6px 10px;border-radius:999px;cursor:pointer;
background:${colors.card};color:${colors.foreground};border:1px solid ${colors.border};white-space:nowrap;
box-shadow:0 2px 8px rgba(0,0,0,.5);-webkit-tap-highlight-color:transparent}
.price.on{background:${colors.primary};color:${colors.primaryForeground};border-color:${colors.primary}}

.dot{width:18px;height:18px;border-radius:50%;background:${colors.primary};border:3px solid ${colors.primaryForeground}}
#pin{position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-28px 0 0 -14px;pointer-events:none;display:${picker ? "block" : "none"}}
#pin:before{content:"";position:absolute;left:4px;top:0;width:20px;height:20px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
background:${colors.primary};border:2px solid ${colors.primaryForeground};box-sizing:border-box}
.mapboxgl-ctrl-logo{opacity:.6}
</style></head><body><div id="map"></div><div id="pin"></div><script>
(function(){
var send=function(m){var s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage(s,"*")};
if(!window.mapboxgl){return}
mapboxgl.accessToken=${JSON.stringify(token)};
var map=new mapboxgl.Map({container:"map",style:"mapbox://styles/mapbox/dark-v11",center:[${center.longitude},${center.latitude}],zoom:${zoom},
interactive:${interactive},attributionControl:false,dragRotate:false,pitchWithRotate:false});
map.addControl(new mapboxgl.AttributionControl({compact:true}));
var markers={},selected=null,moving=false;
function paint(){for(var id in markers){var el=markers[id].getElement();el.classList.toggle("on",id===selected)}}
function setMarkers(list,fit){
for(var id in markers)markers[id].remove();markers={};
list.forEach(function(m){var el=document.createElement("div");
if(m.label){el.className="price";el.textContent=m.label;el.setAttribute("role","button");
el.addEventListener("click",function(e){e.stopPropagation();selected=m.id;paint();send({type:"select",id:m.id})})}else{el.className="dot"}
markers[m.id]=new mapboxgl.Marker({element:el}).setLngLat([m.longitude,m.latitude]).addTo(map)});
paint();
if(fit&&list.length){var b=new mapboxgl.LngLatBounds();list.forEach(function(m){b.extend([m.longitude,m.latitude])});
moving=true;map.fitBounds(b,{padding:56,maxZoom:14,duration:400})}}
window.__maddi=function(m){
if(m.type==="markers")setMarkers(m.markers,m.fit);
if(m.type==="select"){selected=m.id;paint()}
if(m.type==="center"){moving=true;map.easeTo({center:[m.longitude,m.latitude],zoom:m.zoom||map.getZoom(),duration:400})}};
window.addEventListener("message",function(e){try{var m=typeof e.data==="string"?JSON.parse(e.data):e.data;if(m&&m.type)window.__maddi(m)}catch(x){}});
map.on("click",function(){if(selected!==null){selected=null;paint();send({type:"select",id:null})}});
map.on("moveend",function(){if(moving){moving=false;return}var c=map.getCenter();send({type:"center",latitude:c.lat,longitude:c.lng})});
map.on("load",function(){send({type:"ready"})});
})();
</script></body></html>`;
}

export function parseMapEvent(data: unknown): MapEvent | null {
  try {
    const event: unknown = typeof data === "string" ? JSON.parse(data) : data;
    if (!event || typeof event !== "object" || !("type" in event)) return null;
    const type = event.type;
    if (type === "ready" || type === "select" || type === "center") return event as MapEvent;
    return null;
  } catch {
    return null;
  }
}
