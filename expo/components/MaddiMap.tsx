import { useRef, type ComponentType, type Ref } from "react";
import { TurboModuleRegistry, View } from "react-native";
import type * as WebViewModule from "react-native-webview";

import { UPDATE_NEEDED } from "@/lib/device";
import type { MapCommand, MapProps } from "@/lib/map-html";
import { useMap } from "@/lib/use-map";

import { MapFallback } from "./MapFallback";

// Null in an installed build made before maps were added to the app.
type WebViewComponent = ComponentType<WebViewModule.WebViewProps & { ref?: Ref<WebViewModule.WebView> }>;

const WebView: WebViewComponent | null = TurboModuleRegistry?.get("RNCWebViewModule")
  ? require("react-native-webview").WebView
  : null;

/** Maddi's map: billboards as price labels, or a pin to choose a point with. Fills its parent. */
export function MaddiMap(props: MapProps) {
  const view = useRef<WebViewModule.WebView>(null);
  const post = (command: MapCommand) => {
    view.current?.injectJavaScript(`window.__maddi&&window.__maddi(${JSON.stringify(command)});true;`);
  };
  const { html, failed, onEvent } = useMap(props, post);

  if (!WebView) return <MapFallback message={UPDATE_NEEDED} />;
  if (failed) return <MapFallback message="No pudimos cargar el mapa. Revisa tu conexión." />;
  if (!html) return <MapFallback />;
  return (
    <View style={{ flex: 1 }} accessibilityLabel={props.accessibilityLabel}>
      <WebView
        ref={view}
        originWhitelist={["*"]}
        source={{ html, baseUrl: "https://maddi.com.mx" }}
        onMessage={(event) => onEvent(event.nativeEvent.data)}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        overScrollMode="never"
        bounces={false}
        nestedScrollEnabled
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: "transparent" }}
      />
    </View>
  );
}
