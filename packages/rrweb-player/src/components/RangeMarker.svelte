<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { isActive, markerKey, markerLabel } from '../timeline-markers';
  import type { ActiveMarker, DisplayTimelineMarker } from '../timeline-markers';

  export let marker: DisplayTimelineMarker;
  /** Where the range starts and ends, in percent of the timeline. */
  export let start: number;
  export let end: number;
  /** Where it sits in the rows below the track, in pixels. */
  export let top: number;
  export let active: ActiveMarker;
  export let defaultColor: string;
  export let movable: boolean;
  /** Whether its ends can be dragged; a short range keeps only its bar. */
  export let resizable = true;
  export let removable = false;

  $: isCurrent = isActive(marker, active);
  const EDGES = ['start', 'end'] as const;
  const dispatch = createEventDispatcher<{
    grab: { part: 'start' | 'end' | 'bar'; event: PointerEvent };
  }>();
  function grab(part: 'start' | 'end' | 'bar', event: PointerEvent) {
    if (movable) dispatch('grab', { part, event });
  }
</script>

<div
  class="rr-custom-event-container rr-custom-event-container--range"
  style:left={`${start}%`}
  style:width={`${end - start}%`}
  style:top={`${top}px`}
>
  <button
    type="button"
    class="rr-custom-event"
    class:rr-custom-event--movable={movable}
    aria-label={`${markerLabel(marker)}: ${marker.text}`}
    aria-current={isCurrent ? 'true' : undefined}
    aria-keyshortcuts={removable ? 'Delete' : undefined}
    data-marker-key={markerKey(marker)}
    on:pointerdown={(event) => grab('bar', event)}
    on:mousedown|preventDefault
    on:click
    on:mouseenter
    on:mouseleave
    on:focus
    on:blur
  >
    <span
      class="rr-custom-event__range"
      class:rr-custom-event__range--active={isCurrent}
      style:background={marker.color ?? defaultColor}
    />
  </button>
  {#if movable && resizable}
    {#each EDGES as edge}
      <!-- The range button provides the keyboard target for the pointer handles. -->
      <span
        class="rr-custom-event__edge rr-custom-event__edge--{edge}"
        aria-hidden="true"
        on:pointerdown={(event) => grab(edge, event)}
      />
    {/each}
  {/if}
</div>

<style>
  .rr-custom-event-container {
    position: absolute;
    height: 6px;
    min-width: 8px;
    z-index: 1;
  }

  .rr-custom-event {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }
  /* The invisible band enlarges the hit area around the thin range bar. */
  .rr-custom-event::before {
    content: '';
    position: absolute;
    inset: -3px 0;
  }
  .rr-custom-event--movable { cursor: grab; touch-action: pan-y; }
  .rr-custom-event:focus-visible {
    outline: 2px solid rgb(73, 80, 246);
    outline-offset: 2px;
    border-radius: 3px;
  }

  /* Inset a pixel at each end, so ranges that meet still read as two. */
  .rr-custom-event__range {
    position: absolute;
    left: 1px;
    right: 1px;
    top: 0;
    height: 100%;
    border-radius: 2px;
  }
  .rr-custom-event__range--active { top: -2px; height: calc(100% + 4px); border-radius: 3px; }

  .rr-custom-event__edge {
    position: absolute;
    top: -3px;
    width: 8px;
    height: 12px;
    cursor: ew-resize;
    touch-action: pan-y;
    z-index: 1;
  }
  /* Inside the bar, so the ends of ranges that meet never overlap. */
  .rr-custom-event__edge--start { left: 0; }
  .rr-custom-event__edge--end { right: 0; }
</style>
