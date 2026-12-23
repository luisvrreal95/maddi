import { useEffect, useMemo, useRef, useState } from "react";

import { getMapConfig } from "@/lib/api.gen";
import {
  DEFAULT_CENTER,
  mapHtml,
  parseMapEvent,
  type MapCommand,
  type MapEvent,
  type MapProps,
} from "@/lib/map-html";
import { useThemeColors } from "@/lib/theme";

let tokenRequest: Promise<string> | null = null;

function mapToken(): Promise<string> {
  tokenRequest ??= getMapConfig().then(
    (config) => config.mapboxToken,
    (error: unknown) => {
      tokenRequest = null;
      throw error;
    },
  );
  return tokenRequest;
}

/**
 * Everything a map view needs on either platform: the page to show, what to do with its messages, and the
 * commands that keep it in step with the props. `post` delivers one command to the page.
 */
export function useMap(props: MapProps, post: (command: MapCommand) => void) {
  const colors = useThemeColors();
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const postRef = useRef(post);
  postRef.current = post;
  const propsRef = useRef(props);
  propsRef.current = props;
  // The page is built once; later changes travel as commands.
  const first = useRef({ center: props.center ?? DEFAULT_CENTER, zoom: props.zoom ?? (props.center ? 14 : 4) });

  useEffect(() => {
    let live = true;
    mapToken().then(
      (value) => live && setToken(value),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const html = useMemo(
    () =>
      token
        ? mapHtml({
            token,
            colors,
            center: first.current.center,
            zoom: first.current.zoom,
            picker: Boolean(props.picker),
            interactive: props.interactive !== false,
          })
        : null,
    [token, colors, props.picker, props.interactive],
  );

  const markers = props.markers;
  const markerKey = useMemo(() => (markers ?? []).map((m) => `${m.id}:${m.label}:${m.latitude}:${m.longitude}`).join("|"), [markers]);
  useEffect(() => {
    if (ready) postRef.current({ type: "markers", markers: propsRef.current.markers ?? [], fit: !propsRef.current.center });
  }, [ready, markerKey]);

  useEffect(() => {
    if (ready) postRef.current({ type: "select", id: props.selectedId ?? null });
  }, [ready, props.selectedId]);

  const latitude = props.center?.latitude;
  const longitude = props.center?.longitude;
  const reported = useRef<{ latitude: number; longitude: number } | null>(null);
  useEffect(() => {
    if (!ready || latitude === undefined || longitude === undefined) return;
    // A centre the map itself just reported is already on screen.
    if (reported.current && reported.current.latitude === latitude && reported.current.longitude === longitude) return;
    postRef.current({ type: "center", latitude, longitude, zoom: 16 });
  }, [ready, latitude, longitude]);

  const onEvent = (data: unknown) => {
    const event: MapEvent | null = parseMapEvent(data);
    if (!event) return;
    if (event.type === "ready") setReady(true);
    if (event.type === "select") propsRef.current.onSelect?.(event.id);
    if (event.type === "center") {
      reported.current = { latitude: event.latitude, longitude: event.longitude };
      propsRef.current.onCenterChange?.({ latitude: event.latitude, longitude: event.longitude });
    }
  };

  return { html, failed, onEvent };
}
