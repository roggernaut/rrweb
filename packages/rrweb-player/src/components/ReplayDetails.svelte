<script lang="ts">
  import { createEventDispatcher, onDestroy, onMount, tick } from 'svelte';
  import type { CaptionSet } from '../annotations';
  import type { DisplayTimelineMarker, EditPermissions } from '../timeline-markers';
  import { allowsEdit, canRemove, canRename, markerKey, markerLabel, shapeOf } from '../timeline-markers';
  import { formatTime } from '../utils';

  export let highContrastCaptions: boolean;
  export let captions: readonly CaptionSet[];
  export let markers: readonly DisplayTimelineMarker[];
  export let activity: readonly { time: number; text: string }[];
  export let idle: readonly (readonly [number, number])[];
  export let duration: number;
  export let position: () => number;
  export let canSeek: boolean;
  export let creatable: boolean;
  export let adjustable: EditPermissions;
  export let removable: EditPermissions;
  export let renamable: EditPermissions;
  export let selectionStart: number | undefined;
  const dispatch = createEventDispatcher<{
    seek: number;
    select: DisplayTimelineMarker;
    point: void;
    start: void;
    end: void;
    clear: void;
    adjust: { marker: DisplayTimelineMarker; timeOffset: number; endOffset: number };
    rename: { marker: DisplayTimelineMarker; text: string };
    remove: DisplayTimelineMarker;
    'pause-playback': void;
  }>();

  const seconds = (time: number) => time / 1000;
  let seekTime: number | undefined;
  onMount(() => { seekTime = seconds(position()); });
  const valid = (value: number | undefined): value is number =>
    value !== undefined && Number.isFinite(value) && value >= 0 && value <= seconds(duration);
  const jump = (ms: number) => dispatch('seek', ms);

  let markerList: HTMLElement;
  let editField: HTMLInputElement;
  let edit:
    | { kind: 'range'; key: string; start: number | undefined; end: number | undefined }
    | { kind: 'name'; key: string; text: string }
    | undefined;
  let editTrigger: HTMLButtonElement | undefined;
  async function openEdit(marker: DisplayTimelineMarker, kind: 'range' | 'name', trigger: HTMLButtonElement) {
    const key = markerKey(marker);
    editTrigger = trigger;
    edit = kind === 'name'
      ? { kind, key, text: marker.text }
      : { kind, key, start: seconds(marker.timeOffset), end: seconds(marker.endOffset ?? marker.timeOffset) };
    await tick();
    editField?.focus();
  }
  function closeEdit() {
    edit = undefined;
    editTrigger?.focus();
    editTrigger = undefined;
  }
  function save(marker: DisplayTimelineMarker) {
    if (edit?.kind === 'name' && edit.text.trim())
      dispatch('rename', { marker, text: edit.text.trim() });
    else if (edit?.kind === 'range' && valid(edit.start) && valid(edit.end) && edit.end > edit.start)
      dispatch('adjust', { marker, timeOffset: edit.start * 1000, endOffset: edit.end * 1000 });
    else return;
    closeEdit();
  }
  function remove(marker: DisplayTimelineMarker) {
    markerList?.querySelector('summary')?.focus();
    dispatch('remove', marker);
  }
  $: if (edit && !markers.some(marker => markerKey(marker) === edit?.key)) {
    markerList?.querySelector('summary')?.focus();
    edit = undefined;
    editTrigger = undefined;
  }

  let speech: SpeechSynthesis | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;
  let readingPaused = false;
  let speechStatus = '';
  let readButton: HTMLButtonElement;
  let view: (Window & typeof globalThis) | undefined;
  let panel: HTMLDivElement;
  onMount(() => {
    view = panel.ownerDocument.defaultView as (Window & typeof globalThis) | undefined;
    if (view?.SpeechSynthesisUtterance) speech = view.speechSynthesis;
  });
  function resetReadingFocus() {
    const focused = (panel?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement;
    if (focused && focused !== readButton && focused.closest('.rr-reading-actions')?.contains(readButton))
      readButton.focus();
  }
  function stopReading() {
    const wasReading = utterance !== undefined;
    utterance = undefined;
    readingPaused = false;
    if (wasReading) {
      resetReadingFocus();
      speech?.cancel();
    }
  }
  function readFrom(index: number, entries: readonly CaptionSet[]) {
    if (!speech || !view || index >= entries.length) return;
    const caption = entries[index];
    const item = new view.SpeechSynthesisUtterance(`${formatTime(caption.start)}. ${caption.text}`);
    const language = panel.closest('[lang]')?.getAttribute('lang');
    if (language) item.lang = language;
    item.onend = () => {
      if (utterance !== item) return;
      utterance = undefined;
      if (index + 1 < entries.length) readFrom(index + 1, entries);
      else resetReadingFocus();
    };
    item.onerror = () => {
      if (utterance !== item) return;
      utterance = undefined;
      readingPaused = false;
      speechStatus = 'Reading aloud is unavailable.';
      resetReadingFocus();
    };
    utterance = item;
    speech.speak(item);
  }
  function read(caption?: CaptionSet) {
    stopReading();
    speechStatus = '';
    dispatch('pause-playback');
    const now = position();
    const next = captions.findIndex(item => item.start > now);
    const index = caption ? captions.indexOf(caption) : (next < 0 ? captions.length : next) - 1;
    readFrom(Math.max(0, index), captions);
  }
  function pauseReading() {
    if (!utterance) return;
    if (readingPaused) speech?.resume();
    else speech?.pause();
    readingPaused = !readingPaused;
  }
  onDestroy(stopReading);
</script>

<div bind:this={panel} class="rr-replay-details">
  {#if canSeek}
    <form on:submit|preventDefault={() => valid(seekTime) && jump(seekTime * 1000)}>
      <label>Playback position (seconds)
        <input type="number" min="0" max={seconds(duration)} step="any" required bind:value={seekTime} />
      </label>
      <button type="submit" disabled={!valid(seekTime)}>Seek</button>
    </form>
  {/if}
  {#if creatable}
    <fieldset>
      <legend>Create selection at the playhead</legend>
      <button type="button" on:click={() => dispatch('point')}>Add point</button>
      <button type="button" on:click={() => dispatch('start')}>Set start</button>
      <button type="button" aria-disabled={selectionStart === undefined} on:click={() => selectionStart !== undefined && dispatch('end')}>Set end</button>
      {#if selectionStart !== undefined}
        <p role="status">Start set to {formatTime(selectionStart)}. Seek past it to set an end.</p>
        <button type="button" on:click={() => dispatch('clear')}>Clear start</button>
      {/if}
    </fieldset>
  {/if}
  {#if captions.length}
    <details open>
      <summary>Transcript ({captions.length})</summary>
      <label class="rr-contrast-setting">
        <input type="checkbox" bind:checked={highContrastCaptions} />
        High contrast captions
      </label>
      {#if speech}
        <div class="rr-reading-actions">
          <button type="button" bind:this={readButton} on:click={() => read()}>Read aloud</button>
          <button type="button" disabled={!utterance} on:click={pauseReading}>{readingPaused ? 'Resume reading' : 'Pause reading'}</button>
          <button type="button" disabled={!utterance} on:click={stopReading}>Stop reading</button>
        </div>
        <span role="status">{speechStatus}</span>
      {/if}
      <ol>
        {#each captions as caption}
          <li>
            {#if canSeek}
              <button type="button" aria-label={`Seek to ${formatTime(caption.start)}`}
                on:click={() => { jump(caption.start); if (utterance) read(caption); }}>
                {formatTime(caption.start)}
              </button>
            {:else}
              <span>{formatTime(caption.start)}</span>
            {/if}
            <span>{caption.text}</span>
          </li>
        {/each}
      </ol>
    </details>
  {/if}
  {#if markers.length}
    <details open bind:this={markerList}>
      <summary>Markers and selections ({markers.length})</summary>
      <ol>
        {#each markers as marker (markerKey(marker))}
          <li>
            <p>
              <button type="button" disabled={!canSeek} on:click={() => dispatch('select', marker)}>
                {formatTime(marker.timeOffset)}{marker.endOffset === undefined ? '' : ` to ${formatTime(marker.endOffset)}`} · {markerLabel(marker)}: {marker.text}
              </button>
            </p>
            <div class="rr-marker-actions">
              {#if canSeek && shapeOf(marker) === 'range' && allowsEdit(marker, adjustable) && marker.movable !== false}
                <button type="button" aria-label={`Edit range: ${marker.text}`}
                  on:click={(event) => openEdit(marker, 'range', event.currentTarget)}>Edit range</button>
              {/if}
              {#if canSeek && canRename(marker, renamable)}
                <button type="button" aria-label={`Rename: ${marker.text}`}
                  on:click={(event) => openEdit(marker, 'name', event.currentTarget)}>Rename</button>
              {/if}
              {#if canSeek && canRemove(marker, removable)}
                <button type="button" aria-label={`Remove: ${marker.text}`} on:click={() => remove(marker)}>Remove</button>
              {/if}
            </div>
            {#if edit?.key === markerKey(marker)}
              <form on:submit|preventDefault={() => save(marker)}>
                {#if edit.kind === 'range'}
                  <label>Start (seconds)<input bind:this={editField} type="number" min="0" max={seconds(duration)} step="any" required bind:value={edit.start} /></label>
                  <label>End (seconds)<input type="number" min="0" max={seconds(duration)} step="any" required bind:value={edit.end} /></label>
                {:else}
                  <label>Marker text<input bind:this={editField} required bind:value={edit.text} /></label>
                {/if}
                <button type="submit" disabled={edit.kind === 'range'
                  ? !valid(edit.start) || !valid(edit.end) || edit.end <= edit.start
                  : !edit.text.trim()}>Save</button>
                <button type="button" on:click={closeEdit}>Cancel</button>
              </form>
            {/if}
          </li>
        {/each}
      </ol>
    </details>
  {/if}
  {#if activity.length}
    <details>
      <summary>Recording activity ({activity.length})</summary>
      <ol>
        {#each activity as entry}
          <li>
            <button type="button" disabled={!canSeek} on:click={() => jump(entry.time)}>{formatTime(entry.time)} · {entry.text}</button>
          </li>
        {/each}
      </ol>
    </details>
  {/if}
  {#if idle.length}
    <details>
      <summary>Inactive periods ({idle.length})</summary>
      <ol>
        {#each idle as [start, end]}
          <li><button type="button" disabled={!canSeek} on:click={() => jump(start)}>{formatTime(start)} to {formatTime(end)}</button></li>
        {/each}
      </ol>
    </details>
  {/if}
</div>

<style>
  .rr-replay-details {
    font: 1rem/1.5 system-ui, sans-serif;
    overflow-wrap: anywhere;
  }
  .rr-replay-details :is(button, input, summary) {
    font: inherit;
    color: inherit;
    min-height: 24px;
  }
  button {
    white-space: normal;
    text-align: start;
  }
  .rr-replay-details :is(button, input, summary):focus-visible {
    outline: 2px solid var(--rr-focus, #4950f6);
    outline-offset: 2px;
  }
  input {
    box-sizing: border-box;
    width: 100%;
  }
  .rr-contrast-setting {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 24px;
  }
  .rr-contrast-setting input {
    width: auto;
  }
  fieldset, form, details, li {
    margin: 0.5rem 0;
  }
  fieldset {
    min-width: 0;
  }
  p {
    margin: 0;
  }
  ol {
    padding-inline-start: 1.5rem;
  }
  .rr-marker-actions, .rr-reading-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }
</style>
