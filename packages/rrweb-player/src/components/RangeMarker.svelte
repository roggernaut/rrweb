<script lang="ts">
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
  $: isCurrent = isActive(marker, active);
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
    aria-label={`${markerLabel(marker)}: ${marker.text}`}
    aria-current={isCurrent ? 'true' : undefined}
    data-marker-key={markerKey(marker)}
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

</style>
