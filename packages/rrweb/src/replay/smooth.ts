import {
  EventType,
  IncrementalSource,
  MouseInteractions,
  ReplayerEvents,
} from '@rrweb/types';
import type {
  DocumentDimension,
  eventWithTime,
  fullSnapshotEvent,
  scrollData,
} from '@rrweb/types';
import { getBaseDimension } from '../utils';
import type { playerConfig } from '../types';
import type { Replayer } from './index';

export type CursorSample = {
  t: number;
  x: number;
  y: number;
  id: number;
  /** A discontinuous pointer placement begins a new interpolation interval. */
  jump?: boolean;
};
export type ScrollGlide =
  // the next scroll is at the same time, so there is nothing to glide
  | { kind: 'instant'; x: number; y: number }
  | {
      kind: 'timed';
      fx: number;
      fy: number;
      tx: number;
      ty: number;
      t0: number;
      t1: number;
    };

export type SmoothMode = { cursor: boolean; scroll: boolean };

export const smoothMode = (
  config: Pick<playerConfig, 'cursor' | 'smoothScroll'>,
): SmoothMode => ({
  cursor: config.cursor?.smooth === true,
  scroll: config.smoothScroll === true,
});

/**
 * How the replayer casts an event: from its timer, synchronously during a
 * seek with a Flush to follow, or synchronously for an added past event.
 */
export type CastPhase = 'timer' | 'seek' | 'catch-up';

/** Gap between samples beyond which the cursor is treated as resting. */
export const REST_GAP_MS = 250;
/** Time a resting cursor takes to reach the next sample. */
export const TRAVEL_MS = 140;
/** Scroll samples further apart than this are not interpolated. */
export const SCROLL_GLIDE_MAX_GAP_MS = 400;
/** How often drifted scroll positions are re-applied. */
export const SCROLL_GUARD_MS = 200;
export const TRAIL_HEAD_SCALE = 1.3;

/** Smoothed cursor speed; falls faster than it rises so the halo recovers quickly. */
export const smoothSpeed = (prev: number, v: number) =>
  prev + (v - prev) * (v < prev ? 0.5 : 0.3);

export const haloScale = (v: number) =>
  Math.max(0.2, 1 / (1 + 3 * v)).toFixed(2);

/** Cubic Hermite from p1 to p2 with tangents m1, m2 already scaled to the segment. */
const hermite = (p1: number, p2: number, m1: number, m2: number, u: number) => {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * p1 +
    (u3 - 2 * u2 + u) * m1 +
    (3 * u2 - 2 * u3) * p2 +
    (u3 - u2) * m2
  );
};

const easeInOut = (u: number) =>
  u < 0.5 ? 2 * u * u : 1 - ((2 - 2 * u) * (2 - 2 * u)) / 2;

export type CursorPosition<S extends CursorSample> =
  | { kind: 'empty' }
  | { kind: 'waiting' }
  | {
      kind: 'holding';
      reason: 'end-of-data' | 'other-space' | 'resting';
      sample: S;
    }
  | { kind: 'interpolating'; sample: S };

/**
 * Interpolated cursor position at time t from samples sorted by t. Samples are
 * only blended when `sameSpace` says their coordinates are comparable.
 */
