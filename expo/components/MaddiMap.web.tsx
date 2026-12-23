import { createElement, useEffect, useRef } from "react";
import { View } from "react-native";

import type { MapCommand, MapProps } from "@/lib/map-html";
import { useMap } from "@/lib/use-map";

import { MapFallback } from "./MapFallback";

/** Quick view's map: the same page as on the phone, in a frame. */
export function MaddiMap(props: MapProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const post = (command: MapCommand) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify(command), "*");
  };
  const { html, failed, onEvent } = useMap(props, post);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow) onEventRef.current(event.data);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  if (failed) return <MapFallback message="No pudimos cargar el mapa. Revisa tu conexión." />;
  if (!html) return <MapFallback />;
  return (
    <View style={{ flex: 1 }}>
      {createElement("iframe", {
        ref: frame,
        srcDoc: html,
        title: props.accessibilityLabel,
        style: { border: 0, width: "100%", height: "100%", display: "block" },
      })}
    </View>
  );
}
