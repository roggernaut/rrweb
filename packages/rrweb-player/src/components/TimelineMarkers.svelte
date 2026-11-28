<script context="module" lang="ts">
  import { pathMatches } from '../timeline-hit';
  /**
   * Whether the markers handle this pointer event, so the track leaves it
   * alone: a press or hover on a marker or its panel, or a drag they follow.
   * The lane is the track's own, where a click seeks and a hover previews.
   * The event's path is read, as a click can remove its own target.
   */
  export function markersHandle(event: Event): boolean {
    const path = event.composedPath();
    const [target] = path;
    if (target instanceof Element && target.matches('.rr-timeline-markers__lane, .rr-timeline-markers__rows-content'))
      return false;
    return pathMatches(event, '.rr-timeline-markers');
  }
  export function markerAt(element: Element): boolean {
    return element.closest('.rr-timeline-markers') !== null;
  }
</script>

<script lang="ts">
  import { onMount, onDestroy, beforeUpdate, afterUpdate, createEventDispatcher, tick } from 'svelte';
  import PointMarker from './PointMarker.svelte';
  import RangeMarker from './RangeMarker.svelte';
  import MarkerPanel from './MarkerPanel.svelte';
  import { groupTimelineMarkers, markerKey, stackTicks, stackWidth, ticksShown } from '../timeline-markers';
  import SeekPreview from './SeekPreview.svelte';
  import { shapeOf } from '../timeline-markers';
  import type { ActiveMarker, DisplayTimelineMarker, TrackWidth } from '../timeline-markers';
  import type { TimelineMarkerChange } from '../types';

  export let markers: readonly DisplayTimelineMarker[];
  /** Where a time offset sits on the timeline, in percent. */
  export let positionOf: (timeOffset: number) => number;
  /** The moment a point on the timeline, in percent, stands for. */
  export let timeOf: (percent: number) => number;
  /** Whether dragging in the lane selects a range, and host ranges move. */
  export let selectable = false;
  export let active: ActiveMarker;
  export let defaultColor: string;
  /** How far below the track the range rows reach, in pixels. */
  export let depth = 0;
  /** How much room above the track point markers placed there need, in pixels. */
  export let above = 0;
  export let chapterTitles = true;
  export let currentChapter: { kind: 'between-chapters' } | { kind: 'in-chapter'; key: string } = { kind: 'between-chapters' };
  export let removable = false;
  export let hoverTime: { kind: 'away' } | { kind: 'over-track'; time: number } = { kind: 'away' };

  const dispatch = createEventDispatcher<{
    select: DisplayTimelineMarker;
    seek: number;
    change: TimelineMarkerChange;
    remove: DisplayTimelineMarker;
    'focus-timeline': void;
  }>();

  let layer: HTMLDivElement;
  let panelElement: HTMLDivElement | undefined;
  let track: TrackWidth = { kind: 'no-layout' };
  const within = (percent: number) => Math.max(0, Math.min(100, percent));

  $: chapters = markers.filter((marker) => shapeOf(marker) === 'chapter');
  $: ranges = markers.filter((marker) => shapeOf(marker) === 'range');
  $: spans = [...ranges, ...chapters];
  const PLACEMENTS = ['below', 'track', 'above'] as const;
  type Placement = (typeof PLACEMENTS)[number];
  const placementOf = (marker: DisplayTimelineMarker): Placement => marker.placement ?? 'below';
  $: groups = PLACEMENTS.flatMap((placement) =>
    groupTimelineMarkers(
      markers.filter((marker) => shapeOf(marker) === 'point' && placementOf(marker) === placement),
      positionOf,
      track,
    ),
  );
  const sameLine = (a: (typeof groups)[number] | undefined, b: (typeof groups)[number]) =>
    a !== undefined && placementOf(a.markers[0]) === placementOf(b.markers[0]);
  const TITLES_PX = 16;
  const MIN_TITLE_PX = 48;
  $: titlesHeight = chapterTitles && chapters.length > 0 ? TITLES_PX : 0;
  $: above = titlesHeight + (groups.some((group) => placementOf(group.markers[0]) === 'above') ? 20 : 0);
  // Hide titles until the track is measured and each title fits its chapter.
  const titleFits = (chapter: DisplayTimelineMarker, at: TrackWidth) =>
    at.kind === 'measured' &&
    ((within(positionOf(chapter.endOffset ?? chapter.timeOffset)) - within(positionOf(chapter.timeOffset))) * at.pixels) / 100 >= MIN_TITLE_PX;
  // Cap a stack's hit area at its neighbours once the track has a measured width.
  const preferredWidth = (list: readonly DisplayTimelineMarker[], id: ActiveMarker) => {
    const shown = ticksShown(list.length);
    return Math.max(20, stackWidth(stackTicks(list, shown, id), list.length - shown, id));
  };
  const hitWidthsOf = (list: typeof groups, at: TrackWidth, id: ActiveMarker) =>
    list.map((group, index) => at.kind === 'no-layout' ? preferredWidth(group.markers, id) : Math.max(9, Math.min(
      preferredWidth(group.markers, id),
      sameLine(list[index - 1], group) ? (group.position - list[index - 1].position) * at.pixels / 100 : Infinity,
      sameLine(list[index + 1], group) ? (list[index + 1].position - group.position) * at.pixels / 100 : Infinity,
    )));
  $: hitWidths = hitWidthsOf(groups, track, active);
  const MIN_BAR_PX = 8;
  // Without a layout, bars have no minimum width.
  const drawnEnd = (start: number, end: number, at: TrackWidth) =>
    Math.max(end, start + (at.kind === 'measured' ? (MIN_BAR_PX / at.pixels) * 100 : 0));
  // Rows depend on the mapping as much as on the ranges and the width.
  function rowsOf(list: readonly DisplayTimelineMarker[], at: TrackWidth, place: typeof positionOf) {
    const ends: number[] = [];
    const rows = new Map<DisplayTimelineMarker, number>();
    for (const marker of [...list].sort((a, b) => a.timeOffset - b.timeOffset)) {
      const start = within(place(marker.timeOffset));
      const free = ends.findIndex((end) => end <= start);
      const row = free === -1 ? ends.length : free;
      ends[row] = drawnEnd(start, within(place(marker.endOffset!)), at);
      rows.set(marker, row);
    }
    return rows;
  }
  const ROW_PX = 12;
  $: rangeRows = rowsOf(ranges, track, positionOf);
  function freeRow(span: readonly number[], list: typeof ranges, rows: typeof rangeRows) {
    const taken = new Set(
      list
        .filter((marker) =>
          within(positionOf(marker.timeOffset)) < drawnEnd(span[0], span[1], track) &&
          drawnEnd(within(positionOf(marker.timeOffset)), within(positionOf(marker.endOffset!)), track) > span[0])
        .map((marker) => rows.get(marker)),
    );
    let row = 0;
    while (taken.has(row)) row += 1;
    return row;
  }
  $: rowsDepth = Math.max(drawn.kind === 'create' ? drawn.row + 1 : 0, ranges.length === 0 ? 0 : Math.max(...rangeRows.values()) + 1) * ROW_PX;
  // Ranges sit closer to the track when there are no point markers below it.
  const LANE_PX = 20;
  const NARROW_LANE_PX = 4;
  $: laneHeight =
    !groups.some((group) => placementOf(group.markers[0]) === 'below') && ranges.length > 0 ? NARROW_LANE_PX : LANE_PX;
  $: depth = rowsDepth + laneHeight - LANE_PX;
  // What a drag draws, once a press becomes one, so a click never changes
  // the layout: a new section's bar in the row it would take, or the moved
  // or resized range's own bar following the pointer. Guide lines run from
  // each end of the bar up through the track, with the moment each stands
  // for, so the ends line up exactly.
  type Drawn =
    | { kind: 'none' }
    | { kind: 'create'; row: number; positions: number[]; times: [number, number] }
    | { kind: 'adjust'; key: string; row: number; positions: number[]; times: [number, number] };
  function drawnBy(current: State, list: typeof ranges, rows: typeof rangeRows): Drawn {
    if (current.kind !== 'gesture' || current.phase !== 'dragging') return { kind: 'none' };
    const moments = times(current.operation, current.at);
    const positions = moments.map(positionOf);
    if (current.operation.kind === 'create')
      return { kind: 'create', row: freeRow(positions, list, rows), positions, times: moments };
    const key = markerKey(current.operation.marker);
    const range = list.find((marker) => markerKey(marker) === key);
    const row = range && rows.get(range);
    return row === undefined ? { kind: 'none' } : { kind: 'adjust', key, row, positions, times: moments };
  }

  function targetOf(key: string, currentGroups: typeof groups, currentRanges: typeof ranges) {
    const range = currentRanges.find((marker) => markerKey(marker) === key);
    if (range)
      return {
        markers: [range],
        position: within((positionOf(range.timeOffset) + positionOf(range.endOffset!)) / 2),
      };
    return currentGroups.find((group) => group.markers.some((marker) => markerKey(marker) === key));
  }
  // A range drawn too short for both end handles and some bar between them
  // keeps only its bar, so a click still selects it and a drag moves it.
  // Before the track is measured, every range keeps its handles.
  const resizable = (marker: DisplayTimelineMarker, at: TrackWidth) =>
    at.kind === 'no-layout' ||
    ((within(positionOf(marker.endOffset!)) - within(positionOf(marker.timeOffset))) * at.pixels) / 100 >= 24;
  const membersOf = (list: readonly DisplayTimelineMarker[]) => list.map(markerKey).join('\n');

  type Operation =
    | { kind: 'create'; grab: number }
    | { kind: 'resize'; marker: DisplayTimelineMarker; fixed: number; offset: number }
    | { kind: 'move'; marker: DisplayTimelineMarker; grab: number };
  type State =
    | { kind: 'preview' }
    | { kind: 'list'; key: string; members: string }
    | {
        kind: 'gesture';
        operation: Operation;
        phase: 'pending' | 'dragging' | 'cancelled';
        pointerId: number;
        startX: number;
        at: number;
        scale: typeof positionOf;
      };
  let state: State = { kind: 'preview' };
  // Track hover and focus independently. The delay lets the pointer cross the gap to the
  // panel.
  type Pointer =
    | { kind: 'away' }
    | { kind: 'trigger' | 'panel' | 'dismissed'; key: string }
    | { kind: 'crossing-gap'; key: string; timer: ReturnType<typeof setTimeout> };
  let pointer: Pointer = { kind: 'away' };
  let focus: { kind: 'none' } | { kind: 'marker' | 'dismissed'; key: string } = { kind: 'none' };
  const pointing = (at: Pointer) => at.kind !== 'away' && at.kind !== 'dismissed';
  // Which of the two moved last, and so shows when both are on a marker.
  let lead: 'pointer' | 'focus' = 'pointer';
  function point(next: Pointer) {
    if (pointer.kind === 'crossing-gap') clearTimeout(pointer.timer);
    pointer = next;
  }
  onDestroy(() => point({ kind: 'away' }));

  // Regrouping invalidates an open list. Changing the edited range or its scale
  // invalidates a drag.
  function reconcile(
    currentGroups: typeof groups,
    currentSpans: typeof spans,
    currentRanges: typeof ranges,
    scale: typeof positionOf,
    editable: boolean,
  ) {
    if (state.kind === 'list') {
      const current = targetOf(state.key, currentGroups, currentSpans);
      if (!current || membersOf(current.markers) !== state.members) state = { kind: 'preview' };
    } else if (state.kind === 'gesture' && state.phase !== 'cancelled') {
      const { operation } = state;
      // The range must still be one a viewer can drag, with the extent the
      // gesture started from.
      const stale = operation.kind !== 'create' && !currentRanges.some((range) =>
        markerKey(range) === markerKey(operation.marker) &&
        range.timeOffset === operation.marker.timeOffset &&
        range.endOffset === operation.marker.endOffset &&
        draggable(range));
      if (!editable || scale !== state.scale || stale) state = { ...state, phase: 'cancelled' };
    }
    if (pointer.kind !== 'away' && !targetOf(pointer.key, currentGroups, currentSpans)) point({ kind: 'away' });
    if (focus.kind !== 'none' && !targetOf(focus.key, currentGroups, currentSpans)) focus = { kind: 'none' };
  }
  // Drawn in the same pass as reconcile, which may cancel the gesture.
  let drawn: Drawn = { kind: 'none' };
  $: {
    reconcile(groups, spans, ranges, positionOf, selectable);
    drawn = drawnBy(state, ranges, rangeRows);
  }

  type Shown =
    | { kind: 'none' }
    | { kind: 'hover' | 'focus'; key: string }
    | { kind: 'list'; key: string };
  const shownBy = (current: State, at: Pointer, focused: typeof focus, last: typeof lead): Shown => {
    if (current.kind === 'list') return current;
    if (current.kind === 'gesture') return { kind: 'none' };
    if (focused.kind === 'marker' && (last === 'focus' || !pointing(at)))
      return { kind: 'focus', key: focused.key };
    return pointing(at) && at.kind !== 'away' ? { kind: 'hover', key: at.key } : { kind: 'none' };
  };
  $: shown = shownBy(state, pointer, focus, lead);
  export let coversCaptions = false;
  $: target = shown.kind === 'none' ? undefined : targetOf(shown.key, groups, spans);
  $: coversCaptions = shown.kind !== 'none' && !!target;

  import { canRemove } from '../timeline-markers';
  const draggable = (marker: DisplayTimelineMarker) => marker.source === 'external' && marker.movable !== false;
  // Hovering a stack shows that list; keyboard focus on a stack shows a
  // summary, and Enter opens the list.
  $: hovered = shown.kind === 'hover' && !!target;
  $: hoverList = hovered && !!target && target.markers.length > 1;

  function enter(key: string) {
    point({ kind: 'trigger', key });
    lead = 'pointer';
  }
  function leave(key: string) {
    if (pointer.kind === 'away' || pointer.key !== key) return;
    // Only a panel the pointer can reach holds it.
    if (!hovered) return point({ kind: 'away' });
    point({ kind: 'crossing-gap', key, timer: setTimeout(() => point({ kind: 'away' }), 300) });
  }
  function focusMarker(key: string) {
    // Focus handed back to a dismissed marker keeps its preview closed.
    if (focus.kind === 'dismissed' && focus.key === key) return;
    focus = { kind: 'marker', key };
    lead = 'focus';
  }
  function blurMarker(key: string) {
    if (focus.kind !== 'none' && focus.key === key) focus = { kind: 'none' };
  }
  function clearPreviews() {
    if (pointer.kind !== 'away') point({ kind: 'dismissed', key: pointer.key });
    if (focus.kind === 'marker') focus = { kind: 'dismissed', key: focus.key };
  }

  function triggerOf(key: string) {
    const first = targetOf(key, groups, spans)?.markers[0];
    return first && Array.from(layer.querySelectorAll<HTMLButtonElement>('.rr-custom-event'))
      .find((button) => button.dataset.markerKey === markerKey(first));
  }
  // Inside a shadow root the document reports the host as focused; the
  // player's own document, which may be an iframe's, says when focus is lost.
  const focusedElement = () =>
    (layer?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement ??
    layer?.ownerDocument.activeElement;

  function activate(list: readonly DisplayTimelineMarker[]) {
    if (state.kind === 'gesture') return;
    if (list.length === 1) {
      closeList();
      dispatch('select', list[0]);
      return;
    }
    const key = markerKey(list[0]);
    if (state.kind === 'list' && state.key === key) {
      closeList();
      return;
    }
    point({ kind: 'away' });
    state = { kind: 'list', key, members: membersOf(list) };
    void tick().then(() =>
      panelElement?.querySelector<HTMLButtonElement>('button.rr-custom-event__choice')?.focus(),
    );
  }
  function closeList() {
    if (state.kind !== 'list') return;
    const trigger = triggerOf(state.key);
    const hadFocus = !!panelElement?.contains(focusedElement());
    state = { kind: 'preview' };
    clearPreviews();
    if (!hadFocus) return;
    if (trigger?.dataset.markerKey) focus = { kind: 'dismissed', key: trigger.dataset.markerKey };
    if (trigger) trigger.focus();
    else dispatch('focus-timeline');
  }
  // The list closes before the host hears of the pick, so whatever the host
  // does next sees a closed panel.
  function choose(marker: DisplayTimelineMarker) {
    if (state.kind === 'list') closeList();
    else clearPreviews();
    dispatch('select', marker);
  }
  // A hover preview can be open with focus elsewhere, so Escape must also reach it there.
  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') closeList();
    else if (event.key === 'Delete' || event.key === 'Backspace') removeFocused(event);
    else scrollPreview(event);
  }
  function removeFocused(event: KeyboardEvent) {
    if (!(event.target instanceof HTMLElement)) return;
    const key = event.target.dataset.markerKey;
    const marker = key && !event.target.hasAttribute('aria-haspopup')
      ? markers.find((item) => markerKey(item) === key)
      : undefined;
    if (!marker || !canRemove(marker, removable)) return;
    event.preventDefault();
    dispatch('remove', marker);
  }
  // A focused marker's preview may hold more text than fits: the up and
  // down arrows, Page Up and Page Down, Home and End scroll it, and the
  // preview stays open. The marker's accessible name carries the full text.
  const SCROLL_KEYS: Record<string, (panel: HTMLElement) => number> = {
    ArrowDown: (panel) => panel.scrollTop + 40,
    ArrowUp: (panel) => panel.scrollTop - 40,
    PageDown: (panel) => panel.scrollTop + panel.clientHeight * 0.9,
    PageUp: (panel) => panel.scrollTop - panel.clientHeight * 0.9,
    Home: () => 0,
    End: (panel) => panel.scrollHeight,
  };
  function scrollPreview(event: KeyboardEvent) {
    const to = SCROLL_KEYS[event.key];
    if (!to || (shown.kind !== 'hover' && shown.kind !== 'focus') || !panelElement || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!(event.target instanceof HTMLElement) || !event.target.dataset.markerKey) return;
    event.preventDefault();
    panelElement.scrollTop = Math.max(0, to(panelElement));
  }
  function closePreviewOnEscape(event: KeyboardEvent) {
    if (event.key === 'Escape' && state.kind === 'preview') clearPreviews();
  }
  function listenForEscape(previewing: boolean) {
    const win = layer?.ownerDocument.defaultView;
    if (!win) return;
    if (previewing) win.addEventListener('keydown', closePreviewOnEscape);
    else win.removeEventListener('keydown', closePreviewOnEscape);
  }
  $: listenForEscape(shown.kind === 'hover' || shown.kind === 'focus');
  onDestroy(() => listenForEscape(false));
  // Listen inside the marker layer so focus changes also work in closed shadow roots and
  // iframes.
  function onFocusin(event: FocusEvent) {
    if (hoverList && shown.kind === 'hover' && target && event.target instanceof Node && panelElement?.contains(event.target)) {
      point({ kind: 'away' });
      state = { kind: 'list', key: shown.key, members: membersOf(target.markers) };
    }
  }
  function onFocusout(event: FocusEvent) {
    const next = event.relatedTarget;
    if (state.kind === 'list' && !(next instanceof Node && layer.contains(next))) {
      state = { kind: 'preview' };
      clearPreviews();
    }
  }

  // Capture on the stable layer so regrouping markers during a drag keeps pointer events
  // flowing.
  const MIN_DRAG_PX = 4;
  // Where the pointer is along the layer, in percent. A layer without a
  // width has no positions, so no gesture starts there.
  const percentAt = (clientX: number): { kind: 'no-layout' } | { kind: 'at'; percent: number } => {
    const bounds = layer.getBoundingClientRect();
    return bounds.width > 0
      ? { kind: 'at', percent: within(((clientX - bounds.left) / bounds.width) * 100) }
      : { kind: 'no-layout' };
  };
  function begin(operation: Operation, at: number, event: PointerEvent) {
    if (!selectable || event.button !== 0 || state.kind === 'gesture') return;
    event.preventDefault();
    clearPreviews();
    state = {
      kind: 'gesture',
      operation,
      phase: 'pending',
      pointerId: event.pointerId,
      startX: event.clientX,
      at,
      scale: positionOf,
    };
    for (const type of GESTURE_EVENTS) layer.addEventListener(type, onGestureEvent);
    try {
      layer.setPointerCapture(event.pointerId);
    } catch {
      // Capture can fail if the pointer leaves before the gesture starts.
      const doc = layer.ownerDocument;
      doc.addEventListener('pointerup', cancelOutside);
      doc.addEventListener('pointercancel', cancelOutside);
    }
  }
  const GESTURE_EVENTS = ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const;
  function onGestureEvent(event: Event) {
    if (event.type === 'pointermove') follow(event as PointerEvent);
    else release(event as PointerEvent);
  }
  function cancelOutside(event: PointerEvent) {
    if (state.kind !== 'gesture' || event.pointerId !== state.pointerId) return;
    state = { kind: 'preview' };
    resetClicks();
    stopListening();
  }
  function stopListening() {
    const doc = layer?.ownerDocument;
    doc?.removeEventListener('pointerup', cancelOutside);
    doc?.removeEventListener('pointercancel', cancelOutside);
    for (const type of GESTURE_EVENTS) layer?.removeEventListener(type, onGestureEvent);
  }
  onDestroy(stopListening);
  function startCreate(event: PointerEvent) {
    const at = percentAt(event.clientX);
    if (at.kind === 'at') begin({ kind: 'create', grab: at.percent }, at.percent, event);
  }
  function startAdjust(marker: DisplayTimelineMarker, part: 'start' | 'end' | 'bar', event: PointerEvent) {
    // Within the timeline, so a range the host set past the end resizes to
    // the part the recording covers.
    const start = within(positionOf(marker.timeOffset));
    const end = within(positionOf(marker.endOffset!));
    const at = percentAt(event.clientX);
    if (at.kind === 'no-layout') return;
    begin(
      part === 'bar' ? { kind: 'move', marker, grab: at.percent }
      // Held where it was grabbed, so the end does not jump to the pointer.
      : { kind: 'resize', marker, fixed: part === 'start' ? end : start, offset: (part === 'start' ? start : end) - at.percent },
      at.percent,
      event,
    );
  }
  function follow(event: PointerEvent) {
    if (state.kind !== 'gesture' || event.pointerId !== state.pointerId) return;
    const moved = Math.abs(event.clientX - state.startX) >= MIN_DRAG_PX;
    const at = percentAt(event.clientX);
    state = {
      ...state,
      phase: state.phase === 'pending' && moved ? 'dragging' : state.phase,
      // A layer that lost its width keeps the last position.
      at: at.kind === 'at' ? at.percent : state.at,
    };
  }
  function release(event: PointerEvent) {
    if (state.kind !== 'gesture' || event.pointerId !== state.pointerId) return;
    follow(event);
    const done = state;
    state = { kind: 'preview' };
    stopListening();
    // Intervening clicks outside the lane break the double-click sequence.
    if (!(done.kind === 'gesture' && done.phase === 'pending' && done.operation.kind === 'create' && event.type === 'pointerup'))
      resetClicks();
    if (event.type !== 'pointerup' || done.kind !== 'gesture' || done.phase === 'cancelled') return;
    const { operation } = done;
    if (done.phase === 'pending') {
      if (operation.kind === 'create') clickLane(event, done.at);
      // The host may have changed its text since the press.
      else if (operation.kind === 'move')
        activate([ranges.find((range) => markerKey(range) === markerKey(operation.marker)) ?? operation.marker]);
      return;
    }
    const [timeOffset, endOffset] = times(operation, done.at);
    if (operation.kind === 'create') dispatch('change', { type: 'create', timeOffset, endOffset });
    else dispatch('change', { type: 'adjust', id: operation.marker.id, timeOffset, endOffset });
  }
  // Use the gesture coordinates so a second click selects the same timeline position.
  let clicks:
    | { kind: 'idle' }
    | { kind: 'awaiting-second'; time: number; x: number; y: number } = { kind: 'idle' };
  const LANE = '.rr-timeline-markers__lane, .rr-timeline-markers__rows-content';
  // Inside a shadow root the document sees only the host, so the root
  // itself tells lane presses from others there, and the document decides
  // only for presses outside the root.
  const watchedRoots = () => {
    const root = layer?.getRootNode();
    return root instanceof ShadowRoot ? [layer.ownerDocument, root] : layer ? [layer.ownerDocument] : [];
  };
  function pressElsewhere(event: Event) {
    const path = event.composedPath();
    const root = layer.getRootNode();
    if (event.currentTarget !== root && root instanceof ShadowRoot && path.includes(root.host)) return;
    const [origin] = path;
    if (!(origin instanceof Element && origin.matches(LANE))) resetClicks();
  }
  function resetClicks() {
    if (clicks.kind === 'awaiting-second')
      for (const target of watchedRoots()) target.removeEventListener('pointerdown', pressElsewhere, true);
    clicks = { kind: 'idle' };
  }
  onDestroy(resetClicks);
  function clickLane(event: PointerEvent, at: number) {
    const double =
      clicks.kind === 'awaiting-second' &&
      event.timeStamp - clicks.time < 500 &&
      Math.abs(event.clientX - clicks.x) < 6 &&
      Math.abs(event.clientY - clicks.y) < 6;
    resetClicks();
    if (double) {
      dispatch('change', { type: 'create', timeOffset: timeOf(at) });
      return;
    }
    clicks = { kind: 'awaiting-second', time: event.timeStamp, x: event.clientX, y: event.clientY };
    for (const target of watchedRoots()) target.addEventListener('pointerdown', pressElsewhere, true);
    dispatch('seek', at);
  }
  /** The moments a gesture covers, as [start, end] milliseconds. */
  function times(operation: Operation, at: number): [number, number] {
    if (operation.kind === 'move') {
      // The range keeps its duration and stays within the recording, also
      // where the compressed timeline draws idle time narrower. A range the
      // host set past the end moves as the part the recording covers.
      const total = timeOf(100);
      const start = Math.min(operation.marker.timeOffset, total);
      const end = Math.min(operation.marker.endOffset!, total);
      const shift = Math.max(-start, Math.min(total - end, timeOf(at) - timeOf(operation.grab)));
      return [start + shift, end + shift];
    }
    const from = operation.kind === 'create' ? operation.grab : operation.fixed;
    const to = operation.kind === 'resize' ? within(at + operation.offset) : at;
    const [a, b] = from <= to ? [from, to] : [to, from];
    return [timeOf(a), timeOf(b)];
  }

  // Regrouping or new markers can replace the focused button, which loses
  // focus. Focus then moves to the same marker's stack, or to the timeline.
  // Focus the viewer moved elsewhere stays there. (A list's choices survive
  // text changes, and a list closes when its members change.)
  let restoration: { kind: 'none' } | { kind: 'pending'; key: string } = { kind: 'none' };
  beforeUpdate(() => {
    const element = focusedElement();
    // An update can run twice in one flush; the second must not forget
    // what the first saw.
    if (element instanceof HTMLElement && layer?.contains(element) && element.dataset.markerKey)
      restoration = { kind: 'pending', key: element.dataset.markerKey };
  });
  afterUpdate(() => {
    const was = restoration;
    restoration = { kind: 'none' };
    const now = focusedElement();
    if (was.kind === 'none' || (now && now !== layer.ownerDocument.body)) return;
    const next = triggerOf(was.key);
    if (next) next.focus();
    else dispatch('focus-timeline');
  });

  onMount(() => {
    const measure = () => {
      const pixels = layer.clientWidth;
      track = pixels > 0 ? { kind: 'measured', pixels } : { kind: 'no-layout' };
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      const win = layer.ownerDocument.defaultView ?? window;
      win.addEventListener('resize', measure);
      return () => win.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(layer);
    return () => observer.disconnect();
  });
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
  bind:this={layer}
  class="rr-timeline-markers"
  data-gesture={state.kind === 'gesture' && state.phase !== 'cancelled' ? state.operation.kind : undefined}
  style:--rr-marker-rows={`${rowsDepth}px`}
  style:--rr-marker-lane={`${laneHeight}px`}
  style:--rr-chapter-titles={`${titlesHeight}px`}
  on:keydown={onKeydown}
  on:focusin={onFocusin}
  on:focusout={onFocusout}
>
  {#if selectable}
    <div class="rr-timeline-markers__lane" aria-hidden="true" on:pointerdown={startCreate} />
  {/if}
  {#if ranges.length > 0 || drawn.kind === 'create'}
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div
      class="rr-timeline-markers__rows-content"
      on:pointerdown={(event) => { if (event.target === event.currentTarget) startCreate(event); }}
    >
      {#each [...rangeRows] as [marker, row] (markerKey(marker))}
        <RangeMarker
          {marker}
          start={drawn.kind === 'adjust' && drawn.key === markerKey(marker) ? drawn.positions[0] : within(positionOf(marker.timeOffset))}
          end={drawn.kind === 'adjust' && drawn.key === markerKey(marker) ? drawn.positions[1] : within(positionOf(marker.endOffset ?? marker.timeOffset))}
          top={row * ROW_PX + 3}
          movable={selectable && draggable(marker)}
          resizable={resizable(marker, track)}
          removable={canRemove(marker, removable)}
          {active}
          {defaultColor}
          on:click={() => activate([marker])}
          on:mouseenter={() => enter(markerKey(marker))}
          on:mouseleave={() => leave(markerKey(marker))}
          on:focus={() => focusMarker(markerKey(marker))}
          on:blur={() => blurMarker(markerKey(marker))}
          on:grab={({ detail }) => startAdjust(marker, detail.part, detail.event)}
        />
      {/each}
      {#if drawn.kind === 'create'}
        <div
          class="rr-timeline-markers__draft"
          style:top={`${drawn.row * ROW_PX + 3}px`}
          style:left={`${drawn.positions[0]}%`}
          style:width={`${drawn.positions[1] - drawn.positions[0]}%`}
          style:background={defaultColor}
        />
      {/if}
    </div>
  {/if}
  {#each chapters as chapter (markerKey(chapter))}
    {@const start = within(positionOf(chapter.timeOffset))}
    {@const width = within(positionOf(chapter.endOffset ?? chapter.timeOffset)) - start}
    <div
      class="rr-timeline-markers__chapter"
      class:rr-timeline-markers__chapter--hovered={hoverTime.kind === 'over-track' && chapter.timeOffset <= hoverTime.time && hoverTime.time < (chapter.endOffset ?? chapter.timeOffset)}
      data-marker-key={markerKey(chapter)}
      style:left={`${start}%`}
      style:width={`${width}%`}
    />
    {#if chapterTitles && titleFits(chapter, track)}
      <span
        class="rr-timeline-markers__chapter-title"
        class:current={currentChapter.kind === 'in-chapter' && markerKey(chapter) === currentChapter.key}
        aria-hidden="true"
        style:left={`${start}%`}
        style:width={`${width}%`}
      >{chapter.text}</span>
    {/if}
  {/each}
  {#each groups as group, index (markerKey(group.markers[0]))}
    <PointMarker
      {group}
      placement={placementOf(group.markers[0])}
      hitWidth={hitWidths[index]}
      removable={group.markers.length === 1 && canRemove(group.markers[0], removable)}
      expanded={(state.kind === 'list' || hoverList) && target === group}
      {active}
      {defaultColor}
      on:click={() => activate(group.markers)}
      on:mouseenter={() => enter(markerKey(group.markers[0]))}
      on:mouseleave={() => leave(markerKey(group.markers[0]))}
      on:focus={() => focusMarker(markerKey(group.markers[0]))}
      on:blur={() => blurMarker(markerKey(group.markers[0]))}
    />
  {/each}
  {#if drawn.kind !== 'none'}
    {#each [0, 1] as end}
      <SeekPreview
        time={drawn.times[end]}
        position={drawn.positions[end] / 100}
        below={`100% + var(--rr-marker-gap) + var(--rr-marker-lane) + ${drawn.row * ROW_PX + 6}px`}
      />
    {/each}
  {/if}
  {#if shown.kind !== 'none' && target}
    <MarkerPanel
      bind:element={panelElement}
      markers={target.markers}
      position={target.position}
      raised={shapeOf(target.markers[0]) === 'point' && placementOf(target.markers[0]) === 'above' ? 20 + titlesHeight : 0}
      presentation={shown.kind === 'list' || hoverList ? 'list' : shown.kind === 'hover' ? 'hovered-preview' : 'focused-preview'}
      {active}
      {defaultColor}
      {removable}
      on:choose={({ detail }) => choose(detail)}
      on:remove={({ detail }) => dispatch('remove', detail)}
      on:mouseenter={() => pointing(pointer) && pointer.kind !== 'away' && point({ kind: 'panel', key: pointer.key })}
      on:mouseleave={() => pointer.kind !== 'away' && leave(pointer.key)}
    />
  {/if}
</div>

<style>
  .rr-timeline-markers {
    --rr-marker-track: 4px;
    --rr-marker-gap: 1px;
    --rr-marker-panel-gap: 12px;
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .rr-timeline-markers :global(.rr-custom-event-container) { pointer-events: auto; }
  .rr-timeline-markers__rows-content {
    position: absolute;
    top: calc(100% + var(--rr-marker-gap) + var(--rr-marker-lane));
    left: 0;
    right: 0;
    height: var(--rr-marker-rows);
    pointer-events: auto;
    cursor: crosshair;
    touch-action: pan-y;
  }
  /* Leave vertical touch drags available for page scrolling. */
  .rr-timeline-markers__lane {
    position: absolute;
    top: calc(100% + var(--rr-marker-gap));
    left: 0;
    right: 0;
    height: var(--rr-marker-lane);
    pointer-events: auto;
    cursor: crosshair;
    touch-action: pan-y;
  }
  .rr-timeline-markers__chapter {
    position: absolute;
    top: 0;
    height: var(--rr-marker-track);
    box-sizing: border-box;
    border-inline: 1px solid var(--rr-surface, #fff);
    pointer-events: none;
  }
  .rr-timeline-markers__chapter-title {
    position: absolute;
    bottom: calc(100% + 3px);
    box-sizing: border-box;
    padding: 0 3px;
    overflow: hidden;
    color: var(--rr-muted, #6b6b80);
    font: 11px/13px system-ui, sans-serif;
    white-space: nowrap;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .rr-timeline-markers__chapter-title.current {
    color: var(--rr-text, #11103e);
    font-weight: 600;
  }
  .rr-timeline-markers__chapter--hovered {
    top: -2px;
    height: calc(var(--rr-marker-track) + 4px);
    border-radius: 2px;
    background: color-mix(in srgb, var(--rr-text, #11103e) 25%, transparent);
  }
  :global(.rr-player:has(.rr-timeline-markers[data-gesture='create']) *) { cursor: crosshair !important; }
  :global(.rr-player:has(.rr-timeline-markers[data-gesture='move']) *) { cursor: grabbing !important; }
  :global(.rr-player:has(.rr-timeline-markers[data-gesture='resize']) *) { cursor: ew-resize !important; }
  .rr-timeline-markers__draft {
    position: absolute;
    height: 6px;
    border-radius: 2px;
    box-shadow: 0 0 0 2px var(--rr-surface, #fff), 0 0 0 3px currentColor;
    pointer-events: none;
    z-index: 2;
  }
</style>
