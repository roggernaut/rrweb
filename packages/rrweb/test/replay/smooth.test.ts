import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EventType,
  IncrementalSource,
  MouseInteractions,
  ReplayerEvents,
  type actionWithDelay,
  type eventWithTime,
  type scrollData,
} from '@rrweb/types';
import { Replayer } from '../../src/replay';
import {
  SmoothReplay,
  cursorAt,
  drawTaperedTrail,
  findNextScroll,
  glideAt,
  glideBetween,
  smoothMode,
  type CastPhase,
  haloScale,
  queueSamples,
  headAt,
  REST_GAP_MS,
  smoothSpeed,
  TRAVEL_MS,
} from '../../src/replay/smooth';

const s = (t: number, x: number, y = 0, id = 1) => ({ t, x, y, id });

const pos = (...args: Parameters<typeof cursorAt>) => {
  const r = cursorAt(...args);
  return r.kind === 'holding' || r.kind === 'interpolating' ? r.sample : null;
};

describe('cursorAt', () => {
  it('names why it has no position or holds one', () => {
    const rest = [s(0, 0), s(1000, 100)];
    expect([
      cursorAt([], 0).kind,
      cursorAt([s(100, 1)], 50).kind,
      cursorAt([s(100, 1)], 500),
      cursorAt(rest, 500),
      cursorAt(rest, 50, () => false),
      cursorAt(rest, 950).kind,
    ]).toEqual([
      'empty',
      'waiting',
      { kind: 'holding', reason: 'end-of-data', sample: s(100, 1) },
      { kind: 'holding', reason: 'resting', sample: rest[0] },
      { kind: 'holding', reason: 'other-space', sample: rest[0] },
      'interpolating',
    ]);
  });

  it('returns null before the first sample and holds after the last', () => {
    expect(pos([s(100, 1)], 50)).toBeNull();
    expect(pos([s(100, 1)], 500)).toMatchObject({ x: 1 });
  });

  it('passes through samples and curves between them', () => {
    const samples = [s(0, 0), s(50, 10), s(100, 20, 10), s(150, 30)];
    expect(pos(samples, 50)!.x).toBeCloseTo(10);
    expect(pos(samples, 100)!.x).toBeCloseTo(20);
    const mid = pos(samples, 75)!;
    expect(mid.x).toBeCloseTo(15);
    expect(mid.y).toBeGreaterThan(0);
    expect(mid.y).toBeLessThan(10);
  });

  it('holds still across a rest gap, then glides in the last TRAVEL_MS', () => {
    const samples = [s(0, 0), s(1000, 100)];
    expect(pos(samples, 500)!.x).toBe(0);
    expect(pos(samples, 1000 - TRAVEL_MS)!.x).toBe(0);
    expect(pos(samples, 1000 - TRAVEL_MS / 2)!.x).toBeCloseTo(50);
    expect(pos(samples, 999)!.x).toBeGreaterThan(99);
  });

  it('blends across targets unless sameSpace rejects the pair', () => {
    const samples = [s(0, 0, 0, 1), s(100, 50, 0, 2)];
    expect(pos(samples, 50)!.x).toBe(25);
    expect(pos(samples, 50, (a, b) => a.id === b.id)!.x).toBe(0);
  });

  it('reproduces constant velocity exactly despite uneven sample spacing', () => {
    const samples = [0, 50, 120, 170, 250, 300].map((t) => s(t, t, 2 * t));
    for (let t = 0; t <= 300; t += 7) {
      expect(pos(samples, t)!.x).toBeCloseTo(t, 6);
      expect(pos(samples, t)!.y).toBeCloseTo(2 * t, 6);
    }
  });

  it('uses only neighbours closer than REST_GAP_MS as spline control points', () => {
    const far = [s(0, -1000), s(REST_GAP_MS + 1, 0), s(REST_GAP_MS + 51, 10)];
    expect(pos(far, REST_GAP_MS + 26)!.x).toBeCloseTo(5);
  });
});

describe('queueSamples', () => {
  it('keeps the buffer sorted when batches overlap', () => {
    const buf = [s(100, 1), s(300, 3)];
    queueSamples(buf, [s(200, 2), s(400, 4)]);
    expect(buf.map((p) => p.t)).toEqual([100, 200, 300, 400]);
    queueSamples(buf, [s(500, 5)]);
    expect(buf.map((p) => p.t)).toEqual([100, 200, 300, 400, 500]);
  });
});

describe('headAt', () => {
  it('keeps the last two past samples and every future one', () => {
    const buf = [s(100, 1), s(200, 2), s(280, 3), s(300, 3), s(400, 4)];
    expect(headAt(buf, 290)).toBe(1);
    expect(headAt(buf, 50)).toBe(0);
  });
});

