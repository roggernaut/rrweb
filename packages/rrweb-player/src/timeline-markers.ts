import type { TimelineMarker } from './features';

export type DisplayTimelineMarker = Readonly<TimelineMarker> & {
  source: 'recorded' | 'external';
  display?: 'tick' | 'dot' | 'chapter';
  placement?: 'below' | 'track' | 'above';
};
export const shapeOf = (
  marker: DisplayTimelineMarker,
): 'point' | 'range' | 'chapter' =>
  marker.endOffset === undefined
    ? 'point'
    : marker.display === 'chapter'
    ? 'chapter'
    : 'range';

/** The track's width in pixels, once layout gives it one. Before that, or
 * while the player is hidden, it has no width to limit markers by. */
export type TrackWidth =
  | { kind: 'no-layout' }
  | { kind: 'measured'; pixels: number };
export type TimelineMarkerGroup = {
  markers: [DisplayTimelineMarker, ...DisplayTimelineMarker[]];
  position: number;
};

export const markerItemsOf = (
  option: { items?: readonly TimelineMarker[] } | undefined,
) => copyTimelineMarkers(option?.items === undefined ? [] : option.items);

/** Validate before changing state; callers retain ownership of their input objects. */
export function copyTimelineMarkers(
  markers: readonly TimelineMarker[],
): TimelineMarker[] {
  // An object or string would otherwise copy as an empty list and clear
  // the markers.
  if (!Array.isArray(markers))
    throw new TypeError('Timeline markers must be an array.');
  const ids = new Set<string>();
  return Array.from(markers, (marker) => {
    if (
      marker == null ||
      typeof marker.id !== 'string' ||
      !marker.id ||
      ids.has(marker.id) ||
      !Number.isFinite(marker.timeOffset) ||
      marker.timeOffset < 0 ||
      (marker.endOffset !== undefined &&
        !(
          Number.isFinite(marker.endOffset) &&
          marker.endOffset > marker.timeOffset
        )) ||
      typeof marker.text !== 'string' ||
      (marker.label !== undefined && typeof marker.label !== 'string') ||
      (marker.color !== undefined && typeof marker.color !== 'string') ||
      (marker.movable !== undefined && typeof marker.movable !== 'boolean') ||
      (marker.kind !== undefined && typeof marker.kind !== 'string')
    )
      throw new TypeError(
        'Timeline markers require unique nonempty IDs, finite nonnegative timeOffset, an endOffset after it if any, string text/label/color/kind, and a boolean movable if any.',
      );
    ids.add(marker.id);
    return {
      id: marker.id,
      timeOffset: marker.timeOffset,
      endOffset: marker.endOffset,
      text: marker.text,
      label: marker.label,
      color: marker.color,
      movable: marker.movable,
      kind: marker.kind,
    };
  });
}

export function markerKey(marker: DisplayTimelineMarker): string {
  return JSON.stringify([marker.source, marker.id]);
}

/** Group relative to the first point, so a dense chain cannot swallow a whole recording. */
export function groupTimelineMarkers(
  markers: readonly DisplayTimelineMarker[],
  positionOf: (timeOffset: number) => number,
  track: TrackWidth,
): TimelineMarkerGroup[] {
  const groups: TimelineMarkerGroup[] = [];
  for (const marker of [...markers].sort(
    (a, b) => a.timeOffset - b.timeOffset,
  )) {
    const position = Math.max(0, Math.min(100, positionOf(marker.timeOffset)));
    const group = groups[groups.length - 1];
    if (
      group &&
      (position === group.position ||
        (track.kind === 'measured' &&
          ((position - group.position) * track.pixels) / 100 < 9))
    ) {
      group.markers.push(marker);
    } else {
      groups.push({ markers: [marker], position });
    }
  }
  return groups;
}

export function markerLabel(marker: DisplayTimelineMarker): string {
  return marker.label ?? 'Timeline marker';
}

export function groupLabel(markers: readonly DisplayTimelineMarker[]): string {
  return markers.length === 1
    ? markerLabel(markers[0])
    : `${markers.length} timeline markers`;
}

/** The ticks a stack shows: all of up to three, or two and a count. */
export const ticksShown = (total: number) => (total <= 3 ? total : 2);

/** The host marker to highlight. An ID no host marker has highlights none. */
export type ActiveMarker = { kind: 'none' } | { kind: 'requested'; id: string };
export const activeMarkerOf = (id: string | null | undefined): ActiveMarker =>
  typeof id === 'string' ? { kind: 'requested', id } : { kind: 'none' };
export const isActive = (marker: DisplayTimelineMarker, active: ActiveMarker) =>
  active.kind === 'requested' &&
  marker.source === 'external' &&
  marker.id === active.id;

/** The markers a stack draws ticks for: its first ones, the active one always among them. */
export function stackTicks(
  markers: readonly DisplayTimelineMarker[],
  tickCount: number,
  active: ActiveMarker,
): DisplayTimelineMarker[] {
  const shown = markers.find((marker) => isActive(marker, active));
  const first = markers.slice(0, tickCount);
  return !shown || first.includes(shown)
    ? first
    : [...markers.slice(0, tickCount - 1), shown];
}

/** How wide a marker's tick is drawn, in pixels: a dot is wider, more so when active. */
export const tickWidth = (marker: DisplayTimelineMarker, active: boolean) =>
  marker.display === 'dot' ? (active ? 10 : 7) : 3;

export function stackWidth(
  ticks: readonly DisplayTimelineMarker[],
  count: number,
  active: ActiveMarker,
): number {
  return (
    ticks.reduce(
      (sum, marker) => sum + tickWidth(marker, isActive(marker, active)),
      0,
    ) +
    (ticks.length - 1) * 2 +
    (count > 0 ? 3 + 6 * (String(count).length + 1) : 0)
  );
}

export const canRemove = (marker: DisplayTimelineMarker, enabled: boolean) =>
  enabled && marker.source === 'external';
