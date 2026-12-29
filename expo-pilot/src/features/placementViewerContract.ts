import type { Plan, Published } from '../../../src/v2/types/layout';
import type { PilotData } from './session';

export const viewerUrl =
  process.env.EXPO_PUBLIC_BOM_VIEWER_URL ||
  'https://furkanfiliz1.github.io/bomakvaryumotomasyon/placement-viewer.html';

export type PlacementSnapshot = Pick<
  PilotData,
  'tanks' | 'stocks' | 'pairs' | 'batches'
> & {
  mode: 'front' | '3D';
  plan: Plan;
  grouping?: Published['tankGrouping'];
  roomId: string;
  rackId?: string;
  tankId?: string;
  sectionId?: string;
};

export type ViewerEvent =
  | { kind: 'ready' }
  | { kind: 'tank'; id: string; section?: string; inspect?: boolean }
  | { kind: 'room'; id: string }
  | { kind: 'expanded'; value: boolean };

export type ViewerProps = {
  snapshot: PlacementSnapshot;
  height: number;
  onEvent: (event: ViewerEvent) => void;
  onUnavailable: () => void;
};

export function readViewerEvent(raw: string): ViewerEvent | undefined {
  try {
    const event = JSON.parse(raw);
    if (event?.kind === 'ready') return { kind: 'ready' };
    if (event?.kind === 'expanded' && typeof event.value === 'boolean')
      return { kind: 'expanded', value: event.value };
    if (typeof event?.id !== 'string') return;
    if (event.kind === 'room') return { kind: 'room', id: event.id };
    if (event.kind === 'tank')
      return {
        kind: 'tank',
        id: event.id,
        inspect: event.inspect !== false,
        section: typeof event.section === 'string' ? event.section : undefined,
      };
  } catch {
    return;
  }
}