describe('glideAt', () => {
  it('interpolates linearly and reports completion', () => {
    const g = {
      kind: 'timed' as const,
      fx: 0,
      fy: 0,
      tx: 100,
      ty: 200,
      t0: 1000,
      t1: 1200,
    };
    expect(glideAt(g, 1100)).toEqual({ x: 50, y: 100, done: false });
    expect(glideAt(g, 1300)).toEqual({ x: 100, y: 200, done: true });
    expect(glideAt(g, 900).x).toBe(0);
  });

  it('is done at once between scrolls at the same time', () => {
    const at = (y: number): eventWithTime & { data: scrollData } => ({
      type: EventType.IncrementalSnapshot,
      timestamp: 1000,
      data: { source: IncrementalSource.Scroll, id: 1, x: 0, y },
    });
    expect(glideAt(glideBetween(at(0), at(50)), 1000)).toEqual({
      x: 0,
      y: 50,
      done: true,
    });
  });
});

describe('findNextScroll', () => {
  const scroll = (timestamp: number, id: number, y: number): eventWithTime => ({
    type: EventType.IncrementalSnapshot,
    timestamp,
    data: { source: IncrementalSource.Scroll, id, x: 0, y },
  });
  const events = [
    scroll(0, 1, 0),
    scroll(100, 2, 5),
    scroll(300, 1, 50),
    scroll(1000, 1, 90),
  ];

  it('finds the next scroll on the same target within the gap', () => {
    expect(findNextScroll(events, events[0], 1)).toEqual({
      kind: 'next',
      event: events[2],
    });
    expect(findNextScroll(events, events[2], 1)).toEqual({ kind: 'rest-gap' });
    expect(findNextScroll(events, events[1], 2)).toEqual({ kind: 'rest-gap' });
    expect(findNextScroll(events, events[3], 1)).toEqual({
      kind: 'awaiting-event',
    });
  });

  it('stops at a full snapshot, where a new page reuses the node ids', () => {
    const page = {
      type: EventType.FullSnapshot,
      timestamp: 51,
    } as eventWithTime;
    const navigated = [scroll(0, 1, 1800), page, scroll(100, 1, 100)];
    expect(findNextScroll(navigated, navigated[0], 1)).toEqual({
      kind: 'snapshot-boundary',
    });
  });
});

describe('drawTaperedTrail', () => {
  it('widens each segment linearly up to the head width', () => {
    const widths: number[] = [];
    const ctx = {
      lineWidth: 0,
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {
        widths.push(this.lineWidth);
      },
    };
    drawTaperedTrail(ctx, [s(0, 0), s(1, 1), s(2, 2), s(3, 3)], 3);
    expect(widths.map((w) => +w.toFixed(2))).toEqual([1.3, 2.6, 3.9]);
    widths.length = 0;
    drawTaperedTrail(ctx, [s(0, 0)], 3);
    expect(widths).toEqual([]);
  });
});

describe('halo', () => {
  it('is full at rest and shrinks with speed, floored at 0.2', () => {
    expect(haloScale(0)).toBe('1.00');
    expect(haloScale(1)).toBe('0.25');
    expect(haloScale(10)).toBe('0.20');
  });

  it('smooths speed, recovering faster than it rises', () => {
    expect(smoothSpeed(0, 1)).toBe(0.3);
    expect(smoothSpeed(1, 0)).toBe(0.5);
  });
});

const click = (timestamp: number, id: number, x: number): eventWithTime => ({
  type: EventType.IncrementalSnapshot,
  timestamp,
  data: {
    source: IncrementalSource.MouseInteraction,
    type: MouseInteractions.Click,
    id,
    x,
    y: 0,
  },
});
const move = (
  timestamp: number,
  id: number,
  x: number,
  earlier: Array<{ x: number; timeOffset: number }> = [],
): eventWithTime => ({
  type: EventType.IncrementalSnapshot,
  timestamp,
  data: {
    source: IncrementalSource.MouseMove,
    positions: [...earlier, { x, timeOffset: 0 }].map((p) => ({
      ...p,
      id,
      y: 0,
    })),
  },
});
const scrollTo = (timestamp: number, id: number, y: number): eventWithTime => ({
  type: EventType.IncrementalSnapshot,
  timestamp,
  data: { source: IncrementalSource.Scroll, id, x: 0, y },
});