export function cursorAt<S extends CursorSample>(
  s: S[],
  t: number,
  sameSpace: (a: S, b: S) => boolean = () => true,
): CursorPosition<S> {
  if (!s.length) return { kind: 'empty' };
  if (t < s[0].t) return { kind: 'waiting' };
  let lo = 0;
  let hi = s.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  const a = s[lo];
  const b = s[lo + 1] as S | undefined;
  if (!b) return { kind: 'holding', reason: 'end-of-data', sample: a };
  if (!sameSpace(a, b))
    return { kind: 'holding', reason: 'other-space', sample: a };
  const dt = b.t - a.t;
  if (dt > REST_GAP_MS) {
    const leave = b.t - TRAVEL_MS;
    if (t < leave) return { kind: 'holding', reason: 'resting', sample: a };
    const u = easeInOut((t - leave) / TRAVEL_MS);
    return {
      kind: 'interpolating',
      sample: { ...a, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u },
    };
  }
  if (!dt) return { kind: 'interpolating', sample: b };
  const u = (t - a.t) / dt;
  const p = s[lo - 1];
  const n = s[lo + 2];
  // Velocities at a and b from the neighbouring samples, so uneven sample
  // spacing does not turn into speed changes along the path.
  const p0 = p && sameSpace(p, a) && a.t - p.t <= REST_GAP_MS ? p : a;
  const p3 = n && sameSpace(b, n) && n.t - b.t <= REST_GAP_MS ? n : b;
  const vx1 = ((b.x - p0.x) / (b.t - p0.t)) * dt;
  const vy1 = ((b.y - p0.y) / (b.t - p0.t)) * dt;
  const vx2 = ((p3.x - a.x) / (p3.t - a.t)) * dt;
  const vy2 = ((p3.y - a.y) / (p3.t - a.t)) * dt;
  return {
    kind: 'interpolating',
    sample: {
      ...a,
      x: hermite(a.x, b.x, vx1, vx2, u),
      y: hermite(a.y, b.y, vy1, vy2, u),
    },
  };
}

/** Appends samples to a buffer sorted by t, re-sorting only when batches overlap. */
export function queueSamples(s: CursorSample[], add: CursorSample[]) {
  const n = s.length;
  s.push(...add);
  if (n && add.length && s[n - 1].t > s[n].t) s.sort((a, b) => a.t - b.t);
}

/**
 * Index of the first sample to keep at t: the last two at or before t stay,
 * so the curve after a seek or resume keeps the control point before the
 * pointer.
 */
export function headAt(s: CursorSample[], t: number) {
  let i = 0;
  while (i < s.length && s[i].t <= t) i++;
  return Math.max(0, i - 2);
}

/** Retired samples are dropped from the buffer in one go past this many. */
const COMPACT_AT = 1024;

type ScrollEvent = eventWithTime & { data: scrollData };

/** The glide from one scroll to the next on the same target. */
export function glideBetween(from: ScrollEvent, to: ScrollEvent): ScrollGlide {
  if (to.timestamp <= from.timestamp)
    return { kind: 'instant', x: to.data.x, y: to.data.y };
  return {
    kind: 'timed',
    fx: from.data.x,
    fy: from.data.y,
    tx: to.data.x,
    ty: to.data.y,
    t0: from.timestamp,
    t1: to.timestamp,
  };
}

export function glideAt(g: ScrollGlide, t: number) {
  if (g.kind === 'instant') return { x: g.x, y: g.y, done: true };
  const u = Math.min(1, Math.max(0, (t - g.t0) / (g.t1 - g.t0)));
  return {
    x: g.fx + (g.tx - g.fx) * u,
    y: g.fy + (g.ty - g.fy) * u,
    done: u >= 1,
  };
}

export type NextScroll =
  | { kind: 'next'; event: ScrollEvent }
  | { kind: 'awaiting-event' }
  | { kind: 'rest-gap' }
  // a new page reuses node ids, so its scroll is not the old page's
  | { kind: 'snapshot-boundary' };

export function findNextScroll(
  events: eventWithTime[],
  e: eventWithTime,
  id: number,
): NextScroll {
  let lo = 0;
  let hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (events[mid].timestamp <= e.timestamp) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < events.length; i++) {
    const n = events[i];
    if (n.timestamp - e.timestamp > SCROLL_GLIDE_MAX_GAP_MS)
      return { kind: 'rest-gap' };
    if (n.type === EventType.FullSnapshot) return { kind: 'snapshot-boundary' };
    if (
      n.type === EventType.IncrementalSnapshot &&
      n.data.source === IncrementalSource.Scroll &&
      n.data.id === id
    )
      return { kind: 'next', event: n as ScrollEvent };
  }
  return { kind: 'awaiting-event' };
}

