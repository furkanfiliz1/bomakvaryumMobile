import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import WebView from 'react-native-webview';
import {
  readViewerEvent,
  viewerUrl,
  type ViewerProps,
} from './placementViewerContract';

const address = new URL(viewerUrl);

export function PlacementViewer({
  snapshot,
  height,
  onEvent,
  onUnavailable,
}: ViewerProps) {
  const web = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const failed = useRef(onUnavailable);
  failed.current = onUnavailable;

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => failed.current(), 18000);
    return () => clearTimeout(timer);
  }, [ready]);

  const {
    plan,
    grouping,
    tanks,
    stocks,
    pairs,
    batches,
    mode,
    roomId,
    rackId,
    tankId,
    sectionId,
  } = snapshot;
  useEffect(() => {
    if (ready)
      web.current?.postMessage(
        JSON.stringify({
          kind: 'inventory',
          inventory: { plan, grouping, tanks, stocks, pairs, batches },
        }),
      );
  }, [ready, plan, grouping, tanks, stocks, pairs, batches]);

  useEffect(() => {
    if (ready)
      web.current?.postMessage(
        JSON.stringify({
          kind: 'focus',
          focus: { mode, roomId, rackId, tankId, sectionId },
        }),
      );
  }, [ready, mode, roomId, rackId, tankId, sectionId]);

  const [expanded, setExpanded] = useState(false);
  return (
    <View style={[{ height }, expanded && local.expanded]}>
      <WebView<object>
        ref={web}
        source={{ uri: viewerUrl }}
        originWhitelist={[address.origin]}
        onShouldStartLoadWithRequest={({ url }) => url === address.href}
        allowsFullscreenVideo
        scrollEnabled={false}
        onError={onUnavailable}
        onHttpError={onUnavailable}
        onMessage={({ nativeEvent }) => {
          if (nativeEvent.url !== address.href) return;
          const event = readViewerEvent(nativeEvent.data);
          if (!event) return;
          if (event.kind === 'ready') setReady(true);
          if (event.kind === 'expanded') setExpanded(event.value);
          onEvent(event);
        }}
        style={local.viewer}
      />
    </View>
  );
}

const local = StyleSheet.create({
  viewer: { backgroundColor: 'transparent' },
  expanded: {
    ...StyleSheet.absoluteFill,
    height: 'auto',
    zIndex: 20,
    backgroundColor: '#10293a',
  },
});