/** A SmoothReplay on a stand-in replayer whose clock and frames the test drives. */
function harness(events: eventWithTime[], config: object) {
  let frame: FrameRequestCallback | null = null;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frame = cb;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => (frame = null));
  const handlers: Record<string, Array<(e: unknown) => void>> = {};
  const doc = new EventTarget();
  const nodes = new Map<number, object>();
  let player = 'playing';
  let phase: CastPhase = 'timer';
  const scales: string[] = [];
  const replayer = {
    config,
    service: {
      state: {
        context: { events, baselineTime: 0 },
        matches: (s: string) => s === player,
      },
    },
    timer: {
      timeOffset: 0,
      active: true,
      isActive() {
        return this.active;
      },
      actions: [] as actionWithDelay[],
      addAction(a: actionWithDelay) {
        this.actions.push(a);
      },
    },
    iframe: {} as { contentDocument?: EventTarget },
    getMirror: () => ({ getNode: (id: number) => nodes.get(id) ?? null }),
    on(name: string, h: (e: unknown) => void) {
      (handlers[name] ??= []).push(h);
    },
  };
  const mouse = {
    classList: { toggle: () => undefined },
    style: {
      left: '',
      top: '',
      setProperty: (name: string, v: string) =>
        name === '--rr-cursor-scale' && scales.push(v),
    },
  };
  const smooth = new SmoothReplay(
    replayer as unknown as Replayer,
    mouse as unknown as HTMLElement,
    () => undefined,
  );
  return {
    smooth,
    nodes,
    element: () => ({
      ownerDocument: doc,
      scrollTo: vi.fn(),
      scrollLeft: 0,
      scrollTop: 0,
    }),
    setTime(t: number) {
      replayer.timer.timeOffset = t;
    },
    /** Casts while seeking are synchronous, and a Flush follows them. */
    setSeeking(seeking: boolean) {
      replayer.timer.active = !seeking;
      phase = seeking ? 'seek' : 'timer';
    },
    setPlayer(state: string) {
      player = state;
      handlers['state-change'].forEach((h) =>
        h({ player: { matches: (s: string) => s === state } }),
      );
    },
    scales,
    frameAt(t: number) {
      replayer.timer.timeOffset = t;
      frame?.(0);
    },
    runActions(t: number) {
      replayer.timer.timeOffset = t;
      const { actions } = replayer.timer;
      actions.sort((a, b) => a.delay - b.delay);
      while (actions.length && actions[0].delay <= t)
        actions.shift()!.doAction();
    },
    emit(name: ReplayerEvents, payload?: unknown) {
      (handlers[name] ?? []).forEach((h) => h(payload));
    },
    config: config as { smoothScroll?: boolean },
    iframe: replayer.iframe,
    cast(e: eventWithTime, at = e.timestamp, as = phase) {
      replayer.timer.timeOffset = at;
      smooth.cast(e, as);
    },
    left: () => parseFloat(mouse.style.left),
  };
}

