import { useEffect, useRef } from 'react';
import {
  viewerUrl,
  type PlacementSnapshot,
  type ViewerEvent,
  type ViewerProps,
} from './placementViewerContract';

type MountedViewer = {
  update: (snapshot: PlacementSnapshot) => void;
  dispose: () => void;
};
type Viewer = {
  mount: (
    container: HTMLDivElement,
    emit: (event: ViewerEvent) => void,
  ) => MountedViewer;
};
type ViewerWindow = Window & { BomPlacementViewer?: Viewer };

let loading: Promise<Viewer> | undefined;

function getViewer() {
  loading ??= loadViewer().catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

async function loadViewer() {
  const address = new URL(viewerUrl, window.location.href);
  const assetPath = new URL('./assets/', address).pathname;
  const response = await fetch(address, {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error('Yerleşim görüntüleyicisi bulunamadı.');
  const page = new DOMParser().parseFromString(
    await response.text(),
    'text/html',
  );
  const assetUrl = (path: string | null | undefined) => {
    if (!path) throw Error('Yerleşim görüntüleyicisinin dosyası bulunamadı.');
    const url = new URL(path, address);
    if (url.origin !== address.origin || !url.pathname.startsWith(assetPath))
      throw Error('Yerleşim dosyası geçersiz.');
    return url.href;
  };
  const scriptUrl = assetUrl(
    page.querySelector('script[type="module"]')?.getAttribute('src'),
  );
  const styles = [...page.querySelectorAll('link[rel="stylesheet"]')].map(
    (node) => assetUrl(node.getAttribute('href')),
  );
  const append = (element: HTMLLinkElement | HTMLScriptElement) =>
    new Promise<void>((resolve, reject) => {
      const failed = () => {
        clearTimeout(timeout);
        reject(Error('Yerleşim dosyası yüklenemedi.'));
      };
      const timeout = setTimeout(failed, 12000);
      element.onload = () => {
        clearTimeout(timeout);
        resolve();
      };
      element.onerror = failed;
      document.head.append(element);
    });
  const links = styles.map((href) =>
    Object.assign(document.createElement('link'), { rel: 'stylesheet', href }),
  );
  const script = Object.assign(document.createElement('script'), {
    type: 'module',
    src: scriptUrl,
    crossOrigin: 'anonymous',
  });
  try {
    await Promise.all([...links, script].map(append));
    const viewer = (window as ViewerWindow).BomPlacementViewer;
    if (!viewer) throw Error('Yerleşim görüntüleyicisi başlatılamadı.');
    return viewer;
  } catch (error) {
    [...links, script].forEach((node) => node.remove());
    throw error;
  }
}

export function PlacementViewer(props: ViewerProps) {
  const element = useRef<HTMLDivElement>(null);
  const mounted = useRef<MountedViewer>(undefined);
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    let disposed = false;
    getViewer()
      .then((viewer) => {
        if (disposed || !element.current) return;
        mounted.current = viewer.mount(element.current, (event) =>
          latest.current.onEvent(event),
        );
        mounted.current.update(latest.current.snapshot);
      })
      .catch(() => {
        if (!disposed) latest.current.onUnavailable();
      });
    return () => {
      disposed = true;
      // ReactDOM owns a separate root inside this host.
      const current = mounted.current;
      mounted.current = undefined;
      if (current) queueMicrotask(current.dispose);
    };
  }, []);
  useEffect(() => {
    mounted.current?.update(props.snapshot);
  }, [props.snapshot]);

  return (
    <div
      ref={element}
      style={
        {
          width: '100%',
          minHeight: props.height,
          '--bom-placement-height': props.height + 'px',
        } as React.CSSProperties
      }
    />
  );
}