/** Strokes pts as segments whose width grows from 0 at pts[0] to TRAIL_HEAD_SCALE * lineWidth at the last point. */
export function drawTaperedTrail(
  ctx: Pick<
    CanvasRenderingContext2D,
    'beginPath' | 'moveTo' | 'lineTo' | 'stroke'
  > & { lineWidth: number },
  pts: Array<{ x: number; y: number }>,
  lineWidth: number,
) {
  const headWidth = lineWidth * TRAIL_HEAD_SCALE;
  const last = pts.length - 1;
  for (let i = 1; i <= last; i++) {
    ctx.beginPath();
    ctx.lineWidth = (headWidth * i) / last;
    ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
    ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
}

type PointerRecord =
  | { kind: 'irrelevant' }
  | {
      kind: 'unavailable';
      reason: 'empty-batch' | 'no-target' | 'no-coordinates';
    }
  | { kind: 'samples'; samples: CursorSample[] };

const pointerRecord = (e: eventWithTime): PointerRecord => {
  if (e.type !== EventType.IncrementalSnapshot) return { kind: 'irrelevant' };
  const d = e.data;
  if ('positions' in d) {
    if (!d.positions.length)
      return { kind: 'unavailable', reason: 'empty-batch' };
    const samples = d.positions
      .filter((p) => p.id !== -1)
      .map((p) => ({
        t: e.timestamp + p.timeOffset,
        x: p.x,
        y: p.y,
        id: p.id,
      }));
    return samples.length
      ? { kind: 'samples', samples }
      : { kind: 'unavailable', reason: 'no-target' };
  }
  if (d.source !== IncrementalSource.MouseInteraction)
    return { kind: 'irrelevant' };
  if (d.id === -1) return { kind: 'unavailable', reason: 'no-target' };
  if (typeof d.x !== 'number' || typeof d.y !== 'number')
    return { kind: 'unavailable', reason: 'no-coordinates' };
  return {
    kind: 'samples',
    samples: [
      {
        t: e.timestamp,
        x: d.x,
        y: d.y,
        id: d.id,
        jump: d.type === MouseInteractions.TouchStart,
      },
    ],
  };
};

const cursorSamples = (e: eventWithTime) => {
  const r = pointerRecord(e);
  return r.kind === 'samples' ? r.samples : [];
};

type Space = { doc: Document; base: DocumentDimension };

type Placement = { kind: 'measured'; doc: Document } | { kind: 'fallback' };

/**
 * Where a recorded scroll position stands. Corrections come only from the
 * scrolls and snapshots the replayer casts. Only an unchecked one is tried:
 * one whose page has changed layout since it fell short. The viewer owns
 * the scroll once they scroll, and the correction is released.
 */
type ScrollCorrection =
  // a seek applies the scroll at Flush, so its outcome is read then
  | { kind: 'awaiting-flush'; x: number; y: number }
  | { kind: 'unchecked'; x: number; y: number }
  // the page stopped short; waits for a layout change
  | { kind: 'awaiting-layout'; x: number; y: number }
  // its target is missing; waits for a layout change
  | { kind: 'unavailable'; x: number; y: number }
  // a glide sets the target until its next scroll, which replaces this
  | { kind: 'awaiting-glide' }
  | { kind: 'settled' }
  | { kind: 'released' };

/**
 * Input with which the viewer can scroll the replayed page. It hands a target
 * to the viewer only once a scroll follows it.
 */
const VIEWER_INPUT = ['wheel', 'touchmove', 'keydown', 'pointerdown'];

/** A seek sample's space, read again at Flush, which may create its target. */
type ProvisionalSpace =
  | { kind: 'measured'; space: Space }
  | { kind: 'unmeasured' };

const LAYOUT_SOURCES = new Set([
  IncrementalSource.Mutation,
  IncrementalSource.ViewportResize,
  IncrementalSource.StyleSheetRule,
  IncrementalSource.StyleDeclaration,
  IncrementalSource.AdoptedStyleSheet,
]);

type CorrectionLoop =
  | { kind: 'idle' }
  | { kind: 'waiting'; timeout: ReturnType<typeof setTimeout> };

type Lifecycle =
  | { kind: 'stopped' }
  | { kind: 'running'; player: 'playing' | 'live'; raf: number };

type CursorTracking =
  | { kind: 'uninitialized' }
  | {
      kind: 'tracking';
      last: { x: number; y: number; t: number };
      speed: number;
    };

/**
 * Drives the cursor.smooth and smoothScroll options from the replayer's events:
 * rebuilds its state on Start, follows casts after that, and moves the cursor
 * and scroll offsets every animation frame while playing.
 */
export class SmoothReplay {
  private samples: CursorSample[] = [];
  private corrections = new Map<number, ScrollCorrection>();
  private correctionLoop: CorrectionLoop = { kind: 'idle' };
  /**
   * Documents whose image and font loads, viewer input and scrolls are
   * listened to: the replayed page and the iframes scrolls are corrected in.
   */
  private pages = new Map<Document, FontFaceSet | undefined>();
  private viewerInput: 'none' | 'awaiting-scroll' = 'none';
  private gliding = new Set<number>();
  private head = 0;
  private lifecycle: Lifecycle = { kind: 'stopped' };
  private tracking: CursorTracking = { kind: 'uninitialized' };
  /**
   * Document and iframe offset of each sample, recorded when it is cast or
   * reached, so they still apply after its target is removed.
   */
  private spaces = new WeakMap<CursorSample, Space>();
  /** Spaces measured while seeking, before Flush updated the page. */
  private provisional = new Map<CursorSample, ProvisionalSpace>();
  /** Samples queued from each pointer event, so a cast never queues them twice. */
  private queued = new WeakMap<eventWithTime, CursorSample[]>();
  /** Last scroll applied to each target, from which its glide is derived. */
  private lastScroll = new Map<number, ScrollEvent>();
  /* Full snapshot times bound interpolation. A checkout can rebuild the same page. */
  private snapshots: number[] = [];
  mode: SmoothMode = { cursor: false, scroll: false };

  constructor(
    private replayer: Replayer,
    private mouse: HTMLElement,
    private drawTrail: (p: { x: number; y: number }) => void,
  ) {
    replayer.on(ReplayerEvents.Start, () => this.seed());
    // A seek back replays earlier moments, so their spaces are measured
    // again. This runs before the replay up to the seek records new ones.
    replayer.on(ReplayerEvents.PlayBack, () => (this.spaces = new WeakMap()));
    // A replay after finish can start over without a PlayBack event. Measure the rebuilt
    // spaces again.
    replayer.on(ReplayerEvents.Finish, () => (this.spaces = new WeakMap()));
    replayer.on(ReplayerEvents.Destroy, () => {
      this.stop();
      this.corrections.clear();
      this.scheduleCorrections();
      this.unlistenPages();
    });
    replayer.on(ReplayerEvents.LoadStylesheetEnd, () => this.layoutChanged());
    // Runs after the replayer's own Flush handler has applied the virtual DOM.
    replayer.on(ReplayerEvents.Flush, () => {
      for (const [sample, p] of this.provisional) {
        const space =
          this.measure(sample) ?? (p.kind === 'measured' ? p.space : undefined);
        if (space) this.spaces.set(sample, space);
      }
      this.provisional.clear();
      for (const [id, c] of this.corrections)
        if (c.kind === 'awaiting-flush') this.settle(id, c.x, c.y);
      this.scheduleCorrections();
    });
    // The player pauses for a stall or a loading stylesheet without a Pause
    // event, so the animation follows the player state itself.
    replayer.on(ReplayerEvents.StateChange, (s) => {
      const p = (s as { player?: { matches(v: string): boolean } }).player;
      if (!p) return;
      const l = this.lifecycle;
      if (
        this.enabled &&
        p.matches('live') &&
        !(l.kind === 'running' && l.player === 'live')
      )
        this.seed();
      else this.reconcile();
      this.scheduleCorrections();
    });
    replayer.on(ReplayerEvents.FullsnapshotRebuilded, (e) => {
      if (!this.mode.scroll) return;
      this.unlistenPages();
      const doc = this.replayer.iframe?.contentDocument;
      if (doc) this.listenTo(doc);
      this.trackSnapshot(e as fullSnapshotEvent);
    });
    this.configure();
  }

  configure() {
    const mode = smoothMode(this.replayer.config);
    if (mode.cursor === this.mode.cursor && mode.scroll === this.mode.scroll)
      return;
    if (mode.scroll && !this.mode.scroll) {
      const doc = this.replayer.iframe?.contentDocument;
      if (doc) this.listenTo(doc);
    }
    this.mode = mode;
    this.mouse.classList.toggle('smooth', mode.cursor);
    if (!mode.scroll) {
      this.unlistenPages();
      this.corrections.clear();
      this.lastScroll.clear();
      this.gliding.clear();
      this.scheduleCorrections();
    }
    this.seed();
  }

  private get enabled() {
    return this.mode.cursor || this.mode.scroll;
  }

  private now() {
    const { baselineTime } = this.replayer.service.state.context;
    return baselineTime + this.replayer.timer.timeOffset;
  }

  /* Use the snapshot interval to prevent interpolation across a DOM rebuild. */
  private epochAt(t: number) {
    const s = this.snapshots;
    let lo = 0;
    let hi = s.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (s[mid] <= t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /**
   * Rebuilds the cursor samples from the events at the current time, then
   * runs. Scroll state follows the casts, so a resume keeps it and a stall
   * leaves out the scrolls it held back.
   */
  private seed() {
    this.snapshots.length = 0;
    this.tracking = { kind: 'uninitialized' };
    const samples: CursorSample[] = [];
    if (this.enabled)
      for (const e of this.replayer.service.state.context.events) {
        if (e.type === EventType.FullSnapshot) this.snapshots.push(e.timestamp);
        else if (this.mode.cursor) {
          const add = this.queued.get(e) ?? cursorSamples(e);
          if (!add.length) continue;
          this.queued.set(e, add);
          for (const sample of add) samples.push(sample);
        }
      }
    // sorted once, since a click inside a move batch overlaps it
    samples.sort((a, b) => a.t - b.t);
    this.samples = samples;
    this.head = headAt(samples, this.now());
    this.reconcile();
  }

  /**
   * Takes in an event added during playback. Events at or before the current
   * time are cast right away and handled there; later ones join the cursor
   * buffer now, before they are cast. Scroll glides are derived from the
   * events each frame, so they need nothing here.
   */
  added(e: eventWithTime) {
    if (!this.enabled) return;
    if (e.type === EventType.FullSnapshot) {
      const i = this.snapshots.findIndex((t) => t > e.timestamp);
      this.snapshots.splice(
        i === -1 ? this.snapshots.length : i,
        0,
        e.timestamp,
      );
      return;
    }
    if (e.type !== EventType.IncrementalSnapshot) return;
    if (e.timestamp <= this.now()) return;
    if (e.data.source === IncrementalSource.Scroll) {
      if (this.lastScroll.has(e.data.id)) this.gliding.add(e.data.id);
    } else if (this.mode.cursor) this.queue(e);
  }

  private queue(e: eventWithTime) {
    let add = this.queued.get(e);
    if (!add) {
      add = cursorSamples(e);
      if (add.length) this.queued.set(e, add);
      queueSamples(this.samples, add);
    }
    return add;
  }

  cast(e: eventWithTime, phase: CastPhase) {
    if (e.type !== EventType.IncrementalSnapshot) return;
    if (LAYOUT_SOURCES.has(e.data.source)) this.layoutChanged();
    if (e.data.source === IncrementalSource.Scroll) {
      if (this.mode.scroll) this.trackScroll(e, e.data, phase);
    } else if (this.mode.cursor) {
      // The page can remove a click's target right after it, as when a
      // modal closes, so record each sample's space while its target exists.
      // A mouse-move batch is cast at its first sample, so later samples are
      // recorded at their own move, after any scroll that moved an iframe.
      // A seek casts before Flush updates the page, so those samples are
      // measured again after it, keeping this space if their target is gone
      // by then.
      const now = this.now();
      const { baselineTime } = this.replayer.service.state.context;
      for (const sample of this.queue(e)) {
        if (sample.t <= now) this.spaceOf(sample, phase);
        else
          this.replayer.timer.addAction({
            doAction: () => this.spaceOf(sample, 'timer'),
            delay: sample.t - baselineTime,
          });
      }
    }
  }

  private trackSnapshot(e: fullSnapshotEvent) {
    this.corrections.clear();
    this.lastScroll.clear();
    this.gliding.clear();
    const { left: x, top: y } = e.data.initialOffset;
    // the replayer scrolls a rebuilt page after this event
    this.corrections.set(e.data.node.id, { kind: 'unchecked', x, y });
    this.scheduleCorrections();
  }

  private trackScroll(e: eventWithTime, d: scrollData, phase: CastPhase) {
    this.lastScroll.set(d.id, e as ScrollEvent);
    this.gliding.add(d.id);
    // this scroll's own scroll event is the replay's, not the viewer's
    this.viewerInput = 'none';
    const node = this.replayer.getMirror().getNode(d.id);
    const doc = node && (node.ownerDocument ?? (node as Document));
    if (doc) this.listenTo(doc);
    if (phase === 'seek')
      this.corrections.set(d.id, { kind: 'awaiting-flush', x: d.x, y: d.y });
    else this.settle(d.id, d.x, d.y);
    this.scheduleCorrections();
  }

  private settle(id: number, x: number, y: number) {
    const cur = this.getScroll(id);
    this.corrections.set(
      id,
      this.glideOf(id)
        ? { kind: 'awaiting-glide' }
        : !cur
        ? { kind: 'unavailable', x, y }
        : near(cur, { x, y })
        ? { kind: 'settled' }
        : { kind: 'awaiting-layout', x, y },
    );
  }

  private layoutChanged() {
    for (const [id, c] of this.corrections)
      if (c.kind === 'awaiting-layout' || c.kind === 'unavailable')
        this.corrections.set(id, { ...c, kind: 'unchecked' });
    this.scheduleCorrections();
  }

  private onLoad = () => this.layoutChanged();

  private onViewerInput = () => (this.viewerInput = 'awaiting-scroll');

  /** A scroll right after viewer input hands its target to the viewer. */
  private onScroll = (e: Event) => {
    if (this.viewerInput !== 'awaiting-scroll') return;
    const mirror = this.replayer.getMirror();
    for (const id of this.corrections.keys())
      if (mirror.getNode(id) === e.target) {
        this.corrections.set(id, { kind: 'released' });
        this.gliding.delete(id);
      }
    this.scheduleCorrections();
  };

  private listenTo(doc: Document) {
    if (this.pages.has(doc)) return;
    // an iframe's document is replaced when it loads again
    for (const old of this.pages.keys())
      if (old !== doc && old.defaultView === null) this.unlisten(old);
    // load and scroll do not bubble, so listen in the capture phase
    doc.addEventListener('load', this.onLoad, true);
    doc.addEventListener('scroll', this.onScroll, true);
    // fonts report their loads on document.fonts
    const fonts = (doc as Partial<Document>).fonts;
    fonts?.addEventListener('loadingdone', this.onLoad);
    for (const type of VIEWER_INPUT)
      doc.addEventListener(type, this.onViewerInput, true);
    this.pages.set(doc, fonts);
  }

  private unlisten(doc: Document) {
    doc.removeEventListener('load', this.onLoad, true);
    doc.removeEventListener('scroll', this.onScroll, true);
    this.pages.get(doc)?.removeEventListener('loadingdone', this.onLoad);
    for (const type of VIEWER_INPUT)
      doc.removeEventListener(type, this.onViewerInput, true);
    this.pages.delete(doc);
  }

  private unlistenPages() {
    for (const doc of [...this.pages.keys()]) this.unlisten(doc);
  }

  private glideOf(id: number) {
    const last = this.lastScroll.get(id);
    if (!last) return null;
    const next = findNextScroll(
      this.replayer.service.state.context.events,
      last,
      id,
    );
    return next.kind === 'next' ? glideBetween(last, next.event) : null;
  }

  private scroller(id: number) {
    const n = this.replayer.getMirror().getNode(id) as
      | Document
      | Element
      | null;
    const win = (n as Document | null)?.defaultView;
    return win === undefined ? (n as Element | null) : win;
  }

  private getScroll(id: number) {
    const t = this.scroller(id);
    if (!t) return null;
    return 'scrollX' in t
      ? { x: t.scrollX, y: t.scrollY }
      : { x: t.scrollLeft, y: t.scrollTop };
  }

  private setScroll(id: number, x: number, y: number) {
    // its scroll event is the replay's, not the viewer's
    this.viewerInput = 'none';
    try {
      this.scroller(id)?.scrollTo({ left: x, top: y, behavior: 'instant' });
    } catch {
      // the target may have been removed before its last scroll
    }
  }

  private reconcile() {
    const { state } = this.replayer.service;
    const player = state.matches('live')
      ? 'live'
      : state.matches('playing')
      ? 'playing'
      : null;
    const l = this.lifecycle;
    if (!this.enabled || !player) return this.stop();
    if (l.kind === 'running') {
      if (l.player !== player) this.lifecycle = { ...l, player };
      return;
    }
    this.lifecycle = {
      kind: 'running',
      player,
      raf: requestAnimationFrame(this.frame),
    };
  }

  private stop() {
    if (this.lifecycle.kind === 'running')
      cancelAnimationFrame(this.lifecycle.raf);
    this.lifecycle = { kind: 'stopped' };
  }

  private frame = () => {
    if (this.lifecycle.kind !== 'running') return;
    this.lifecycle = {
      ...this.lifecycle,
      raf: requestAnimationFrame(this.frame),
    };
    const t = this.now();
    if (this.mode.cursor) this.stepCursor(t);
    if (this.mode.scroll) this.stepScroll(t);
  };

  /**
   * Recorded positions are viewport coordinates of the document they were
   * captured in, so only positions from the same document can be blended.
   */
  private sameDocument = (
    a: CursorSample & { placement: Placement },
    b: CursorSample & { placement: Placement },
  ) =>
    !b.jump &&
    this.epochAt(a.t) === this.epochAt(b.t) &&
    (a.id === b.id ||
      (a.placement.kind === 'measured' &&
        b.placement.kind === 'measured' &&
        a.placement.doc === b.placement.doc));

  private stepCursor(t: number) {
    const all = this.samples;
    while (this.head + 2 < all.length && all[this.head + 2].t <= t) this.head++;
    if (this.head > COMPACT_AT && this.head * 2 > all.length) {
      all.splice(0, this.head);
      this.head = 0;
    }
    const s = all.slice(this.head, this.head + 4);
    if (!s.length || s[0].t > t) return;
    // A reached sample is measured once, as moveAndHover does, so a still
    // pointer stays put when the page scrolls a nested iframe under it.
    const reached = s[1] && s[1].t <= t ? s[1] : s[0];
    const fallback = this.spaceOf(reached, 'timer');
    if (!fallback) return;
    const epoch = this.epochAt(t);
    // Each sample is placed in player coordinates through its own iframe
    // offset before blending, so an iframe that moves between two samples
    // does not bend the path. Samples not reached yet are measured each
    // frame, unless they are on a page not built yet.
    // cursorAt reads at most four samples, as s[2] is after t.
    const placed = s.map((sample) => {
      const own =
        sample.t <= t
          ? this.spaceOf(sample, 'timer')
          : this.epochAt(sample.t) === epoch
          ? this.measure(sample)
          : undefined;
      const { base } = own ?? fallback;
      const placement: Placement = own
        ? { kind: 'measured', doc: own.doc }
        : { kind: 'fallback' };
      return {
        ...sample,
        x: sample.x * base.absoluteScale + base.x,
        y: sample.y * base.absoluteScale + base.y,
        placement,
      };
    });
    const p = cursorAt(placed, t, this.sameDocument);
    if (p.kind === 'empty' || p.kind === 'waiting') return;
    const { x, y } = p.sample;
    const tr = this.tracking;
    if (tr.kind === 'uninitialized') {
      this.mouse.style.setProperty('--rr-cursor-scale', haloScale(0));
      this.place(x, y);
      this.tracking = { kind: 'tracking', last: { x, y, t }, speed: 0 };
      return;
    }
    let { speed } = tr;
    if (t > tr.last.t) {
      const v = Math.hypot(x - tr.last.x, y - tr.last.y) / (t - tr.last.t);
      speed = smoothSpeed(speed, v);
      this.mouse.style.setProperty('--rr-cursor-scale', haloScale(speed));
    }
    if (x !== tr.last.x || y !== tr.last.y) this.place(x, y);
    this.tracking = { kind: 'tracking', last: { x, y, t }, speed };
  }

  private place(x: number, y: number) {
    this.mouse.style.left = `${x}px`;
    this.mouse.style.top = `${y}px`;
    this.drawTrail({ x, y });
  }

  private spaceOf(sample: CursorSample, phase: CastPhase) {
    const recorded = this.spaces.get(sample);
    if (recorded) return recorded;
    const p = this.provisional.get(sample);
    if (p?.kind === 'measured') return p.space;
    const space = this.measure(sample);
    if (phase === 'seek')
      this.provisional.set(
        sample,
        space ? { kind: 'measured', space } : { kind: 'unmeasured' },
      );
    else if (space) this.spaces.set(sample, space);
    return space;
  }

  private measure(sample: CursorSample): Space | undefined {
    const target = this.replayer.getMirror().getNode(sample.id);
    if (!target) return undefined;
    return {
      doc: target.ownerDocument ?? (target as Document),
      base: getBaseDimension(target, this.replayer.iframe),
    };
  }

  private stepScroll(t: number) {
    const { events } = this.replayer.service.state.context;
    for (const id of this.gliding) {
      const last = this.lastScroll.get(id);
      const next = last && findNextScroll(events, last, id);
      // waiting on a live event, within the window a next scroll can glide
      if (
        next?.kind === 'awaiting-event' &&
        t - last!.timestamp <= SCROLL_GLIDE_MAX_GAP_MS
      )
        continue;
      if (next?.kind !== 'next') {
        this.gliding.delete(id);
        continue;
      }
      const { x, y, done } = glideAt(glideBetween(last!, next.event), t);
      this.setScroll(id, x, y);
      if (done) this.gliding.delete(id);
    }
  }

  /**
   * Tries the unchecked corrections SCROLL_GUARD_MS after they become
   * unchecked, while paused or after the end too. The timer runs only while
   * one is unchecked and the player is not stalled, since a stall holds back
   * the casts up to the time the positions are from.
   */
  private scheduleCorrections() {
    const due =
      !this.replayer.service.state.matches('stalled') &&
      [...this.corrections.values()].some((c) => c.kind === 'unchecked');
    const loop = this.correctionLoop;
    if (!due && loop.kind === 'waiting') {
      clearTimeout(loop.timeout);
      this.correctionLoop = { kind: 'idle' };
    } else if (due && loop.kind === 'idle')
      this.correctionLoop = {
        kind: 'waiting',
        timeout: setTimeout(() => {
          this.correctionLoop = { kind: 'idle' };
          this.applyCorrections();
          this.scheduleCorrections();
        }, SCROLL_GUARD_MS),
      };
  }

  private applyCorrections() {
    for (const [id, c] of this.corrections) {
      if (c.kind !== 'unchecked') continue;
      if (this.glideOf(id)) {
        this.corrections.set(id, { kind: 'awaiting-glide' });
        continue;
      }
      const cur = this.getScroll(id);
      if (cur && !near(cur, c)) this.setScroll(id, c.x, c.y);
      this.settle(id, c.x, c.y);
    }
  }
}

const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1;