describe('SmoothReplay', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps gliding from a reached sample after its target is removed', () => {
    const h = harness([click(1000, 2, 100), move(1200, 3, 200)], {
      cursor: { smooth: true },
    });
    h.nodes.set(2, h.element());
    h.nodes.set(3, h.element());
    h.frameAt(1000);
    expect(h.left()).toBe(100);
    h.nodes.delete(2);
    h.frameAt(1050);
    const before = h.left();
    expect(before).toBeGreaterThan(100);
    h.setPlayer('paused');
    h.setTime(1100);
    h.setPlayer('playing');
    h.emit(ReplayerEvents.Start);
    h.frameAt(1150);
    expect(h.left()).toBeGreaterThan(before);
    expect(h.left()).toBeLessThan(200);
  });

  it('keeps gliding when a click target is removed before the next frame', () => {
    const events = [click(1000, 2, 100), move(1200, 3, 200)];
    const h = harness(events, { cursor: { smooth: true } });
    h.nodes.set(2, h.element());
    h.nodes.set(3, h.element());
    h.cast(events[0]);
    h.nodes.delete(2);
    h.frameAt(1100);
    expect(h.left()).toBeGreaterThan(120);
    expect(h.left()).toBeLessThan(180);
  });

  it('glides the cursor toward a sample added before its cast', () => {
    const events = [click(1000, 2, 100)];
    const h = harness(events, { cursor: { smooth: true } });
    h.nodes.set(2, h.element());
    h.frameAt(1000);
    h.setTime(1100);
    const added = move(1200, 2, 200);
    events.push(added);
    h.smooth.added(added);
    h.frameAt(1150);
    expect(h.left()).toBeGreaterThan(130);
    expect(h.left()).toBeLessThan(200);
  });

  it('keeps the spaces recorded while replaying up to a seek back', () => {
    const events = [click(1000, 2, 100), move(1200, 3, 200)];
    const h = harness(events, { cursor: { smooth: true } });
    h.nodes.set(2, h.element());
    h.nodes.set(3, h.element());
    h.frameAt(1000);
    h.frameAt(1300);
    expect(h.left()).toBe(200);
    // Seek back to 1100: the replayer rebuilds, casts the click, then the
    // removal of its target, which Flush applies, and only then emits Start.
    h.emit(ReplayerEvents.PlayBack);
    h.nodes.set(2, h.element());
    h.setSeeking(true);
    h.cast(events[0]);
    h.nodes.delete(2);
    h.emit(ReplayerEvents.Flush);
    h.setSeeking(false);
    h.setTime(1100);
    h.emit(ReplayerEvents.Start);
    h.frameAt(1150);
    expect(h.left()).toBeGreaterThan(100);
    expect(h.left()).toBeLessThan(200);
  });

  it('applies no scroll while a seek waits at a stall marker', () => {
    const events = [scrollTo(1200, 5, 200)];
    const h = harness(events, { smoothScroll: true });
    const el = h.element();
    h.nodes.set(5, el);
    // Seeking to 1500 across a stall marker at 1000 stalls the player
    // before Start.
    vi.useFakeTimers();
    h.setTime(1500);
    h.setPlayer('stalled');
    h.emit(ReplayerEvents.Start);
    h.frameAt(1500);
    h.frameAt(1800);
    vi.advanceTimersByTime(1000);
    // aborting the stall pauses with the scroll at 1200 still uncast
    h.setPlayer('paused');
    vi.advanceTimersByTime(1000);
    vi.useRealTimers();
    expect(el.scrollTo).not.toHaveBeenCalled();
  });

  it('extends the current scroll glide to a scroll added before its cast', () => {
    const events = [scrollTo(1000, 5, 0)];
    const h = harness(events, { smoothScroll: true });
    const el = h.element();
    h.nodes.set(5, el);
    h.cast(events[0]);
    h.setTime(1100);
    const added = scrollTo(1200, 5, 200);
    events.push(added);
    h.smooth.added(added);
    h.frameAt(1150);
    expect(el.scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 150 }),
    );
  });

  it('keeps the curve through a past batch after a pause or option change', () => {
    // The batch's first sample is the control point before 1000.
    const events = () => [
      move(1000, 3, 100, [{ x: 0, timeOffset: -100 }]),
      move(1100, 3, 110),
    ];
    const run = (interrupt: (h: ReturnType<typeof harness>) => void) => {
      const h = harness(events(), { cursor: { smooth: true } });
      h.nodes.set(3, h.element());
      h.frameAt(900);
      h.frameAt(1000);
      h.frameAt(1030);
      interrupt(h);
      h.frameAt(1060);
      return h.left();
    };
    const played = run(() => undefined);
    expect(played).not.toBeCloseTo(100 + 0.6 * 10);
    const resumed = run((h) => {
      h.setPlayer('paused');
      h.setTime(1030);
      h.setPlayer('playing');
      h.emit(ReplayerEvents.Start);
    });
    expect(resumed).toBeCloseTo(played, 6);
    const toggled = run((h) => {
      h.config.smoothScroll = true;
      h.smooth.configure();
    });
    expect(toggled).toBeCloseTo(played, 6);
  });
});

describe('SmoothReplay states', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const fakeTimers = () =>
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  const tick = (h: ReturnType<typeof harness>, t: number) => {
    vi.advanceTimersByTime(250);
    h.frameAt(t);
  };

  /** A scroll target the page clamps to `max` until its layout grows. */
  const clamped = (h: ReturnType<typeof harness>, max: number) => {
    const el = h.element();
    const page = { max };
    el.scrollTo.mockImplementation(({ top }: { top: number }) => {
      el.scrollTop = Math.min(top, page.max);
    });
    h.nodes.set(5, el);
    return { el, page };
  };
  const castScroll = (
    h: ReturnType<typeof harness>,
    el: ReturnType<ReturnType<typeof harness>['element']>,
    e: eventWithTime,
  ) => {
    el.scrollTo({ top: (e.data as scrollData).y, behavior: 'instant' });
    h.cast(e);
  };
  const corrections = (el: ReturnType<ReturnType<typeof harness>['element']>) =>
    el.scrollTo.mock.calls.length - 1;
  const mutation = (timestamp: number): eventWithTime => ({
    type: EventType.IncrementalSnapshot,
    timestamp,
    data: {
      source: IncrementalSource.Mutation,
      texts: [],
      attributes: [],
      removes: [],
      adds: [],
    },
  });
  const scrollOf = (target: object) => {
    const e = new Event('scroll');
    Object.defineProperty(e, 'target', { value: target });
    return e;
  };
  /** A replayed page whose loads and input the test can dispatch. */
  const page = (h: ReturnType<typeof harness>) => {
    const doc = Object.assign(new EventTarget(), { fonts: new EventTarget() });
    h.iframe.contentDocument = doc;
    h.emit(ReplayerEvents.FullsnapshotRebuilded, {
      data: { node: { id: 1 }, initialOffset: { left: 0, top: 0 } },
    });
    return doc;
  };

  it('leaves a reached scroll alone when the viewer scrolls right after', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 200)];
    const h = harness(events, { smoothScroll: true });
    const { el } = clamped(h, 1000);
    castScroll(h, el, events[0]);
    el.scrollTop = 50; // the viewer, within the first 200ms
    h.cast(mutation(1050));
    tick(h, 1100);
    tick(h, 1300);
    expect(corrections(el)).toBe(0);
  });

  it('stops trying an unreachable scroll until the layout changes', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const { el } = clamped(h, 300);
    castScroll(h, el, events[0]);
    vi.advanceTimersByTime(5000);
    expect(corrections(el)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('settles a scroll once a mutation makes it reachable', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const { el, page: layout } = clamped(h, 300);
    castScroll(h, el, events[0]);
    layout.max = 1000; // an image above has loaded
    h.cast(mutation(1100));
    vi.advanceTimersByTime(250);
    expect(el.scrollTop).toBe(500);
    el.scrollTop = 0;
    h.cast(mutation(1200));
    vi.advanceTimersByTime(250);
    expect(el.scrollTop).toBe(0);
  });

  it('retries a clamped scroll on an image or font load after the replay finishes', () => {
    fakeTimers();
    const retried = (fire: (doc: ReturnType<typeof page>) => void) => {
      const events = [scrollTo(1000, 5, 500)];
      const h = harness(events, { smoothScroll: true });
      const doc = page(h);
      const { el, page: layout } = clamped(h, 300);
      castScroll(h, el, events[0]);
      vi.advanceTimersByTime(250);
      h.setPlayer('paused');
      h.emit(ReplayerEvents.Finish);
      layout.max = 1000;
      fire(doc);
      vi.advanceTimersByTime(250);
      return el.scrollTop;
    };
    expect([
      retried((doc) => doc.dispatchEvent(new Event('load'))),
      retried((doc) => doc.fonts.dispatchEvent(new Event('loadingdone'))),
    ]).toEqual([500, 500]);
  });

  it('leaves a scroll the viewer moved while paused', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const doc = page(h);
    const { el, page: layout } = clamped(h, 300);
    castScroll(h, el, events[0]);
    h.setPlayer('paused');
    doc.dispatchEvent(new Event('wheel'));
    el.scrollTop = 100; // the viewer scrolls
    doc.dispatchEvent(scrollOf(el));
    layout.max = 1000;
    doc.dispatchEvent(new Event('load')); // a layout change while paused
    vi.advanceTimersByTime(1000);
    expect(el.scrollTop).toBe(100);
  });

  it('reads the outcome of a scroll a seek casts at its Flush', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const { el, page: layout } = clamped(h, 300);
    h.setSeeking(true);
    h.cast(events[0]);
    el.scrollTo({ top: 500, behavior: 'instant' }); // the Flush applies it
    h.emit(ReplayerEvents.Flush);
    h.setSeeking(false);
    layout.max = 1000;
    h.cast(mutation(1100));
    vi.advanceTimersByTime(250);
    expect(el.scrollTop).toBe(500);
  });

  it('keeps correcting when the layout, not the viewer, moved the scroll', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const { el, page: layout } = clamped(h, 300);
    castScroll(h, el, events[0]);
    vi.advanceTimersByTime(250);
    el.scrollTop = 400;
    layout.max = 1000;
    h.cast(mutation(1100));
    vi.advanceTimersByTime(250);
    expect(el.scrollTop).toBe(500);
  });

  it('keeps a settled scroll settled across a resume', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 200)];
    const h = harness(events, { smoothScroll: true });
    const { el } = clamped(h, 1000);
    castScroll(h, el, events[0]);
    h.setPlayer('paused');
    el.scrollTop = 50; // the viewer scrolls
    h.setTime(1100);
    h.setPlayer('playing');
    h.emit(ReplayerEvents.Start);
    tick(h, 1200);
    tick(h, 1400);
    expect(el.scrollTop).toBe(50);
  });

  it('stops polling a correction a paused glide holds', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const { el, page: layout } = clamped(h, 300);
    castScroll(h, el, events[0]);
    h.setPlayer('paused');
    events.push(scrollTo(1200, 5, 600));
    layout.max = 1000;
    h.cast(mutation(1100));
    vi.advanceTimersByTime(250);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('sorts the cursor samples once when a click falls inside a move batch', () => {
    const events: eventWithTime[] = [];
    for (let t = 1000; t < 1000 + 200 * 100; t += 100)
      events.push(
        click(t, 3, t),
        move(t + 50, 3, t + 50, [{ x: t - 10, timeOffset: -60 }]),
      );
    const h = harness(events, { cursor: { smooth: true } });
    h.nodes.set(3, h.element());
    const sort = vi.spyOn(Array.prototype, 'sort');
    h.emit(ReplayerEvents.Start);
    const long = sort.mock.instances.filter(
      (a) => (a as unknown[]).length > 10,
    ).length;
    sort.mockRestore();
    expect(long).toBe(1);
  });

  it('does not take a missing target as a tangent for another missing one', () => {
    const tangent = () => {
      const h = harness(
        [move(1000, 2, 0), move(1100, 2, 100), move(1150, 3, 0)],
        { cursor: { smooth: true } },
      );
      h.nodes.set(2, h.element());
      h.frameAt(1000);
      h.nodes.delete(2);
      h.frameAt(1050);
      return h.left();
    };
    // with no control point after the segment, its end is its own tangent
    expect(tangent()).toBeCloseTo(
      pos([s(1000, 0, 0, 2), s(1100, 100, 0, 2)], 1050)!.x,
      6,
    );
  });

  it('does not blend samples across a full snapshot', () => {
    const page = {
      type: EventType.FullSnapshot,
      timestamp: 1100,
      data: {},
    } as unknown as eventWithTime;
    const h = harness([move(1000, 3, 0), page, move(1200, 3, 100)], {
      cursor: { smooth: true },
    });
    h.nodes.set(3, h.element());
    h.frameAt(1000);
    h.frameAt(1050);
    expect(h.left()).toBe(0);
  });

  it('stops a scroll glide at a full snapshot added after it', () => {
    const events = [scrollTo(1000, 5, 0), scrollTo(1200, 5, 200)];
    const h = harness(events, { smoothScroll: true });
    const el = h.element();
    h.nodes.set(5, el);
    h.cast(events[0]);
    const page = {
      type: EventType.FullSnapshot,
      timestamp: 1100,
      data: {},
    } as unknown as eventWithTime;
    events.splice(1, 0, page);
    h.smooth.added(page);
    h.frameAt(1050);
    expect(el.scrollTo).not.toHaveBeenCalled();
  });

  it('stops moving the cursor when the player pauses without a Pause event', () => {
    const h = harness([click(1000, 2, 100), move(1200, 2, 200)], {
      cursor: { smooth: true },
    });
    h.nodes.set(2, h.element());
    h.frameAt(1000);
    // a stylesheet that loads late pauses the player machine directly
    h.setPlayer('paused');
    h.frameAt(1150);
    expect(h.left()).toBe(100);
  });

  it('restores the halo after a seek back', () => {
    const h = harness([move(1000, 3, 0), move(1100, 3, 500)], {
      cursor: { smooth: true },
    });
    h.nodes.set(3, h.element());
    for (const t of [1000, 1050, 1100]) h.frameAt(t);
    expect(Number(h.scales[h.scales.length - 1])).toBeLessThan(1);
    h.setTime(1000);
    h.emit(ReplayerEvents.Start);
    h.frameAt(1000);
    expect(h.scales[h.scales.length - 1]).toBe('1.00');
  });
});

describe('cursor sampling and scroll corrections', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const fakeTimers = () =>
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  const mutation = (timestamp: number): eventWithTime => ({
    type: EventType.IncrementalSnapshot,
    timestamp,
    data: {
      source: IncrementalSource.Mutation,
      texts: [],
      attributes: [],
      removes: [],
      adds: [],
    },
  });
  /** A scrolled document the page clamps to `layout.max`, whose events the test dispatches. */
  const scrolledDocument = (max: number) => {
    const layout = { max };
    const doc = Object.assign(new EventTarget(), {
      fonts: new EventTarget(),
      ownerDocument: null,
      scrollLeft: 0,
      scrollTop: 0,
      scrollTo: vi.fn(({ top }: { top: number }) => {
        doc.scrollTop = Math.min(top, layout.max);
      }),
    });
    return { doc, layout };
  };

  it('retires cursor samples without moving the buffer each frame', () => {
    const events: eventWithTime[] = [];
    for (let t = 1000; t < 1000 + 3000 * 10; t += 10)
      events.push(move(t, 3, t));
    const h = harness(events, { cursor: { smooth: true } });
    h.nodes.set(3, h.element());
    const shift = vi.spyOn(Array.prototype, 'shift');
    for (let t = 1000; t < 1000 + 3000 * 10; t += 50) h.frameAt(t);
    const long = shift.mock.instances.filter(
      (a) => (a as unknown[]).length > 100,
    ).length;
    shift.mockRestore();
    expect(long).toBe(0);
    expect(h.left()).toBeGreaterThan(30000);
  });

  it('stops looking ahead for targets whose scrolls have expired', () => {
    const list: eventWithTime[] = [];
    for (let id = 10; id < 1010; id++) list.push(scrollTo(1000, id, 10));
    let reads = 0;
    const events = new Proxy(list, {
      get(target, key, receiver) {
        if (typeof key === 'string' && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    });
    const h = harness(events, { smoothScroll: true });
    for (const e of list) h.cast(e);
    h.frameAt(5000);
    reads = 0;
    h.frameAt(5100);
    expect(reads).toBe(0);
  });

  it('retries a scroll in a nested document on its own font load', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const { doc: nested, layout } = scrolledDocument(300);
    h.nodes.set(5, nested);
    nested.scrollTo({ top: 500 }); // the replayer applies it
    h.cast(events[0]);
    layout.max = 1000;
    nested.fonts.dispatchEvent(new Event('loadingdone'));
    vi.advanceTimersByTime(250);
    expect(nested.scrollTop).toBe(500);
  });

  it('stops gliding a target the viewer scrolled', () => {
    const events = [scrollTo(1000, 5, 0), scrollTo(1200, 5, 200)];
    const h = harness(events, { smoothScroll: true });
    const { doc } = scrolledDocument(1000);
    h.nodes.set(5, doc);
    h.cast(events[0]);
    h.frameAt(1050);
    doc.scrollTo.mockClear();
    doc.dispatchEvent(new Event('wheel'));
    doc.scrollTop = 40;
    doc.dispatchEvent(new Event('scroll'));
    h.frameAt(1100);
    expect(doc.scrollTo).not.toHaveBeenCalled();
  });

  it('keeps correcting after a click that does not scroll', () => {
    fakeTimers();
    const events = [scrollTo(1000, 5, 500)];
    const h = harness(events, { smoothScroll: true });
    const { doc, layout } = scrolledDocument(300);
    h.nodes.set(5, doc);
    doc.scrollTo({ top: 500 });
    h.cast(events[0]);
    doc.dispatchEvent(new Event('pointerdown'));
    layout.max = 1000;
    h.cast(mutation(1100));
    vi.advanceTimersByTime(250);
    expect(doc.scrollTop).toBe(500);
  });

  it('measures at Flush a seek sample whose target Flush creates', () => {
    const events = [click(1000, 3, 20)];
    const h = harness(events, { cursor: { smooth: true } });
    const frame = {
      left: 300,
      clientHeight: 100,
      ownerDocument: {},
      getBoundingClientRect() {
        return { x: this.left, y: 0, height: 100 };
      },
    };
    // the seek casts the click before Flush creates its iframe target
    h.setSeeking(true);
    h.cast(events[0], 1100);
    h.nodes.set(3, { ownerDocument: { defaultView: { frameElement: frame } } });
    h.emit(ReplayerEvents.Flush);
    h.setSeeking(false);
    frame.left = 100; // the viewer scrolls the parent while paused
    h.emit(ReplayerEvents.Start);
    h.frameAt(1100);
    expect(h.left()).toBe(320);
  });

  it('does not blend samples on two different documents', () => {
    const h = harness([move(1000, 1, 20), move(1100, 2, 120)], {
      cursor: { smooth: true },
    });
    h.nodes.set(1, { ownerDocument: null });
    h.nodes.set(2, { ownerDocument: null });
    h.frameAt(1000);
    h.frameAt(1050);
    expect(h.left()).toBe(20);
  });
});

describe('SmoothReplay in a nested iframe', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A target inside an iframe whose left edge the test can move. */
  const framed = () => {
    const frame = {
      left: 300,
      clientHeight: 100,
      ownerDocument: {},
      getBoundingClientRect() {
        return { x: this.left, y: 0, height: 100 };
      },
    };
    return {
      frame,
      node: { ownerDocument: { defaultView: { frameElement: frame } } },
    };
  };

  it('measures each sample of a move batch at its own move', () => {
    const batch = move(1100, 3, 20, [{ x: 0, timeOffset: -100 }]);
    const h = harness([batch], { cursor: { smooth: true } });
    const { frame, node } = framed();
    h.nodes.set(3, node);
    h.cast(batch, 1000);
    h.frameAt(1000);
    expect(h.left()).toBe(300);
    frame.left = 100; // the parent page scrolls the iframe
    // Halfway between 300 and the next sample at 100 + 20.
    h.frameAt(1050);
    expect(h.left()).toBeCloseTo(210, 6);
    h.runActions(1100);
    h.frameAt(1100);
    expect(h.left()).toBe(120);
  });

  it('measures samples cast while seeking after Flush updates the page', () => {
    const events = [click(1000, 3, 20)];
    const h = harness(events, { cursor: { smooth: true } });
    const { frame, node } = framed();
    h.nodes.set(3, node);
    // A seek to 1100 casts the click before Flush applies the mutation that
    // moves the iframe to 100.
    h.setSeeking(true);
    h.cast(events[0], 1100);
    frame.left = 100;
    h.emit(ReplayerEvents.Flush);
    h.setSeeking(false);
    h.emit(ReplayerEvents.Start);
    h.frameAt(1100);
    expect(h.left()).toBe(120);
  });

  it('measures a past event added while paused when it is cast', () => {
    const events = [click(1000, 3, 20)];
    const h = harness(events, { cursor: { smooth: true } });
    const { frame, node } = framed();
    h.nodes.set(3, node);
    // the timer is stopped while paused, and addEvent casts the past event
    h.setSeeking(true);
    h.cast(events[0], 1100, 'catch-up');
    h.setSeeking(false);
    frame.left = 100;
    h.emit(ReplayerEvents.Flush);
    h.emit(ReplayerEvents.Start);
    h.frameAt(1100);
    expect(h.left()).toBe(320);
  });

  it('measures samples again after a seek back', () => {
    const events = [click(1000, 3, 0), click(1200, 3, 50)];
    const h = harness(events, { cursor: { smooth: true } });
    const { frame, node } = framed();
    h.nodes.set(3, node);
    h.frameAt(1000);
    expect(h.left()).toBe(300);
    h.frameAt(1300);
    frame.left = 100;
    h.emit(ReplayerEvents.PlayBack);
    h.setTime(900);
    h.emit(ReplayerEvents.Start);
    h.frameAt(1000);
    expect(h.left()).toBe(100);
  });

  it('measures samples again when playing after the end', () => {
    const events = [click(1000, 3, 0), click(1200, 3, 50)];
    const h = harness(events, { cursor: { smooth: true } });
    const { frame, node } = framed();
    h.nodes.set(3, node);
    h.frameAt(1000);
    expect(h.left()).toBe(300);
    h.frameAt(1300);
    h.emit(ReplayerEvents.Finish);
    frame.left = 100;
    // play(0) after the end sends no PlayBack.
    h.setTime(0);
    h.emit(ReplayerEvents.Start);
    h.frameAt(1000);
    expect(h.left()).toBe(100);
  });
});

describe('Replayer', () => {
  const applyScroll = (config: object, isSync: boolean) => {
    const target = { scrollTo: vi.fn() };
    const fake = {
      config,
      smooth: { mode: smoothMode(config) },
      iframe: {},
      mirror: { getNode: () => target, getMeta: () => null },
    };
    (
      Replayer.prototype as unknown as {
        applyScroll(d: unknown, isSync: boolean): void;
      }
    ).applyScroll.call(fake, { id: 6, x: 0, y: 10 }, isSync);
    return target.scrollTo.mock.calls[0][0].behavior;
  };

  it('scrolls as it did before smoothScroll unless smoothScroll is set', () => {
    expect(applyScroll({}, true)).toBe('auto');
    expect(applyScroll({}, false)).toBe('smooth');
    expect(applyScroll({ smoothScroll: true }, true)).toBe('instant');
    expect(applyScroll({ smoothScroll: true }, false)).toBe('instant');
  });

  it('draws the tail from the smoothing mode in effect', () => {
    const drawMouseTail = vi.fn();
    // the nested option changed without setConfig, so smoothing is still off
    const fake = {
      config: { cursor: { smooth: true } },
      smooth: { mode: { cursor: false, scroll: false } },
      mirror: { getNode: () => ({}) },
      iframe: {},
      mouse: { style: {} },
      drawMouseTail,
      hoverElements: () => undefined,
      scheduleCursor: () => undefined,
    };
    (
      Replayer.prototype as unknown as {
        moveAndHover(...args: unknown[]): void;
      }
    ).moveAndHover.call(fake, 10, 10, 1, false, {});
    expect(drawMouseTail).toHaveBeenCalled();
  });

  it('passes added events to the smoothing after the player takes them', () => {
    const order: string[] = [];
    const first = move(1000, 1, 100);
    const added = move(1200, 2, 200);
    const events = [first];
    const fake = {
      config: {},
      service: { state: { context: { events, baselineTime: 1000 } } },
      getCurrentTime: () => 100,
      isStalled: () => false,
      registerEvent: () => order.push('registered'),
      getCastFn: () => () => undefined,
      timer: {},
      smooth: {
        added: (event: unknown) =>
          order.push(events.includes(event as never) ? 'added' : 'missing'),
      },
    };
    fake.service.state.context = Object.assign(fake.service.state.context, {
      timer: {
        isActive: () => true,
        addAction: () => order.push('scheduled'),
      },
    });
    vi.stubGlobal('requestAnimationFrame', () => 0);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    Replayer.prototype.addEvent.call(fake, added);
    expect(order).toEqual(['registered', 'scheduled', 'added']);
  });
});

it.each([{}, { cursor: { smooth: true } }])(
  'owns document listeners only while scroll smoothing is enabled',
  (config) => {
    const h = harness([], config);
    const doc = Object.assign(new EventTarget(), { fonts: new EventTarget() });
    const add = vi.spyOn(doc, 'addEventListener');
    const remove = vi.spyOn(doc, 'removeEventListener');
    h.iframe.contentDocument = doc;
    h.emit(ReplayerEvents.FullsnapshotRebuilded, {
      data: { node: { id: 1 }, initialOffset: { left: 0, top: 0 } },
    });
    expect(add).not.toHaveBeenCalled();
    h.config.smoothScroll = true;
    h.smooth.configure();
    expect(add.mock.calls.map(([event]) => event)).toContain('wheel');
    h.config.smoothScroll = false;
    h.smooth.configure();
    expect(remove.mock.calls).toEqual(add.mock.calls);
  },
);
