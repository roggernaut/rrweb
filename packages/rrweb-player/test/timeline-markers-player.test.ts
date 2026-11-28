// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { EventType, IncrementalSource } from '@rrweb/types';
import type { eventWithTime } from '@rrweb/types';
import { Replayer } from '@rrweb/replay';
import Player from '../src/main';
import CaptionsCoveredProbe from './fixtures/CaptionsCoveredProbe.svelte';
import type { TimelineMarkerSelection } from '../src/types';

const start = 1700000000000;
const recording: eventWithTime[] = [
  {
    type: EventType.Meta,
    timestamp: start,
    data: { href: 'https://example.com', width: 800, height: 400 },
  },
  {
    type: EventType.Annotation,
    timestamp: start + 2000,
    data: { type: 'timelineMarker', text: 'Recorded' },
  },
  {
    type: EventType.Custom,
    timestamp: start + 10000,
    data: { tag: 'end', payload: {} },
  },
];
let player: Player;
let target: HTMLDivElement;
async function mount(props = {}) {
  target = document.createElement('div');
  document.body.append(target);
  player = new Player({
    target,
    props: {
      events: recording,
      autoPlay: false,
      skipInactive: false,
      ...props,
    },
  });
  await tick();
  return player;
}
/** Where a captured pointer's events, and the click after it, arrive. */
const markerLayer = () =>
  target.querySelector<HTMLElement>('.rr-timeline-markers')!;

function button(text: string) {
  const found = [...target.querySelectorAll<HTMLButtonElement>('button')].find(
    (el) => el.getAttribute('aria-label') === `Timeline marker: ${text}`,
  );
  if (!found) throw new Error(`Missing marker ${text}`);
  return found;
}
/** A marker's button, opening the stacks one by one until it shows. */
async function reach(text: string) {
  const find = () =>
    [...target.querySelectorAll<HTMLButtonElement>('button')].find(
      (el) => el.getAttribute('aria-label') === `Timeline marker: ${text}`,
    );
  for (const stack of [
    null,
    ...target.querySelectorAll<HTMLButtonElement>(
      '.rr-custom-event[aria-haspopup]',
    ),
  ]) {
    stack?.click();
    await tick();
    const found = find();
    if (found) return found;
  }
  throw new Error(`Missing marker ${text}`);
}
afterEach(() => {
  if (target?.isConnected) player?.$destroy();
  target?.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('external timeline markers', () => {
  it('replaces external markers, preserves recorded events and stable focused buttons', async () => {
    const original = JSON.stringify(recording);
    await mount();
    player.setTimelineMarkers([{ id: 'one', timeOffset: 4000, text: 'First' }]);
    await tick();
    const first = button('First');
    first.focus();
    player.setTimelineMarkers([
      { id: 'one', timeOffset: 4500, text: 'Updated', color: 'red' },
    ]);
    await tick();
    expect(button('Updated')).toBe(first);
    expect(document.activeElement).toBe(first);
    expect(button('Recorded')).toBeTruthy();
    player.setTimelineMarkers([]);
    await tick();
    expect(target.textContent).not.toContain('Updated');
    expect(button('Recorded')).toBeTruthy();
    expect(JSON.stringify(recording)).toBe(original);
  });

  it('rejects invalid replacements atomically and copies supplied values', async () => {
    await mount();
    const markers = [{ id: 'one', timeOffset: 4000, text: 'Original' }];
    player.setTimelineMarkers(markers);
    markers[0].text = 'Mutated';
    await tick();
    expect(button('Original')).toBeTruthy();
    for (const timeOffset of [-1, NaN, Infinity]) {
      expect(() =>
        player.setTimelineMarkers([{ id: 'bad', timeOffset, text: 'Bad' }]),
      ).toThrow();
    }
    expect(() =>
      player.setTimelineMarkers([{ id: '', timeOffset: 1, text: 'Bad' }]),
    ).toThrow();
    expect(() => player.setTimelineMarkers([markers[0], markers[0]])).toThrow();
    await tick();
    expect(button('Original')).toBeTruthy();
  });

  it('notifies selection, preserves pause/play, and clamps default seeking', async () => {
    const selections: TimelineMarkerSelection[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            onSelect: (selection: TimelineMarkerSelection) =>
              selections.push(selection),
            items: [{ id: 'last', timeOffset: 12000, text: 'After end' }],
          },
        },
      },
    });
    button('Recorded').click();
    expect(player.getReplayer().getCurrentTime()).toBe(2000);
    expect(player.getReplayer().service.state.value).toBe('paused');
    expect(selections[0]).toMatchObject({
      source: 'recorded',
      timeOffset: 2000,
      text: 'Recorded',
      defaultPrevented: false,
    });
    (await reach('After end')).click();
    expect(player.getReplayer().getCurrentTime()).toBe(10000);
    expect(selections[1]).toMatchObject({
      source: 'external',
      id: 'last',
      timeOffset: 12000,
    });
    player.play();
    button('Recorded').click();
    expect(player.getReplayer().service.state.value).toBe('playing');
  });

  it('lets applications cancel default seeking and play with a lead-in', async () => {
    const selected = vi.fn((selection: TimelineMarkerSelection) => {
      selection.preventDefault();
      player.goto(Math.max(0, selection.timeOffset - 300), true);
    });
    await mount({
      features: {
        timeline: {
          markers: {
            items: [{ id: 'one', timeOffset: 4000, text: 'First' }],
            onSelect: selected,
          },
        },
      },
    });
    button('First').click();
    expect(selected).toHaveBeenCalledOnce();
    expect(player.getReplayer().service.state.value).toBe('playing');
    expect(player.getReplayer().getCurrentTime()).toBeGreaterThanOrEqual(3700);
    expect(player.getReplayer().getCurrentTime()).toBeLessThan(3800);
  });

  it('clears removed active IDs and does not accumulate regenerated markers', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              { id: 'one', timeOffset: 4000, text: 'First' },
              { id: 'two', timeOffset: 6000, text: 'Second' },
            ],
          },
        },
      },
    });
    player.setActiveTimelineMarker('two');
    await tick();
    expect(button('Second').getAttribute('aria-current')).toBe('true');
    expect(button('First').getAttribute('aria-current')).toBeNull();
    player.setTimelineMarkers([{ id: 'one', timeOffset: 4000, text: 'First' }]);
    await tick();
    expect(target.querySelector('[aria-current="true"]')).toBeNull();
    for (let revision = 0; revision < 3; revision++)
      player.setTimelineMarkers([
        { id: 'one', timeOffset: 4000, text: 'First' },
      ]);
    await tick();
    expect(target.querySelectorAll('.rr-custom-event')).toHaveLength(3);
  });
});

it('regroups dense recorded/external markers on resize and keeps every member selectable', async () => {
  let resize = () => {};
  // The player observes its frame too; this is the markers' own observer.
  let disconnect = vi.fn();
  class TestResizeObserver implements ResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resize = () => callback([], this);
      disconnect = this.disconnect;
    }
    observe() {}
    unobserve() {}
    disconnect = vi.fn();
  }
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
  const selected: TimelineMarkerSelection[] = [];
  await mount({
    features: {
      timeline: {
        markers: {
          onSelect: (selection: TimelineMarkerSelection) => {
            selected.push(selection);
            selection.preventDefault();
          },
        },
      },
    },
  });
  const layer = target.querySelector<HTMLElement>('.rr-timeline-markers')!;
  let width = 100;
  Object.defineProperty(layer, 'clientWidth', { get: () => width });
  player.setTimelineMarkers(
    Array.from({ length: 100 }, (_, i) => ({
      id: String(i),
      timeOffset: 2000 + i * 10,
      text: `Step ${i}`,
    })),
  );
  resize();
  await tick();
  // The dense group, plus the recording's 'end' event at its far end.
  expect(target.querySelectorAll('.rr-custom-event')).toHaveLength(3);
  player.goto(0, false);
  (await reach('Step 40')).click();
  expect(selected[0]).toMatchObject({
    source: 'external',
    id: '40',
    timeOffset: 2400,
  });
  expect(player.getReplayer().getCurrentTime()).toBe(0);
  (await reach('Step 99')).focus();
  width = 10000;
  resize();
  await tick();
  expect(target.querySelectorAll('.rr-custom-event')).toHaveLength(101);
  expect(document.activeElement).toBe(button('Step 99'));
  expect(button('Step 99').type).toBe('button');
  player.setTimelineMarkers([]);
  await tick();
  expect(document.activeElement).toBe(target.querySelector('[role="slider"]'));
  expect(button('Recorded')).toBeTruthy();
  player.$destroy();
  target.remove();
  expect(disconnect).toHaveBeenCalledOnce();
});

it('keeps external IDs separate from recorded IDs and safely renders plain text', async () => {
  const selected: TimelineMarkerSelection[] = [];
  await mount({
    features: {
      timeline: {
        markers: {
          onSelect: (selection: TimelineMarkerSelection) =>
            selected.push(selection),
        },
      },
    },
  });
  button('Recorded').click();
  const id = selected[0].id;
  player.setTimelineMarkers([
    {
      id,
      timeOffset: 4000,
      label: '<b>label</b>',
      text: '<img src=x onerror=alert(1)>',
    },
  ]);
  await tick();
  expect(button('Recorded')).toBeTruthy();
  target
    .querySelector<HTMLButtonElement>(
      '[aria-label="<b>label</b>: <img src=x onerror=alert(1)>"]',
    )!
    .focus();
  await tick();
  expect(target.querySelector('b, img')).toBeNull();
  expect(target.textContent).toContain('<img src=x onerror=alert(1)>');
  player.setTimelineMarkers([]);
  await tick();
  button('Recorded').click();
  expect(selected[1].id).toBe(id);
});

it('validates public $set markers synchronously and keeps later updates working', async () => {
  await mount({
    features: {
      timeline: {
        markers: {
          items: [{ id: 'one', timeOffset: 4000, text: 'Original' }],
          active: 'one',
        },
      },
    },
  });
  expect(() =>
    player.$set({
      showController: false,
      features: {
        timeline: {
          markers: {
            items: [{ id: 'bad', timeOffset: -1, text: 'Invalid' }],
          },
        },
      },
    }),
  ).toThrow(TypeError);
  await tick();
  expect(button('Original').getAttribute('aria-current')).toBe('true');
  const replacement = [{ id: 'two', timeOffset: 5000, text: 'Replacement' }];
  player.$set({
    features: {
      timeline: {
        markers: {
          items: replacement,
        },
      },
    },
  });
  replacement[0].text = 'Mutated';
  await tick();
  expect(button('Replacement')).toBeTruthy();
  expect(target.querySelector('[aria-current="true"]')).toBeNull();
  player.$set({
    features: {
      timeline: {
        markers: {
          items: [{ id: 'one', timeOffset: 4000, text: 'Returned' }],
        },
      },
    },
  });
  await tick();
  expect(button('Returned').getAttribute('aria-current')).toBeNull();
  player.$set({ showController: false });
  await tick();
  expect(target.querySelector('.rr-controller')).toBeNull();
  player.$set({ showController: true });
  await tick();
  expect(button('Returned')).toBeTruthy();
});

it('mounts and selects markers without ResizeObserver', async () => {
  vi.stubGlobal('ResizeObserver', undefined);
  await mount({
    features: {
      timeline: {
        markers: {
          items: [{ id: 'one', timeOffset: 4000, text: 'Fallback' }],
        },
      },
    },
  });
  button('Fallback').click();
  expect(player.getReplayer().getCurrentTime()).toBe(4000);
  player.setTimelineMarkers([
    { id: 'one', timeOffset: 5000, text: 'Updated fallback' },
  ]);
  await tick();
  button('Updated fallback').click();
  expect(player.getReplayer().getCurrentTime()).toBe(5000);
});

it('rejects sparse replacements atomically through both public update paths', async () => {
  await mount({
    features: {
      timeline: {
        markers: {
          items: [{ id: 'one', timeOffset: 4000, text: 'Original' }],
        },
      },
    },
  });
  const sparse = [{ id: 'bad', timeOffset: 3000, text: 'Missing' }];
  delete sparse[0];
  expect(() => player.setTimelineMarkers(sparse)).toThrow(TypeError);
  expect(() =>
    player.$set({
      features: {
        timeline: {
          markers: {
            items: sparse,
          },
        },
      },
    }),
  ).toThrow(TypeError);
  await tick();
  expect(button('Original')).toBeTruthy();
  player.setTimelineMarkers([
    { id: 'two', timeOffset: 5000, text: 'Recovered' },
  ]);
  player.$set({ width: 640 });
  await tick();
  expect(button('Recovered')).toBeTruthy();
  expect(target.querySelector<HTMLElement>('.rr-player')?.style.width).toBe(
    '640px',
  );
});

it('renders repeated recorded event objects and retains each occurrence when re-added', async () => {
  const selected: TimelineMarkerSelection[] = [];
  const repeatedEvents = [
    recording[0],
    recording[1],
    recording[1],
    recording[2],
  ];
  await mount({
    events: repeatedEvents,
    features: {
      timeline: {
        markers: {
          onSelect: (selection: TimelineMarkerSelection) =>
            selected.push(selection),
        },
      },
    },
  });
  const choices = () => [
    ...target.querySelectorAll<HTMLButtonElement>(
      'button.rr-custom-event__choice',
    ),
  ];
  const open = async () => {
    if (target.querySelector('[role="dialog"]')) return;
    target
      .querySelector<HTMLButtonElement>('.rr-custom-event[aria-haspopup]')!
      .click();
    await tick();
  };
  const pickEach = async () => {
    await open();
    const count = choices().length;
    for (let i = 0; i < count; i++) {
      await open();
      choices()[i].click();
      await tick();
    }
  };
  await open();
  expect(choices()).toHaveLength(2);
  await pickEach();
  expect(new Set(selected.map(({ id }) => id)).size).toBe(2);
  const firstIds = selected.map(({ id }) => id);
  player.addEvent(recording[1]);
  await vi.waitFor(async () => {
    await open();
    expect(choices()).toHaveLength(3);
  });
  selected.length = 0;
  await pickEach();
  expect(new Set(selected.map(({ id }) => id)).size).toBe(3);
  expect(selected.slice(0, 2).map(({ id }) => id)).toEqual(firstIds);
  expect(selected.every(({ source }) => source === 'recorded')).toBe(true);
  expect(repeatedEvents.filter((event) => event === recording[1])).toHaveLength(
    2,
  );
});

describe('features.timeline.markers', () => {
  const tick_ = (text: string) =>
    button(text).querySelector<HTMLElement>('.rr-custom-event__tick')!;
  const left = (text: string) =>
    button(text).closest<HTMLElement>('.rr-custom-event-container')!.style.left;

  it('colors markers from markers.color, then the timelineMarkerColor prop', async () => {
    await mount({
      timelineMarkerColor: 'rgb(0, 128, 0)',
      features: {
        timeline: {
          markers: { items: [{ id: 'one', timeOffset: 4000, text: 'Host' }] },
        },
      },
    });
    expect(tick_('Recorded').style.background).toBe('rgb(0, 128, 0)');
    player.$set({
      features: {
        timeline: {
          markers: {
            color: 'rgb(255, 0, 0)',
            items: [{ id: 'one', timeOffset: 4000, text: 'Host' }],
          },
        },
      },
    });
    await tick();
    expect(tick_('Recorded').style.background).toBe('rgb(255, 0, 0)');
    expect(tick_('Host').style.background).toBe('rgb(255, 0, 0)');
  });

  it('hides markers by kind with the toolbar switches, and shows them again', async () => {
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: { bug: { label: 'Bug' } },
            items: [{ id: 'one', timeOffset: 4000, text: 'Host' }],
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    const notes = target.querySelector<HTMLInputElement>(
      '[aria-label="Notes"]',
    )!;
    const customEvents = target.querySelector<HTMLInputElement>(
      '[aria-label="Custom events"]',
    )!;
    const markers = () => target.querySelectorAll('.rr-custom-event').length;
    expect(markers()).toBe(3);
    notes.click();
    await tick();
    expect(markers()).toBe(1);
    customEvents.click();
    await tick();
    expect(markers()).toBe(0);
    notes.click();
    customEvents.click();
    await tick();
    expect(markers()).toBe(3);
  });

  it('offers the markers setting, and not captions, for the host markers alone', async () => {
    await mount({
      events: [recording[0], recording[2]],
      features: {
        toolbar: true,
        timeline: {
          markers: { items: [{ id: 'one', timeOffset: 4000, text: 'Host' }] },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    expect(
      target.querySelector('[aria-label="Timeline markers"]'),
    ).not.toBeNull();
    expect(target.querySelector('[aria-label="Notes"]')).toBeNull();
    expect(target.querySelector('[aria-label="Custom events"]')).toBeNull();
    expect(target.querySelector('[aria-label="Captions"]')).toBeNull();
    target
      .querySelector<HTMLButtonElement>('[aria-label="Replay settings"]')!
      .click();
    await tick();
    expect(
      target.querySelectorAll('[aria-label="Timeline markers"]'),
    ).toHaveLength(0);
  });

  it('places markers on the compressed timeline where it draws their time', async () => {
    const move = (at: number): eventWithTime =>
      ({
        type: EventType.IncrementalSnapshot,
        timestamp: start + at,
        data: {
          source: 1,
          positions: [{ x: 1, y: 1, id: 1, timeOffset: 0 }],
        },
      } as eventWithTime);
    const events = [
      recording[0],
      move(500),
      move(1000),
      move(9000),
      move(9500),
      recording[2],
    ];
    const items = [{ id: 'one', timeOffset: 2000, text: 'Host' }];
    await mount({
      events,
      inactivePeriodThreshold: 1000,
      features: { timeline: { markers: { items } } },
    });
    const linear = parseFloat(left('Host'));
    expect(linear).toBeCloseTo(20, 1);
    player.$destroy();
    target.remove();
    await mount({
      events,
      inactivePeriodThreshold: 1000,
      features: {
        timeline: {
          compressInactive: { maxIdleShare: 0.2 },
          markers: { items },
        },
      },
    });
    // 2 s into the 8 s idle stretch, which is squeezed into 20% of the width.
    expect(parseFloat(left('Host'))).toBeGreaterThan(linear + 10);
  });
});

it('keeps what the setters changed when the same markers object is passed again', async () => {
  const markers = {
    items: [{ id: 'one', timeOffset: 4000, text: 'One' }],
    active: 'one',
  };
  await mount({ features: { timeline: { markers } } });
  player.setTimelineMarkers([{ id: 'two', timeOffset: 5000, text: 'Two' }]);
  player.setActiveTimelineMarker('two');
  player.$set({ features: { timeline: { markers } }, width: 640 });
  await tick();
  expect(() => button('One')).toThrow();
  expect(button('Two').getAttribute('aria-current')).toBe('true');
});

it('moves focus to a marker merged into another group inside a shadow root', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  target = root.appendChild(document.createElement('div'));
  player = new Player({
    target,
    props: { events: recording, autoPlay: false, skipInactive: false },
  });
  await tick();
  player.setTimelineMarkers([
    { id: 'a', timeOffset: 4000, text: 'A' },
    { id: 'b', timeOffset: 6000, text: 'B' },
  ]);
  await tick();
  button('B').focus();
  expect(root.activeElement).toBe(button('B'));
  player.setTimelineMarkers([
    { id: 'a', timeOffset: 4000, text: 'A' },
    { id: 'b', timeOffset: 4000, text: 'B' },
  ]);
  await tick();
  await tick();
  const layer = target.querySelector('.rr-timeline-markers')!;
  expect(layer.contains(root.activeElement)).toBe(true);
  host.remove();
});

it('lets setters called right after $set have the last word', async () => {
  await mount();
  player.$set({
    features: {
      timeline: {
        markers: {
          items: [{ id: 'b', timeOffset: 5000, text: 'B' }],
          active: 'b',
        },
      },
    },
  });
  player.setTimelineMarkers([]);
  player.setActiveTimelineMarker(null);
  await tick();
  expect(() => button('B')).toThrow();
  expect(target.querySelector('[aria-current="true"]')).toBeNull();
});

it('seeks to a marker past the old end once streamed events extend the recording', async () => {
  await mount({
    features: {
      timeline: {
        markers: { items: [{ id: 'late', timeOffset: 15000, text: 'Late' }] },
      },
    },
  });
  player.addEvent({
    type: EventType.Custom,
    timestamp: start + 20000,
    data: { tag: 'more', payload: {} },
  } as eventWithTime);
  (await reach('Late')).click();
  expect(player.getReplayer().getCurrentTime()).toBe(15000);
});

describe('recorded custom events', () => {
  const bars = () =>
    [...target.querySelectorAll<HTMLElement>('.rr-progress div')].filter(
      (el) => el.title === 'end',
    );

  it('stay small bars unless the host opts into markers', async () => {
    await mount({ tags: { end: 'rgb(255, 0, 0)' } });
    expect(bars()).toHaveLength(1);
    expect(() => button('end')).toThrow();
  });

  it('show as markers in their tag color with features.timeline.markers', async () => {
    await mount({
      tags: { end: 'rgb(255, 0, 0)' },
      features: { timeline: { markers: {} } },
    });
    expect(bars()).toHaveLength(0);
    const end = [...target.querySelectorAll('button')].find(
      (el) => el.getAttribute('aria-label') === 'Custom event: end',
    )!;
    expect(
      end.querySelector<HTMLElement>('.rr-custom-event__tick')!.style
        .background,
    ).toBe('rgb(255, 0, 0)');
  });
});

describe('stacked markers', () => {
  const ticksOf = (label: string) =>
    [
      ...[...target.querySelectorAll('button')]
        .find((el) => el.getAttribute('aria-label')?.startsWith(label))!
        .querySelectorAll<HTMLElement>('.rr-custom-event__tick'),
    ].map((tick) => ({
      color: tick.style.background,
      active: tick.classList.contains('rr-custom-event__tick--active'),
    }));
  const moreOf = (label: string) =>
    [...target.querySelectorAll('button')]
      .find((el) => el.getAttribute('aria-label')?.startsWith(label))!
      .querySelector('.rr-custom-event__more')?.textContent ?? null;
  const at = (id: string, color: string) => ({
    id,
    timeOffset: 5000,
    text: id,
    color,
  });

  it('show each marker of a stack as its own tick, in its own color', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [at('a', 'rgb(255, 0, 0)'), at('b', 'rgb(0, 128, 0)')],
            active: 'b',
          },
        },
      },
    });
    expect(ticksOf('2 timeline markers')).toEqual([
      { color: 'rgb(255, 0, 0)', active: false },
      { color: 'rgb(0, 128, 0)', active: true },
    ]);
  });

  it('show all of a three-marker stack', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              at('a', 'rgb(1, 1, 1)'),
              at('b', 'rgb(2, 2, 2)'),
              at('c', 'rgb(3, 3, 3)'),
            ],
          },
        },
      },
    });
    expect(ticksOf('3 timeline markers')).toHaveLength(3);
    expect(moreOf('3 timeline markers')).toBeNull();
  });

  it('count what a larger stack leaves out, the active marker shown', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              at('a', 'rgb(1, 1, 1)'),
              at('b', 'rgb(2, 2, 2)'),
              at('c', 'rgb(3, 3, 3)'),
              at('d', 'rgb(4, 4, 4)'),
              at('e', 'rgb(5, 5, 5)'),
            ],
            active: 'e',
          },
        },
      },
    });
    expect(ticksOf('5 timeline markers')).toEqual([
      { color: 'rgb(1, 1, 1)', active: false },
      { color: 'rgb(5, 5, 5)', active: true },
    ]);
    expect(moreOf('5 timeline markers')).toBe('+3');
  });
});

it('fits what a dense stack shows into its target, its name keeping the count', async () => {
  // Two four-marker stacks 10px apart on a 1000px timeline.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  const four = (from: number) =>
    Array.from({ length: 4 }, (_, i) => ({
      id: `${from}-${i}`,
      timeOffset: from + i,
      text: `M${from}-${i}`,
    }));
  await mount({
    features: {
      timeline: { markers: { items: [...four(5000), ...four(5100)] } },
    },
  });
  const stacks = [
    ...target.querySelectorAll<HTMLButtonElement>(
      '.rr-custom-event[aria-haspopup]',
    ),
  ].filter((button) =>
    button.getAttribute('aria-label')?.startsWith('4 timeline markers'),
  );
  expect(stacks).toHaveLength(2);
  for (const stack of stacks) {
    expect(stack.parentElement!.style.width).toBe('10px');
    // Two ticks fit in 10px; the count does not, so it is left out.
    expect(stack.querySelectorAll('.rr-custom-event__tick')).toHaveLength(2);
    expect(stack.querySelector('.rr-custom-event__more')).toBeNull();
  }
});

describe('a stack of markers', () => {
  const stack = {
    items: [
      { id: 'a', timeOffset: 5000, text: 'A', color: 'rgb(255, 0, 0)' },
      { id: 'b', timeOffset: 5000, text: 'B', color: 'rgb(0, 128, 0)' },
    ],
    active: 'b',
  };
  const choice = (text: string) =>
    [
      ...target.querySelectorAll<HTMLButtonElement>('.rr-custom-event__choice'),
    ].find(
      (el) => el.getAttribute('aria-label') === `Timeline marker: ${text}`,
    )!;

  it('opens its list on a click instead of selecting its first marker', async () => {
    const selected: TimelineMarkerSelection[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            ...stack,
            onSelect: (selection: TimelineMarkerSelection) =>
              selected.push(selection),
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="2 timeline markers: A"]')!
      .click();
    await tick();
    await tick();
    expect(selected).toEqual([]);
    expect(document.activeElement).toBe(choice('A'));
    choice('B').click();
    expect(selected.map((selection) => selection.id)).toEqual(['b']);
  });

  it('labels the current marker in its list and shows each marker in its color', async () => {
    await mount({ features: { timeline: { markers: stack } } });
    target
      .querySelector<HTMLButtonElement>('[aria-label="2 timeline markers: A"]')!
      .click();
    await tick();
    const current = (text: string) =>
      choice(text).querySelector('.rr-custom-event__current')?.textContent;
    expect([current('A'), current('B')]).toEqual([undefined, 'Current']);
    expect(
      choice('A').querySelector<HTMLElement>('.rr-custom-event__choice-tick')!
        .style.background,
    ).toBe('rgb(255, 0, 0)');
    const dialog = target.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-label')).toBe('2 timeline markers');
    expect(dialog.textContent).not.toContain('2 timeline markers');
  });
});

it("closes a stack's list after a pick and returns focus to the stack", async () => {
  await mount({
    features: {
      timeline: {
        markers: {
          items: [
            { id: 'a', timeOffset: 5000, text: 'A' },
            { id: 'b', timeOffset: 5000, text: 'B' },
          ],
        },
      },
    },
  });
  const trigger = target.querySelector<HTMLButtonElement>(
    '[aria-label="2 timeline markers: A"]',
  )!;
  trigger.click();
  await tick();
  await tick();
  target
    .querySelector<HTMLButtonElement>(
      '.rr-custom-event__choice[aria-label="Timeline marker: B"]',
    )!
    .click();
  await tick();
  expect(player.getReplayer().getCurrentTime()).toBe(5000);
  expect(target.querySelector('[role="dialog"]')).toBeNull();
  expect(target.querySelector('[role="tooltip"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);

  trigger.click();
  await tick();
  await tick();
  target
    .querySelector<HTMLElement>('.rr-custom-event__choice')!
    .dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
  await tick();
  expect(target.querySelector('[role="dialog"]')).toBeNull();
  expect(target.querySelector('[role="tooltip"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  trigger.blur();
  trigger.focus();
  await tick();
  expect(target.querySelector('[role="tooltip"]')).not.toBeNull();
});

describe('range markers', () => {
  // The timeline is 1000px wide here, so 100px is a tenth of the recording,
  // one second of its ten.
  const wide = () =>
    vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ left: 0, width: 1000, top: 0, height: 20 } as DOMRect);
  const pointer = (
    type: string,
    clientX: number,
    on: EventTarget = markerLayer(),
  ) =>
    on.dispatchEvent(
      new PointerEvent(type, { clientX, button: 0, bubbles: true }),
    );
  const lane = () =>
    target.querySelector<HTMLElement>('.rr-timeline-markers__lane');
  const range = {
    id: 'slow',
    timeOffset: 2000,
    endOffset: 6000,
    text: 'Slow search',
  };

  it('draw a range marker across its section, apart from point markers nearby', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [range, { id: 'near', timeOffset: 2000, text: 'Near' }],
          },
        },
      },
    });
    const container = button('Slow search').parentElement!;
    expect(container.style.left).toBe('20%');
    expect(container.style.width).toBe('40%');
    expect(container.querySelector('.rr-custom-event__range')).not.toBeNull();
    expect(await reach('Near')).toBeTruthy();
  });

  it('report a section dragged in the lane, and the drag does not seek', async () => {
    const changes: unknown[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            onMarkerChange: (change: unknown) => changes.push(change),
          },
        },
      },
    });
    wide();
    const before = player.getReplayer().getCurrentTime();
    pointer('pointerdown', 700, lane()!);
    pointer('pointermove', 400);
    pointer('pointerup', 300.06);
    markerLayer().click();
    // In whole milliseconds: 300.06px is 3000.6ms.
    expect(changes).toEqual([
      { type: 'create', timeOffset: 3001, endOffset: 7000 },
    ]);
    expect(player.getReplayer().getCurrentTime()).toBe(before);
  });

  it('seek on a click in the lane, as on the track', async () => {
    const changes: unknown[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            onMarkerChange: (change: unknown) => changes.push(change),
          },
        },
      },
    });
    wide();
    pointer('pointerdown', 500, lane()!);
    pointer('pointerup', 502);
    markerLayer().dispatchEvent(
      new MouseEvent('click', { clientX: 502, bubbles: true }),
    );
    expect(changes).toEqual([]);
    expect(player.getReplayer().getCurrentTime()).toBe(5020);
  });

  it('report a host range with the end dragged, its start kept', async () => {
    const changes: unknown[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            items: [range],
            onMarkerChange: (change: unknown) => changes.push(change),
          },
        },
      },
    });
    wide();
    const end = target.querySelector('.rr-custom-event__edge--end')!;
    pointer('pointerdown', 600, end);
    pointer('pointerup', 900);
    expect(changes).toEqual([
      { type: 'adjust', id: 'slow', timeOffset: 2000, endOffset: 9000 },
    ]);
  });

  it('report a host range moved by its bar, its length kept and within the recording', async () => {
    const changes: unknown[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            items: [range],
            onMarkerChange: (change: unknown) => changes.push(change),
          },
        },
      },
    });
    wide();
    const bar = button('Slow search');
    pointer('pointerdown', 300, bar);
    pointer('pointerup', 400);
    pointer('pointerdown', 300, bar);
    pointer('pointerup', 900);
    expect(changes).toEqual([
      { type: 'adjust', id: 'slow', timeOffset: 3000, endOffset: 7000 },
      { type: 'adjust', id: 'slow', timeOffset: 6000, endOffset: 10000 },
    ]);
  });

  it('select a host range on a click on its bar', async () => {
    const changes: unknown[] = [];
    const selected: TimelineMarkerSelection[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            items: [range],
            onMarkerChange: (change: unknown) => changes.push(change),
            onSelect: (selection: TimelineMarkerSelection) =>
              selected.push(selection),
          },
        },
      },
    });
    wide();
    const bar = button('Slow search');
    pointer('pointerdown', 300, bar);
    pointer('pointerup', 301);
    markerLayer().click();
    expect(changes).toEqual([]);
    expect(selected.map((selection) => selection.id)).toEqual(['slow']);
  });

  it('drop the ends of a range too short for them, so its bar stays clickable', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    const selected: TimelineMarkerSelection[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            // 2 px and 400 px wide on a 1000 px timeline.
            items: [
              { id: 'short', timeOffset: 1000, endOffset: 1020, text: 'Short' },
              range,
            ],
            onMarkerChange: () => {},
            onSelect: (selection: TimelineMarkerSelection) =>
              selected.push(selection),
          },
        },
      },
    });
    const edges = (text: string) =>
      button(text).parentElement!.querySelectorAll('.rr-custom-event__edge')
        .length;
    expect([edges('Short'), edges('Slow search')]).toEqual([0, 2]);
    wide();
    pointer('pointerdown', 101, button('Short'));
    pointer('pointerup', 101);
    expect(selected.map((selection) => selection.id)).toEqual(['short']);
  });

  it('offer no lane or ends without onMarkerChange', async () => {
    await mount({ features: { timeline: { markers: { items: [range] } } } });
    expect(lane()).toBeNull();
    expect(target.querySelector('.rr-custom-event__edge')).toBeNull();
  });

  it('reject a range that ends before it starts', async () => {
    await mount();
    expect(() =>
      player.setTimelineMarkers([{ ...range, endOffset: 2000 }]),
    ).toThrow(TypeError);
  });
});

describe('overlapping range markers', () => {
  const rowOf = (text: string) => button(text).parentElement!.style.top;
  const depth = () =>
    target
      .querySelector<HTMLElement>('.rr-controller')!
      .style.getPropertyValue('--rr-marker-depth');
  const mountRanges = (items: object[]) =>
    mount({ features: { timeline: { markers: { items } } } });

  it('take a row each below the track, and ranges that only meet share one', async () => {
    await mountRanges([
      { id: 'a', timeOffset: 1000, endOffset: 4000, text: 'A' },
      { id: 'b', timeOffset: 3000, endOffset: 6000, text: 'B' },
      { id: 'c', timeOffset: 6000, endOffset: 8000, text: 'C' },
    ]);
    // Rows are 12px apart, each bar 3px down its row.
    expect([rowOf('A'), rowOf('B'), rowOf('C')]).toEqual([
      '3px',
      '15px',
      '3px',
    ]);
    expect(depth()).toBe('24px');
  });

  it('sit just under the track while no point markers show', async () => {
    // A recording with nothing that shows as a point marker.
    const events = [
      recording[0],
      {
        type: EventType.IncrementalSnapshot,
        timestamp: start + 10000,
        data: {
          source: IncrementalSource.MouseMove,
          positions: [{ x: 0, y: 0, id: 1, timeOffset: 0 }],
        },
      },
    ] as eventWithTime[];
    await mount({
      events,
      features: {
        timeline: {
          markers: {
            items: [
              { id: 'a', timeOffset: 1000, endOffset: 4000, text: 'A' },
              { id: 'b', timeOffset: 3000, endOffset: 6000, text: 'B' },
            ],
          },
        },
      },
    });
    const lane = () => markerLayer().style.getPropertyValue('--rr-marker-lane');
    expect(lane()).toBe('4px');
    expect(depth()).toBe('8px');
    player.setTimelineMarkers([
      { id: 'a', timeOffset: 1000, endOffset: 4000, text: 'A' },
      { id: 'b', timeOffset: 3000, endOffset: 6000, text: 'B' },
      { id: 'p', timeOffset: 8000, text: 'Point' },
    ]);
    await tick();
    expect(lane()).toBe('20px');
    expect(depth()).toBe('24px');
  });

  it('grow the timeline by the rows they need, all in reach', async () => {
    await mountRanges(
      ['A', 'B', 'C', 'D'].map((text, index) => ({
        id: text,
        timeOffset: 1000 + index * 500,
        endOffset: 8000,
        text,
      })),
    );
    expect(['A', 'B', 'C', 'D'].map(rowOf)).toEqual([
      '3px',
      '15px',
      '27px',
      '39px',
    ]);
    expect(depth()).toBe('48px');
    // The player makes room for the taller controls: its default 576px
    // replay, 80px of controls and the rows.
    expect(target.querySelector<HTMLElement>('.rr-player')!.style.height).toBe(
      `${576 + 80 + 48}px`,
    );
    expect(
      target.querySelector(
        '.rr-timeline-markers > .rr-custom-event-container--range',
      ),
    ).toBeNull();
  });

  it('give ranges drawn at their minimum width rows of their own', async () => {
    // 1000px for ten seconds: each 1ms range is drawn 8px wide.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    await mountRanges([
      { id: 'a', timeOffset: 1000, endOffset: 1001, text: 'A' },
      { id: 'b', timeOffset: 1002, endOffset: 1003, text: 'B' },
      { id: 'c', timeOffset: 2000, endOffset: 2001, text: 'C' },
    ]);
    expect([rowOf('A'), rowOf('B'), rowOf('C')]).toEqual([
      '3px',
      '15px',
      '3px',
    ]);
  });

  it('give ranges past the end rows of their own, as they are drawn', async () => {
    // A ten-second recording: both ranges are drawn at its end, 8px wide.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    await mountRanges([
      { id: 'a', timeOffset: 11000, endOffset: 12000, text: 'A' },
      { id: 'b', timeOffset: 13000, endOffset: 14000, text: 'B' },
    ]);
    expect([rowOf('A'), rowOf('B')]).toEqual(['3px', '15px']);
  });

  it('take one row for a range alone, and none without ranges', async () => {
    await mountRanges([
      { id: 'a', timeOffset: 1000, endOffset: 4000, text: 'A' },
    ]);
    expect(depth()).toBe('12px');
    player.setTimelineMarkers([{ id: 'p', timeOffset: 1000, text: 'Point' }]);
    await tick();
    expect(depth()).toBe('0px');
  });
});

describe('moving a range on the compressed timeline', () => {
  it('keeps its duration where idle time is drawn narrower', async () => {
    const move = (at: number): eventWithTime =>
      ({
        type: EventType.IncrementalSnapshot,
        timestamp: start + at,
        data: {
          source: 1,
          positions: [{ x: 1, y: 1, id: 1, timeOffset: 0 }],
        },
      } as eventWithTime);
    const changes: { timeOffset: number; endOffset: number }[] = [];
    await mount({
      events: [
        recording[0],
        move(500),
        move(1000),
        move(9000),
        move(9500),
        recording[2],
      ],
      inactivePeriodThreshold: 1000,
      features: {
        timeline: {
          // The 8 s idle stretch takes 20% of the width, from 40% to 60%.
          compressInactive: { maxIdleShare: 0.2 },
          markers: {
            items: [
              { id: 'late', timeOffset: 9000, endOffset: 9500, text: 'Late' },
            ],
            onMarkerChange: (change: {
              timeOffset: number;
              endOffset: number;
            }) => changes.push(change),
          },
        },
      },
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 1000,
      top: 0,
      height: 20,
    } as DOMRect);
    const bar = button('Late');
    bar.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 700,
        button: 0,
        bubbles: true,
      }),
    );
    markerLayer().dispatchEvent(
      new PointerEvent('pointerup', { clientX: 500, button: 0, bubbles: true }),
    );
    expect(changes).toHaveLength(1);
    expect(changes[0].endOffset - changes[0].timeOffset).toBe(500);
    expect(changes[0].timeOffset).toBeLessThan(9000);
  });
});

describe('dragging a range', () => {
  it('closes the panel and keeps it closed until the drag ends', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              { id: 'r', timeOffset: 2000, endOffset: 6000, text: 'Range' },
            ],
            onMarkerChange: () => {},
          },
        },
      },
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 1000,
      top: 0,
      height: 20,
    } as DOMRect);
    const bar = button('Range');
    const panel = () => target.querySelector('[role="tooltip"]');
    bar.dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(panel()).not.toBeNull();
    target.querySelector('.rr-custom-event__edge--end')!.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 0,
        button: 0,
        bubbles: true,
      }),
    );
    await tick();
    expect(panel()).toBeNull();
    bar.dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(panel()).toBeNull();
    markerLayer().dispatchEvent(
      new PointerEvent('pointerup', { clientX: 0, button: 0, bubbles: true }),
    );
    bar.dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(panel()).not.toBeNull();
  });
});

describe('range drags, guarded', () => {
  const range = { id: 'r', timeOffset: 2000, endOffset: 6000, text: 'Range' };
  const wide = () =>
    vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ left: 0, width: 1000, top: 0, height: 20 } as DOMRect);
  const pointer = (
    type: string,
    clientX: number,
    on: EventTarget = markerLayer(),
    pointerId = 1,
  ) =>
    on.dispatchEvent(
      new PointerEvent(type, { clientX, button: 0, bubbles: true, pointerId }),
    );
  const changes: { timeOffset: number; endOffset: number }[] = [];
  const mountRange = (items: object[] = [range]) =>
    mount({
      features: {
        timeline: {
          markers: {
            items,
            onMarkerChange: (change: {
              timeOffset: number;
              endOffset: number;
            }) => changes.push(change),
          },
        },
      },
    });
  afterEach(() => {
    changes.length = 0;
  });

  it('recovers when capture fails and the first pointer releases elsewhere', async () => {
    await mountRange();
    wide();
    const layer = markerLayer();
    Object.defineProperty(layer, 'setPointerCapture', {
      configurable: true,
      value: () => {
        throw new Error('inactive pointer');
      },
    });
    pointer('pointerdown', 300, button('Range'), 1);
    pointer('pointerup', 530, document.body, 1);
    Object.defineProperty(layer, 'setPointerCapture', { value: () => {} });
    pointer('pointerdown', 300, button('Range'), 2);
    pointer('pointermove', 400, layer, 2);
    pointer('pointerup', 400, layer, 2);
    expect(changes).toHaveLength(1);
  });
  it('select a host range with the text it has at release', async () => {
    const selected: TimelineMarkerSelection[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            items: [range],
            onMarkerChange: () => {},
            onSelect: (selection: TimelineMarkerSelection) =>
              selected.push(selection),
          },
        },
      },
    });
    wide();
    pointer('pointerdown', 300, button('Range'));
    player.setTimelineMarkers([{ ...range, text: 'Range, renamed' }]);
    await tick();
    pointer('pointerup', 300);
    expect(selected.map((selection) => selection.text)).toEqual([
      'Range, renamed',
    ]);
  });

  it('show no seek preview while a drag follows the pointer', async () => {
    await mount({
      features: {
        timeline: {
          seekPreview: true,
          markers: { onMarkerChange: () => {} },
        },
      },
    });
    wide();
    pointer(
      'pointermove',
      300,
      target.querySelector('.rr-timeline-markers__lane')!,
    );
    await tick();
    expect(
      target.querySelector('.rr-progress > .rr-seek-preview'),
    ).not.toBeNull();
    pointer(
      'pointerdown',
      100,
      target.querySelector('.rr-timeline-markers__lane')!,
    );
    pointer('pointermove', 500);
    await tick();
    expect(target.querySelector('.rr-progress > .rr-seek-preview')).toBeNull();
    pointer('pointerup', 500);
  });

  it('move the dragged bar itself, with guides to the track and their times', async () => {
    await mountRange();
    wide();
    const container = () => button('Range').parentElement!;
    const guides = () => [
      ...target.querySelectorAll<HTMLElement>(
        '.rr-timeline-markers .rr-seek-preview',
      ),
    ];
    pointer('pointerdown', 300, button('Range'));
    await tick();
    expect(guides()).toHaveLength(0);
    pointer('pointermove', 500);
    await tick();
    expect([container().style.left, container().style.width]).toEqual([
      '40%',
      '40%',
    ]);
    expect(
      guides().map((guide) => [guide.style.left, guide.textContent?.trim()]),
    ).toEqual([
      ['40%', '00:04'],
      ['80%', '00:08'],
    ]);
    expect(target.querySelector('.rr-timeline-markers__draft')).toBeNull();
    pointer('pointerup', 500);
    await tick();
    expect(guides()).toHaveLength(0);
  });

  it('fit drag guides to a track resized while the pointer holds still', async () => {
    const callbacks: (() => void)[] = [];
    class TestResizeObserver implements ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(() => callback([], this));
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    let width = 1000;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
      () => width,
    );
    await mountRange();
    wide();
    const boxes = () => [
      ...target.querySelectorAll<HTMLElement>(
        '.rr-timeline-markers .rr-seek-preview__box',
      ),
    ];
    pointer('pointerdown', 300, button('Range'));
    pointer('pointermove', 500);
    await tick();
    expect(boxes().map((box) => box.style.maxWidth)).toEqual([
      '1000px',
      '1000px',
    ]);
    width = 400;
    for (const resize of callbacks) resize();
    await tick();
    expect(boxes().map((box) => box.style.maxWidth)).toEqual([
      '400px',
      '400px',
    ]);
    pointer('pointerup', 500);
  });

  it('draw a new section as a bar in the first free row', async () => {
    await mountRange();
    wide();
    const draft = () =>
      target.querySelector<HTMLElement>('.rr-timeline-markers__draft');
    pointer(
      'pointerdown',
      300,
      target.querySelector('.rr-timeline-markers__lane')!,
    );
    pointer('pointermove', 500);
    await tick();
    expect(
      draft()?.closest('.rr-timeline-markers__rows-content'),
    ).not.toBeNull();
    expect(draft()?.style.top).toBe('15px');
    pointer('pointerup', 500);
    pointer(
      'pointerdown',
      700,
      target.querySelector('.rr-timeline-markers__lane')!,
    );
    pointer('pointermove', 900);
    await tick();
    expect(draft()?.style.top).toBe('3px');
    pointer('pointerup', 900);
  });

  it('keep a range with movable: false in place, still selectable', async () => {
    const selected: TimelineMarkerSelection[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            items: [{ ...range, movable: false }],
            onMarkerChange: (change: {
              timeOffset: number;
              endOffset: number;
            }) => changes.push(change),
            onSelect: (selection: TimelineMarkerSelection) =>
              selected.push(selection),
          },
        },
      },
    });
    wide();
    expect(target.querySelector('.rr-custom-event__edge')).toBeNull();
    pointer('pointerdown', 300, button('Range'));
    pointer('pointermove', 600);
    pointer('pointerup', 600);
    button('Range').click();
    expect(changes).toEqual([]);
    expect(selected.map((selection) => selection.id)).toEqual(['r']);
    expect(() =>
      player.setTimelineMarkers([
        { ...range, movable: 'no' as unknown as boolean },
      ]),
    ).toThrow(TypeError);
  });

  it('leave the layout alone for a click in the lane', async () => {
    await mountRange([]);
    wide();
    const depth = () =>
      target
        .querySelector<HTMLElement>('.rr-controller')!
        .style.getPropertyValue('--rr-marker-depth');
    pointer(
      'pointerdown',
      300,
      target.querySelector('.rr-timeline-markers__lane')!,
    );
    await tick();
    expect(target.querySelector('.rr-timeline-markers__draft')).toBeNull();
    expect(depth()).toBe('0px');
    pointer('pointerup', 301);
  });

  it('offer no lane while the toolbar hides every kind of marker', async () => {
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: { bug: { label: 'Bug' } },
            items: [range],
            onMarkerChange: () => {},
          },
        },
      },
    });
    const lane = () => target.querySelector('.rr-timeline-markers__lane');
    expect(lane()).not.toBeNull();
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    target
      .querySelector<HTMLElement>('[role="switch"][aria-label="Notes"]')!
      .click();
    await tick();
    expect(lane()).not.toBeNull();
    target
      .querySelector<HTMLElement>(
        '[role="switch"][aria-label="Custom events"]',
      )!
      .click();
    await tick();
    expect(lane()).toBeNull();
    expect(target.querySelector('.rr-timeline--markers')).toBeNull();
  });

  it('end without a report when the host makes the dragged range unmovable', async () => {
    await mountRange();
    wide();
    pointer('pointerdown', 300, button('Range'));
    pointer('pointermove', 500);
    player.setTimelineMarkers([{ ...range, movable: false }]);
    await tick();
    pointer('pointerup', 500);
    expect(changes).toEqual([]);
  });

  it('add a point on a double-click in the lane, after the first click seeks', async () => {
    await mountRange([]);
    wide();
    const lane = target.querySelector('.rr-timeline-markers__lane')!;
    pointer('pointerdown', 300, lane);
    pointer('pointerup', 300);
    expect(player.getReplayer().getCurrentTime()).toBe(3000);
    pointer('pointerdown', 302, lane);
    pointer('pointerup', 302);
    expect(changes).toEqual([{ type: 'create', timeOffset: 3020 }]);
    pointer('pointerdown', 600, lane);
    pointer('pointerup', 600);
    pointer('pointerdown', 700, lane);
    pointer('pointerup', 700);
    expect(changes).toHaveLength(1);
  });

  it('count a double-click only from two lane clicks in one place, with nothing between', async () => {
    await mountRange();
    wide();
    const lane = target.querySelector('.rr-timeline-markers__lane')!;
    const press = (
      type: string,
      clientX: number,
      clientY: number,
      on: EventTarget,
    ) =>
      on.dispatchEvent(
        new PointerEvent(type, { clientX, clientY, button: 0, bubbles: true }),
      );
    const layer = target.querySelector('.rr-timeline-markers')!;
    // A lane click, a drag of the range, then a click at the first spot.
    press('pointerdown', 100, 10, lane);
    press('pointerup', 100, 10, layer);
    press('pointerdown', 300, 30, button('Range'));
    press('pointermove', 500, 30, layer);
    press('pointerup', 500, 30, layer);
    press('pointerdown', 100, 10, lane);
    press('pointerup', 100, 10, layer);
    expect(
      changes.filter(
        (change) => !('endOffset' in change) || change.endOffset === undefined,
      ),
    ).toEqual([]);
    // Two clicks at one x but far apart up and down.
    press('pointerdown', 700, 10, lane);
    press('pointerup', 700, 10, layer);
    press('pointerdown', 700, 40, lane);
    press('pointerup', 700, 40, layer);
    expect(changes.filter((change) => change.endOffset === undefined)).toEqual(
      [],
    );
  });

  it('count no double-click across a click on the track', async () => {
    await mountRange([]);
    wide();
    const lane = target.querySelector('.rr-timeline-markers__lane')!;
    const track = target.querySelector('.rr-progress')!;
    pointer('pointerdown', 300, lane);
    pointer('pointerup', 300);
    pointer('pointerdown', 600, track);
    track.dispatchEvent(
      new MouseEvent('click', { clientX: 600, bubbles: true }),
    );
    pointer('pointerdown', 300, lane);
    pointer('pointerup', 300);
    expect(changes).toEqual([]);
  });

  it('add a point on a double-click in the lane inside a closed shadow root', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = host.attachShadow({ mode: 'closed' });
    target = document.createElement('div');
    root.append(target);
    player = new Player({
      target,
      props: {
        events: recording,
        autoPlay: false,
        skipInactive: false,
        features: {
          timeline: {
            markers: {
              onMarkerChange: (change: {
                timeOffset: number;
                endOffset: number;
              }) => changes.push(change),
            },
          },
        },
      },
    });
    await tick();
    wide();
    const lane = target.querySelector('.rr-timeline-markers__lane')!;
    const layer = target.querySelector('.rr-timeline-markers')!;
    // Browsers show listeners outside a closed root only its host.
    const press = (type: string, on: Element) => {
      const event = new PointerEvent(type, {
        clientX: 300,
        button: 0,
        bubbles: true,
        composed: true,
        pointerId: 1,
      });
      const path = event.composedPath.bind(event);
      event.composedPath = () =>
        event.currentTarget === document
          ? [host, document.body, document.documentElement, document, window]
          : path();
      on.dispatchEvent(event);
    };
    try {
      press('pointerdown', lane);
      press('pointerup', layer);
      press('pointerdown', lane);
      press('pointerup', layer);
      expect(changes).toEqual([{ type: 'create', timeOffset: 3000 }]);
    } finally {
      player.$destroy();
      host.remove();
    }
  });

  it('report no drag in the lane right after live mode is set', async () => {
    await mountRange([]);
    wide();
    player.getReplayer().setConfig({ liveMode: true });
    const lane = target.querySelector('.rr-timeline-markers__lane')!;
    pointer('pointerdown', 300, lane);
    pointer('pointermove', 600);
    pointer('pointerup', 600);
    expect(changes).toEqual([]);
  });

  it('add no marker while Notes is off and the last note is gone', async () => {
    await mount({
      events: [recording[0], { ...recording[0], timestamp: start + 10000 }],
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: { bug: { label: 'Bug' } },
            items: [
              { id: 'n', timeOffset: 3000, text: 'Note' },
              { id: 'b', timeOffset: 6000, text: 'Bug', kind: 'bug' },
            ],
            onMarkerChange: (change: {
              timeOffset: number;
              endOffset: number;
            }) => changes.push(change),
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    target
      .querySelector<HTMLElement>('[role="switch"][aria-label="Notes"]')!
      .click();
    await tick();
    player.setTimelineMarkers([]);
    await tick();
    target.querySelector('.rr-player')!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'm',
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    expect(changes).toEqual([]);
    expect(target.querySelector('.rr-timeline-markers__lane')).toBeNull();
  });

  it('keep kind switches the viewer used, also after the toolbar comes back', async () => {
    await mount({
      events: [recording[0], { ...recording[0], timestamp: start + 10000 }],
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: { bug: { label: 'Bug' } },
            items: [
              { id: 'n', timeOffset: 3000, text: 'Note' },
              { id: 'b', timeOffset: 6000, text: 'Bug', kind: 'bug' },
            ],
          },
        },
      },
    });
    const open = async () => {
      const trigger = target.querySelector<HTMLButtonElement>(
        '[aria-label="Timeline activity"]',
      )!;
      if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
      await tick();
    };
    await open();
    const notes = () =>
      target.querySelector<HTMLElement>('[role="switch"][aria-label="Notes"]');
    notes()!.click();
    await tick();
    notes()!.click();
    await tick();
    player.setTimelineMarkers([{ id: 'n', timeOffset: 3000, text: 'Note' }]);
    await tick();
    expect(notes()).not.toBeNull();
    player.$set({ features: { timeline: { markers: {} } } });
    await tick();
    player.$set({
      features: {
        toolbar: true,
        timeline: { markers: { kinds: { bug: { label: 'Bug' } } } },
      },
    });
    await tick();
    player.setTimelineMarkers([{ id: 'n', timeOffset: 3000, text: 'Note' }]);
    await tick();
    await open();
    expect(notes()).not.toBeNull();
  });

  it('add a point on M at the playhead moment right after earlier events arrive', async () => {
    const created: unknown[] = [];
    await mount({
      features: {
        timeline: {
          compressInactive: true,
          markers: {
            onMarkerChange: (change: unknown) => created.push(change),
          },
        },
      },
    });
    // No frame passes, so the timeline has not caught up yet.
    player.addEvent({
      type: EventType.Custom,
      timestamp: start - 2000,
      data: { tag: 'early', payload: {} },
    });
    target.querySelector('.rr-player')!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'm',
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    expect(created).toEqual([{ type: 'create', timeOffset: 2000 }]);
  });

  it('stop a range drag when its kind makes it a chapter', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            kinds: {
              section: { label: 'Section' },
              chapter: { label: 'Chapter', display: 'chapter' },
            },
            items: [{ ...range, kind: 'section' }],
            onMarkerChange: (change: {
              timeOffset: number;
              endOffset: number;
            }) => changes.push(change),
          },
        },
      },
    });
    wide();
    pointer(
      'pointerdown',
      300,
      target.querySelector('[aria-label="Section: Range"]')!,
    );
    pointer('pointermove', 500);
    player.setTimelineMarkers([{ ...range, kind: 'chapter' }]);
    await tick();
    pointer('pointerup', 500);
    expect(changes).toEqual([]);
  });

  it('add no point on M right after live mode is set', async () => {
    await mountRange([]);
    player.getReplayer().setConfig({ liveMode: true });
    target.querySelector('.rr-player')!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'm',
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    expect(changes).toEqual([]);
  });

  it('stop drawing a drag the moment its range changes under it', async () => {
    await mountRange();
    wide();
    const guides = () =>
      target.querySelectorAll('.rr-timeline-markers .rr-seek-preview');
    pointer('pointerdown', 300, button('Range'));
    pointer('pointermove', 500);
    await tick();
    expect(guides()).toHaveLength(2);
    player.setTimelineMarkers([{ ...range, timeOffset: 1000 }]);
    await tick();
    expect(guides()).toHaveLength(0);
    pointer('pointerup', 500);
    expect(changes).toEqual([]);
  });

  it('let viewers add markers while points of a chapter kind show', async () => {
    await mount({
      // Nothing recorded shows as a marker of another kind.
      events: [recording[0], { ...recording[0], timestamp: start + 10000 }],
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: { chapter: { label: 'Chapter', display: 'chapter' } },
            items: [
              { id: 'p', timeOffset: 3000, text: 'Point', kind: 'chapter' },
            ],
            onMarkerChange: (change: {
              timeOffset: number;
              endOffset: number;
            }) => changes.push(change),
          },
        },
      },
    });
    expect(target.querySelector('.rr-timeline-markers__lane')).not.toBeNull();
    expect(target.querySelector('.rr-timeline--markers')).not.toBeNull();
  });

  it('add a point at the playhead on M, unless the key is typed into a field', async () => {
    await mountRange([]);
    player.goto(4321, false);
    await tick();
    const press = (on: Element, init: KeyboardEventInit = {}) =>
      on.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'm',
          bubbles: true,
          cancelable: true,
          composed: true,
          ...init,
        }),
      );
    const slider = target.querySelector('[role="slider"]')!;
    press(slider);
    press(slider, { ctrlKey: true });
    const field = document.createElement('input');
    target.querySelector('.rr-controller')!.append(field);
    press(field);
    expect(changes).toEqual([{ type: 'create', timeOffset: 4321 }]);
  });

  it("leave M to a field focused inside a web component's closed shadow root", async () => {
    await mountRange([]);
    player.goto(4321, false);
    await tick();
    // A web component in the player, with a field in its closed root.
    const host = document.createElement('div');
    target.querySelector('.rr-controller')!.append(host);
    const shadow = host.attachShadow({ mode: 'closed' });
    const field = document.createElement('input');
    shadow.append(field);
    field.focus();
    // Browsers retarget a key typed in a closed root to its host for
    // listeners outside; happy-dom does not, so the path is hidden by hand.
    const typed = new KeyboardEvent('keydown', {
      key: 'm',
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    const path = typed.composedPath.bind(typed);
    let routed = false;
    typed.composedPath = () => {
      if (!routed) {
        routed = true;
        return path();
      }
      return path().filter(
        (node) =>
          !(node instanceof Node && node.getRootNode() === shadow) &&
          node !== shadow,
      );
    };
    try {
      expect(field.dispatchEvent(typed)).toBe(true);
      expect(changes).toEqual([]);
    } finally {
      field.blur();
      host.remove();
    }
    target.querySelector('.rr-player')!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'm',
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
    expect(changes).toEqual([{ type: 'create', timeOffset: 4321 }]);
  });

  it('give M to the innermost player, also inside a closed shadow root', async () => {
    const outerChanges: unknown[] = [];
    const innerChanges: unknown[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            onMarkerChange: (change: unknown) => outerChanges.push(change),
          },
        },
      },
    });
    const outer = target.querySelector('.rr-player')!;
    const press = (on: Element) =>
      on.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'm',
          bubbles: true,
          cancelable: true,
          composed: true,
        }),
      );
    const mountInner = (into: Element, markers: object) =>
      new Player({
        target: into,
        props: {
          events: recording,
          autoPlay: false,
          features: { timeline: { markers } },
        },
      });
    const plain = document.createElement('div');
    outer.append(plain);
    const quiet = mountInner(plain, {});
    const host = document.createElement('div');
    outer.append(host);
    const shadow = host.attachShadow({ mode: 'closed' });
    const inner = document.createElement('div');
    shadow.append(inner);
    const taking = mountInner(inner, {
      onMarkerChange: (change: unknown) => innerChanges.push(change),
    });
    try {
      await tick();
      press(plain.querySelector('.rr-player')!);
      press(inner.querySelector('.rr-player')!);
      expect(outerChanges).toEqual([]);
      expect(innerChanges).toHaveLength(1);
      press(
        target.querySelector('.rr-player > .rr-controller [role="slider"]')!,
      );
      expect(outerChanges).toHaveLength(1);
    } finally {
      quiet.$destroy();
      taking.$destroy();
    }
  });

  it('report nothing for a drag whose pointer the browser takes back', async () => {
    await mountRange([]);
    wide();
    pointer(
      'pointerdown',
      100,
      target.querySelector('.rr-timeline-markers__lane')!,
    );
    pointer('pointermove', 500);
    await tick();
    expect(target.querySelector('.rr-timeline-markers__draft')).not.toBeNull();
    pointer('lostpointercapture', 500);
    await tick();
    expect(target.querySelector('.rr-timeline-markers__draft')).toBeNull();
    pointer('pointerup', 500);
    expect(changes).toEqual([]);
  });

  it('report nothing for an end dragged onto the other end', async () => {
    await mountRange();
    wide();
    pointer(
      'pointerdown',
      600,
      target.querySelector('.rr-custom-event__edge--end')!,
    );
    pointer('pointerup', 200);
    expect(changes).toEqual([]);
  });

  it('follow only the pointer that started the drag', async () => {
    await mountRange([]);
    wide();
    pointer(
      'pointerdown',
      100,
      target.querySelector('.rr-timeline-markers__lane')!,
      1,
    );
    pointer('pointerup', 900, markerLayer(), 2);
    expect(changes).toEqual([]);
    pointer('pointerup', 300, markerLayer(), 1);
    expect(changes).toEqual([
      { type: 'create', timeOffset: 1000, endOffset: 3000 },
    ]);
  });

  it('end without a report when the host replaces the dragged range', async () => {
    await mountRange();
    wide();
    pointer('pointerdown', 300, button('Range'));
    player.setTimelineMarkers([
      { ...range, timeOffset: 1000, endOffset: 3000 },
    ]);
    await tick();
    pointer('pointerup', 500);
    expect(changes).toEqual([]);
  });

  it('suppress the click after a drag that came back to its start', async () => {
    const selected: unknown[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            items: [range],
            onMarkerChange: () => {},
            onSelect: (selection: unknown) => selected.push(selection),
          },
        },
      },
    });
    wide();
    const bar = button('Range');
    pointer('pointerdown', 300, bar);
    pointer('pointermove', 600);
    pointer('pointerup', 301);
    markerLayer().click();
    expect(selected).toEqual([]);
  });

  it('move a range set past the end as the part the recording covers', async () => {
    await mountRange([
      { id: 'long', timeOffset: 0, endOffset: 20000, text: 'Long' },
    ]);
    wide();
    pointer('pointerdown', 500, button('Long'));
    pointer('pointerup', 300);
    expect(changes).toEqual([
      expect.objectContaining({ timeOffset: 0, endOffset: 10000 }),
    ]);
  });
});

describe("a stack's list", () => {
  it('stays open while focus moves inside it, and closes when focus leaves', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              { id: 'a', timeOffset: 5000, text: 'A' },
              { id: 'b', timeOffset: 5000, text: 'B' },
            ],
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="2 timeline markers: A"]')!
      .click();
    await tick();
    const dialog = () => target.querySelector('[role="dialog"]');
    const choices = target.querySelectorAll<HTMLButtonElement>(
      'button.rr-custom-event__choice',
    );
    expect(document.activeElement).toBe(choices[0]);
    choices[1].focus();
    await tick();
    expect(dialog()).not.toBeNull();
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    try {
      elsewhere.focus();
      await tick();
      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(elsewhere);
    } finally {
      elsewhere.remove();
    }
  });
});

describe('the panel, kept in step', () => {
  it("keeps a stack's list open as focus moves in it inside a closed shadow root", async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'closed' });
    const inner = document.createElement('div');
    shadow.append(inner);
    const selected: string[] = [];
    const shadowPlayer = new Player({
      target: inner,
      props: {
        events: recording,
        autoPlay: false,
        features: {
          timeline: {
            markers: {
              items: [
                { id: 'a', timeOffset: 5000, text: 'A' },
                { id: 'b', timeOffset: 5000, text: 'B' },
              ],
              onSelect: (selection: TimelineMarkerSelection) =>
                selected.push(selection.id),
            },
          },
        },
      },
    });
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    try {
      await tick();
      const stack = inner.querySelector<HTMLButtonElement>(
        '[aria-label="2 timeline markers: A"]',
      )!;
      stack.click();
      await tick();
      const choice = inner.querySelector<HTMLButtonElement>(
        'button.rr-custom-event__choice[aria-label="Timeline marker: B"]',
      )!;
      choice.focus();
      await tick();
      expect(inner.querySelector('[role="dialog"]')).not.toBeNull();
      choice.click();
      expect(selected).toEqual(['b']);
      stack.click();
      await tick();
      expect(inner.querySelector('[role="dialog"]')).not.toBeNull();
      elsewhere.focus();
      await tick();
      expect(inner.querySelector('[role="dialog"]')).toBeNull();
    } finally {
      elsewhere.remove();
      shadowPlayer.$destroy();
      host.remove();
    }
  });

  it('closes a list whose markers are removed, so previews show again', async () => {
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              { id: 'a', timeOffset: 5000, text: 'A' },
              { id: 'b', timeOffset: 5000, text: 'B' },
            ],
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="2 timeline markers: A"]')!
      .click();
    await tick();
    player.setTimelineMarkers([{ id: 'c', timeOffset: 8000, text: 'C' }]);
    await tick();
    button('C').dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(target.querySelector('[role="tooltip"]')?.textContent).toContain(
      'C',
    );
  });

  it('resizes a range set past the end within the recording', async () => {
    const changes: { timeOffset: number; endOffset: number }[] = [];
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              { id: 'long', timeOffset: 2000, endOffset: 20000, text: 'Long' },
            ],
            onMarkerChange: (change: {
              timeOffset: number;
              endOffset: number;
            }) => changes.push(change),
          },
        },
      },
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 1000,
      top: 0,
      height: 20,
    } as DOMRect);
    target.querySelector('.rr-custom-event__edge--start')!.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 200,
        button: 0,
        bubbles: true,
      }),
    );
    markerLayer().dispatchEvent(
      new PointerEvent('pointerup', { clientX: 300, button: 0, bubbles: true }),
    );
    expect(changes).toEqual([
      expect.objectContaining({ timeOffset: 3000, endOffset: 10000 }),
    ]);
  });
});

describe('the panel as the markers change', () => {
  const stack = {
    items: [
      { id: 'a', timeOffset: 5000, text: 'A' },
      { id: 'b', timeOffset: 5000, text: 'B' },
    ],
  };
  const open = async () => {
    target
      .querySelector<HTMLButtonElement>('[aria-label="2 timeline markers: A"]')!
      .click();
    await tick();
  };
  const current = () =>
    target
      .querySelector('button.rr-custom-event__choice[aria-current="true"]')
      ?.getAttribute('aria-label');

  it('moves the Current label in an open list with setActiveTimelineMarker()', async () => {
    await mount({
      features: { timeline: { markers: { ...stack, active: 'a' } } },
    });
    await open();
    expect(current()).toBe('Timeline marker: A');
    player.setActiveTimelineMarker('b');
    await tick();
    expect(current()).toBe('Timeline marker: B');
  });

  it("shows a stack's list on hover, to pick from without a click", async () => {
    vi.useFakeTimers();
    try {
      const selected: string[] = [];
      await mount({
        features: {
          timeline: {
            markers: {
              ...stack,
              onSelect: (selection: TimelineMarkerSelection) =>
                selected.push(selection.id),
            },
          },
        },
      });
      const trigger = target.querySelector<HTMLButtonElement>(
        '[aria-label="2 timeline markers: A"]',
      )!;
      const dialog = () => target.querySelector('[role="dialog"]');
      trigger.dispatchEvent(new MouseEvent('mouseenter'));
      await tick();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      trigger.dispatchEvent(new MouseEvent('mouseleave'));
      dialog()!.dispatchEvent(new MouseEvent('mouseenter'));
      vi.advanceTimersByTime(1000);
      await tick();
      expect(dialog()).not.toBeNull();
      button('B').click();
      await tick();
      expect(selected).toEqual(['b']);
      expect(dialog()).toBeNull();
      expect(target.querySelector('[role="tooltip"]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports the caption area covered while a panel is open', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    const container = document.body.appendChild(document.createElement('div'));
    const replayer = new Replayer(recording, { root });
    const probe = new CaptionsCoveredProbe({
      target: container,
      props: {
        props: {
          replayer,
          container,
          showController: true,
          autoPlay: false,
          skipInactive: false,
          speedOption: [1],
          inactiveColor: '#D4D4D4',
          features: { timeline: { markers: {} } },
          timelineMarkers: stack.items,
        },
      },
    });
    const covered = () =>
      container.querySelector('.captions-covered')?.textContent === 'true';
    try {
      await tick();
      expect(covered()).toBe(false);
      container
        .querySelector('[aria-label="2 timeline markers: A"]')!
        .dispatchEvent(new MouseEvent('mouseenter'));
      await tick();
      expect(covered()).toBe(true);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await tick();
      expect(covered()).toBe(false);
    } finally {
      probe.$destroy();
      replayer.destroy();
      root.remove();
      container.remove();
    }
  });

  it('keeps a hovered list open once focus moves into it', async () => {
    vi.useFakeTimers();
    try {
      await mount({ features: { timeline: { markers: stack } } });
      const trigger = target.querySelector<HTMLButtonElement>(
        '[aria-label="2 timeline markers: A"]',
      )!;
      trigger.dispatchEvent(new MouseEvent('mouseenter'));
      await tick();
      button('B').focus();
      trigger.dispatchEvent(new MouseEvent('mouseleave'));
      vi.advanceTimersByTime(1000);
      await tick();
      expect(target.querySelector('[role="dialog"]')).not.toBeNull();
      expect(document.activeElement).toBe(button('B'));
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows a summary, not the list, while a stack has keyboard focus', async () => {
    await mount({ features: { timeline: { markers: stack } } });
    const trigger = target.querySelector<HTMLButtonElement>(
      '[aria-label="2 timeline markers: A"]',
    )!;
    trigger.focus();
    await tick();
    expect(target.querySelector('[role="tooltip"]')).not.toBeNull();
    expect(target.querySelector('button.rr-custom-event__choice')).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps an open list through text changes, and closes it when its stack regroups', async () => {
    await mount({ features: { timeline: { markers: stack } } });
    await open();
    player.setTimelineMarkers([
      { id: 'a', timeOffset: 5000, text: 'A, renamed' },
      { id: 'b', timeOffset: 5000, text: 'B' },
    ]);
    await tick();
    expect(target.querySelector('[role="dialog"]')?.textContent).toContain(
      'A, renamed',
    );
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      'Timeline marker: A, renamed',
    );
    player.setTimelineMarkers([
      { id: 'a', timeOffset: 5000, text: 'A' },
      { id: 'b', timeOffset: 5000, text: 'B' },
      { id: 'c', timeOffset: 5000, text: 'C' },
    ]);
    await tick();
    expect(target.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      '3 timeline markers: A',
    );
  });

  it('hands the preview back to the focused marker when the pointer leaves', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    await mount({
      features: {
        timeline: {
          markers: {
            items: [
              { id: 'a', timeOffset: 4000, text: 'Focused' },
              { id: 'b', timeOffset: 8000, text: 'Hovered' },
            ],
          },
        },
      },
    });
    button('Focused').focus();
    await tick();
    button('Hovered').dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(target.querySelector('[role="tooltip"]')?.textContent).toContain(
      'Hovered',
    );
    vi.useFakeTimers();
    try {
      button('Hovered').dispatchEvent(new MouseEvent('mouseleave'));
      vi.advanceTimersByTime(300);
      await tick();
      expect(target.querySelector('[role="tooltip"]')?.textContent).toContain(
        'Focused',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a hovered preview open when focus leaves the same marker', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    await mount({
      features: {
        timeline: {
          markers: { items: [{ id: 'a', timeOffset: 4000, text: 'Note' }] },
        },
      },
    });
    const elsewhere = document.body.appendChild(
      document.createElement('button'),
    );
    try {
      button('Note').dispatchEvent(new MouseEvent('mouseenter'));
      button('Note').focus();
      await tick();
      elsewhere.focus();
      await tick();
      expect(target.querySelector('[role="tooltip"]')?.textContent).toContain(
        'Note',
      );
    } finally {
      elsewhere.remove();
    }
  });

  it("keeps a single marker's hovered preview open while the pointer is on it", async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    vi.useFakeTimers();
    try {
      await mount({
        features: {
          timeline: {
            markers: {
              items: [{ id: 'a', timeOffset: 4000, text: 'Long note' }],
            },
          },
        },
      });
      const panel = () => target.querySelector<HTMLElement>('[role="tooltip"]');
      button('Long note').dispatchEvent(new MouseEvent('mouseenter'));
      await tick();
      expect(
        panel()!.classList.contains(
          'rr-custom-event__timeline-marker-panel--interactive',
        ),
      ).toBe(true);
      button('Long note').dispatchEvent(new MouseEvent('mouseleave'));
      panel()!.dispatchEvent(new MouseEvent('mouseenter'));
      vi.advanceTimersByTime(1000);
      await tick();
      expect(panel()).not.toBeNull();
      panel()!.dispatchEvent(new MouseEvent('mouseleave'));
      vi.advanceTimersByTime(300);
      await tick();
      expect(panel()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('offers the Timeline markers switch only while there are markers', async () => {
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: { items: [{ id: 'a', timeOffset: 4000, text: 'A' }] },
        },
      },
      events: [recording[0], { ...recording[0], timestamp: start + 10000 }],
    });
    const trigger = () =>
      target.querySelector('[aria-label="Timeline activity"]');
    expect(trigger()).not.toBeNull();
    player.setTimelineMarkers([]);
    await tick();
    expect(trigger()).toBeNull();
  });

  it('stops after onSelect when the host destroys the player in it', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    const goto = vi.fn();
    await mount({
      features: {
        timeline: {
          markers: {
            items: [{ id: 'a', timeOffset: 4000, text: 'A' }],
            onSelect: () => {
              const replayer = player.getReplayer();
              player.$destroy();
              vi.spyOn(replayer, 'pause').mockImplementation(goto);
              vi.spyOn(replayer, 'play').mockImplementation(goto);
            },
          },
        },
      },
    });
    button('A').click();
    expect(goto).not.toHaveBeenCalled();
  });

  it('swallows the click that ends a drag the host cancelled', async () => {
    const selected: unknown[] = [];
    const range = { id: 'r', timeOffset: 2000, endOffset: 6000, text: 'Range' };
    await mount({
      features: {
        timeline: {
          markers: {
            items: [range],
            onMarkerChange: () => {},
            onSelect: (selection: unknown) => selected.push(selection),
          },
        },
      },
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 1000,
      top: 0,
      height: 20,
    } as DOMRect);
    const pointer = (
      type: string,
      clientX: number,
      on: EventTarget = markerLayer(),
    ) =>
      on.dispatchEvent(
        new PointerEvent(type, { clientX, button: 0, bubbles: true }),
      );
    pointer('pointerdown', 300, button('Range'));
    pointer('pointermove', 500);
    player.setTimelineMarkers([{ ...range, timeOffset: 1000 }]);
    await tick();
    pointer('pointerup', 500);
    markerLayer().click();
    expect(selected).toEqual([]);
  });
});

describe('removing markers', () => {
  const removals: string[] = [];
  const items = [
    { id: 'point', timeOffset: 4000, text: 'Point' },
    { id: 'range', timeOffset: 6000, endOffset: 8000, text: 'Range' },
    { id: 'a', timeOffset: 9000, text: 'A' },
    { id: 'b', timeOffset: 9000, text: 'B' },
  ];
  const mountRemovable = (onRemove?: (removal: { id: string }) => void) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    return mount({
      features: {
        timeline: { markers: { items, ...(onRemove ? { onRemove } : {}) } },
      },
    });
  };
  const press = (element: Element, key: string) =>
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  afterEach(() => {
    removals.length = 0;
  });

  it('reports Delete or Backspace on a focused host marker, and only on one', async () => {
    await mountRemovable(({ id }) => removals.push(id));
    expect(press(button('Point'), 'Delete')).toBe(false);
    press(button('Range'), 'Backspace');
    // A recorded marker, and a stack's button that stands for two markers.
    press(button('Recorded'), 'Delete');
    press(
      target.querySelector('[aria-label="2 timeline markers: A"]')!,
      'Delete',
    );
    expect(removals).toEqual(['point', 'range']);
    expect(button('Point').getAttribute('aria-keyshortcuts')).toBe('Delete');
  });

  it('removes from the list with Delete on a choice or its Remove button', async () => {
    await mountRemovable(({ id }) => removals.push(id));
    target
      .querySelector<HTMLButtonElement>('[aria-label="2 timeline markers: A"]')!
      .click();
    await tick();
    press(button('A'), 'Delete');
    target
      .querySelector<HTMLButtonElement>(
        '[aria-label="Remove Timeline marker: B"]',
      )!
      .click();
    expect(removals).toEqual(['a', 'b']);
  });

  it('keeps a preview with a Remove button open while the pointer moves to it', async () => {
    vi.useFakeTimers();
    try {
      await mountRemovable(({ id }) => removals.push(id));
      const point = button('Point');
      point.dispatchEvent(new MouseEvent('mouseenter'));
      await tick();
      const panel = () => target.querySelector('[role="tooltip"]');
      point.dispatchEvent(new MouseEvent('mouseleave'));
      await tick();
      expect(panel()).not.toBeNull();
      panel()!.dispatchEvent(new MouseEvent('mouseenter'));
      vi.advanceTimersByTime(1000);
      await tick();
      expect(panel()).not.toBeNull();
      target
        .querySelector<HTMLButtonElement>(
          '[aria-label="Remove Timeline marker: Point"]',
        )!
        .click();
      expect(removals).toEqual(['point']);
      panel()!.dispatchEvent(new MouseEvent('mouseleave'));
      vi.advanceTimersByTime(300);
      await tick();
      expect(panel()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('offers no removal without onRemove', async () => {
    await mountRemovable();
    const point = button('Point');
    expect(point.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(press(point, 'Delete')).toBe(true);
    point.dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(target.querySelector('.rr-custom-event__remove')).toBeNull();
  });
});

describe('marker kinds', () => {
  const kinds = {
    chapter: { label: 'Chapters', display: 'chapter' as const },
    pageview: {
      label: 'Page views',
      color: '#378add',
      display: 'dot' as const,
    },
    error: { label: 'Errors', color: '#e24b4a', hidden: true },
  };
  const items = [
    {
      id: 'c1',
      kind: 'chapter',
      timeOffset: 0,
      endOffset: 4000,
      text: 'Browse',
    },
    {
      id: 'c2',
      kind: 'chapter',
      timeOffset: 4000,
      endOffset: 10000,
      text: 'Checkout',
    },
    { id: 'p1', kind: 'pageview', timeOffset: 1000, text: '/home' },
    { id: 'e1', kind: 'error', timeOffset: 6000, text: 'TypeError' },
    { id: 'n1', timeOffset: 8000, text: 'Plain note' },
  ];
  const mountKinds = (props: object = {}) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    return mount({
      features: { toolbar: true, timeline: { markers: { items, kinds } } },
      ...props,
    });
  };
  const switches = () =>
    [
      ...target.querySelectorAll<HTMLInputElement>(
        '.rr-toolbar [role="switch"]',
      ),
    ].map((input) => [input.getAttribute('aria-label'), input.checked]);

  it("place a kind's point markers below the track, on it or above it", async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    await mount({
      features: {
        timeline: {
          markers: {
            kinds: {
              pageview: { label: 'Page views', placement: 'track' as const },
              error: { label: 'Errors', placement: 'above' as const },
            },
            items: [
              { id: 'p1', kind: 'pageview', timeOffset: 1000, text: '/home' },
              { id: 'e1', kind: 'error', timeOffset: 1000, text: 'TypeError' },
              { id: 'n1', timeOffset: 1000, text: 'Plain note' },
            ],
          },
        },
      },
    });
    const placementOf = (label: string) =>
      [
        ...target.querySelector(`[aria-label="${label}"]`)!.parentElement!
          .classList,
      ].find((name) => name.startsWith('rr-custom-event-container--'));
    expect(placementOf('Page views: /home')).toBe(
      'rr-custom-event-container--track',
    );
    expect(placementOf('Errors: TypeError')).toBe(
      'rr-custom-event-container--above',
    );
    expect(placementOf('Timeline marker: Plain note')).toBe(
      'rr-custom-event-container--below',
    );
    const room = () =>
      target
        .querySelector<HTMLElement>('.rr-controller')!
        .style.getPropertyValue('--rr-marker-above');
    expect(room()).toBe('20px');
    target
      .querySelector('[aria-label="Errors: TypeError"]')!
      .dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(
      target
        .querySelector<HTMLElement>('[role="tooltip"]')!
        .style.getPropertyValue('--rr-marker-raised'),
    ).toBe('20px');
    target
      .querySelector('[aria-label="Errors: TypeError"]')!
      .dispatchEvent(new MouseEvent('mouseleave'));
    target
      .querySelector('[aria-label="Page views: /home"]')!
      .dispatchEvent(new MouseEvent('mouseenter'));
    await tick();
    expect(
      target
        .querySelector<HTMLElement>('[role="tooltip"]')!
        .style.getPropertyValue('--rr-marker-raised'),
    ).toBe('');
    player.setTimelineMarkers([
      { id: 'p1', kind: 'pageview', timeOffset: 1000, text: '/home' },
    ]);
    await tick();
    expect(room()).toBe('0px');
  });

  it('offer a switch per kind, the host kinds first, with hidden kinds off', async () => {
    await mountKinds();
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    expect(
      switches().filter(
        ([label]) =>
          label !== 'Activity graph' &&
          !String(label).match(/^(Input|Scroll|Mouse|Clicks|Page changes)/),
      ),
    ).toEqual([
      ['Timeline markers', true],
      ['Chapters', true],
      ['Page views', true],
      ['Errors', false],
      ['Notes', true],
      ['Custom events', true],
    ]);
    const error = () =>
      target.querySelector('[aria-label="Errors: TypeError"]');
    expect(error()).toBeNull();
    target
      .querySelector<HTMLInputElement>('[role="switch"][aria-label="Errors"]')!
      .click();
    await tick();
    expect(error()).not.toBeNull();
    target
      .querySelector<HTMLInputElement>(
        '[role="switch"][aria-label="Page views"]',
      )!
      .click();
    await tick();
    expect(target.querySelector('[aria-label="Page views: /home"]')).toBeNull();
    target
      .querySelector<HTMLInputElement>(
        '[role="switch"][aria-label="Timeline markers"]',
      )!
      .click();
    await tick();
    expect(
      target.querySelectorAll('.rr-timeline-markers .rr-custom-event'),
    ).toHaveLength(0);
    expect(
      target.querySelector('[role="switch"][aria-label="Chapters"]'),
    ).toBeNull();
    target
      .querySelector<HTMLInputElement>(
        '[role="switch"][aria-label="Timeline markers"]',
      )!
      .click();
    await tick();
    expect(target.querySelector('[aria-label="Page views: /home"]')).toBeNull();
    expect(
      target.querySelector('[aria-label="Errors: TypeError"]'),
    ).not.toBeNull();
  });

  it('give markers their kind’s label, color and look, unless they set their own', async () => {
    await mountKinds({ features: { timeline: { markers: { items, kinds } } } });
    const pageview = target.querySelector<HTMLButtonElement>(
      '[aria-label="Page views: /home"]',
    )!;
    const tick0 = pageview.querySelector<HTMLElement>(
      '.rr-custom-event__tick',
    )!;
    expect(tick0.classList.contains('rr-custom-event__tick--dot')).toBe(true);
    expect(tick0.style.background).toBe('#378add');
    expect(
      target.querySelector('[aria-label="Errors: TypeError"]'),
    ).not.toBeNull();
    expect(
      target.querySelector('[aria-label="Timeline marker: Plain note"]'),
    ).not.toBeNull();
  });

  it('draw chapters as segments of the track, named by the seek preview', async () => {
    await mount({
      features: { timeline: { seekPreview: true, markers: { items, kinds } } },
    });
    const segments = [
      ...target.querySelectorAll<HTMLElement>('.rr-timeline-markers__chapter'),
    ];
    expect(segments).toHaveLength(2);
    expect(
      target.querySelector('.rr-timeline-markers__chapter button'),
    ).toBeNull();
    expect(
      target.querySelector('.rr-timeline-markers__rows-content'),
    ).toBeNull();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 1000,
      top: 0,
      height: 12,
    } as DOMRect);
    target.querySelector('.rr-progress')!.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 500,
        pointerType: 'mouse',
        bubbles: true,
      }),
    );
    await tick();
    expect(
      target.querySelector(
        '.rr-progress > .rr-seek-preview .rr-seek-preview__title',
      )?.textContent,
    ).toBe('Checkout');
    expect(
      segments.map((segment) =>
        segment.classList.contains('rr-timeline-markers__chapter--hovered'),
      ),
    ).toEqual([false, true]);
  });

  describe('chapter titles', () => {
    const titles = () =>
      [
        ...target.querySelectorAll<HTMLElement>(
          '.rr-timeline-markers__chapter-title',
        ),
      ].map((title) => [
        title.textContent,
        title.classList.contains('current'),
      ]);
    const chapterButton = () =>
      target.querySelector('.rr-toolbar button[aria-label^="Chapters"]');
    const room = () =>
      target
        .querySelector<HTMLElement>('.rr-controller')!
        .style.getPropertyValue('--rr-marker-above');
    const mountTitles = (chapterTitles?: object, trackWidth = 1000) => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
        trackWidth,
      );
      return mount({
        features: {
          toolbar: true,
          timeline: { markers: { items, kinds, chapterTitles } },
        },
      });
    };

    it('title each chapter above the track and name the current one in the toolbar', async () => {
      await mountTitles();
      expect(titles()).toEqual([
        ['Browse', true],
        ['Checkout', false],
      ]);
      expect(chapterButton()).not.toBeNull();
      expect(room()).toBe('16px');
      player.goto(5000, false);
      await tick();
      expect(titles()).toEqual([
        ['Browse', false],
        ['Checkout', true],
      ]);
    });

    it('leave out a title too narrow to read', async () => {
      // Browse spans 40% of a 100px track, under the 48px a title needs.
      await mountTitles(undefined, 100);
      expect(titles().map(([text]) => text)).toEqual(['Checkout']);
    });

    it('turn the titles on the timeline off on their own', async () => {
      await mountTitles({ timeline: false });
      expect(titles()).toEqual([]);
      expect(room()).toBe('0px');
      expect(chapterButton()).not.toBeNull();
    });

    it('turn the chapter in the toolbar off on its own', async () => {
      await mountTitles({ toolbar: false });
      expect(chapterButton()).toBeNull();
      expect(titles().map(([text]) => text)).toEqual(['Browse', 'Checkout']);
    });
  });

  it('name the chapter alone in a seek preview without the time', async () => {
    await mount({
      features: {
        timeline: {
          seekPreview: { time: false },
          markers: {
            items: [
              {
                id: 'c1',
                kind: 'chapter',
                timeOffset: 0,
                endOffset: 4000,
                text: 'Browse',
              },
            ],
            kinds,
          },
        },
      },
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 1000,
      top: 0,
      height: 12,
    } as DOMRect);
    const hover = async (x: number) => {
      target.querySelector('.rr-progress')!.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: x,
          pointerType: 'mouse',
          bubbles: true,
        }),
      );
      await tick();
    };
    const preview = () =>
      target.querySelector('.rr-progress > .rr-seek-preview');
    await hover(200);
    expect(preview()).not.toBeNull();
    expect(preview()!.querySelector('.rr-seek-preview__box')?.textContent).toBe(
      'Browse',
    );
    expect(preview()!.querySelector('.rr-seek-preview__time')).toBeNull();
    await hover(800);
    expect(preview()).not.toBeNull();
    expect(preview()!.querySelector('.rr-seek-preview__box')).toBeNull();
  });

  it('thicken the chapter under the pointer without the seek preview', async () => {
    // The documented chapter setup, with seekPreview left out.
    await mount({ features: { timeline: { markers: { items, kinds } } } });
    const segments = [
      ...target.querySelectorAll<HTMLElement>('.rr-timeline-markers__chapter'),
    ];
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 1000,
      top: 0,
      height: 12,
    } as DOMRect);
    target.querySelector('.rr-progress')!.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 500,
        pointerType: 'mouse',
        bubbles: true,
      }),
    );
    await tick();
    expect(
      segments.map((segment) =>
        segment.classList.contains('rr-timeline-markers__chapter--hovered'),
      ),
    ).toEqual([false, true]);
    expect(target.querySelector('.rr-seek-preview')).toBeNull();
    target
      .querySelector('.rr-progress')!
      .dispatchEvent(new PointerEvent('pointerleave'));
    await tick();
    expect(
      segments.some((segment) =>
        segment.classList.contains('rr-timeline-markers__chapter--hovered'),
      ),
    ).toBe(false);
  });

  it('name the chapter the playhead is in beside the time, and play a picked one from its start', async () => {
    const selected: TimelineMarkerSelection[] = [];
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: {
            items,
            kinds,
            onSelect: (selection: TimelineMarkerSelection) =>
              selected.push(selection),
          },
        },
      },
    });
    const trigger = () =>
      target.querySelector<HTMLButtonElement>(
        '.rr-toolbar button[aria-label^="Chapters"]',
      )!;
    expect(trigger().getAttribute('aria-label')).toBe(
      'Chapters, current: Browse',
    );
    expect(trigger().textContent).toBe('Browse');
    player.goto(5000, false);
    await tick();
    expect(trigger().getAttribute('aria-label')).toBe(
      'Chapters, current: Checkout',
    );
    trigger().click();
    await tick();
    const rows = [
      ...target.querySelectorAll<HTMLButtonElement>(
        '.rr-control-panel .rr-chapter',
      ),
    ];
    expect(rows.map((row) => row.textContent)).toEqual([
      '00:00Browse',
      '00:04Checkout',
    ]);
    expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
      null,
      'true',
    ]);
    rows[0].click();
    await tick();
    expect(selected.map(({ id, kind }) => [id, kind])).toEqual([
      ['c1', 'chapter'],
    ]);
    expect(target.querySelector('.rr-control-panel')).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(player.getReplayer().getCurrentTime()).toBe(0);
    expect(trigger().getAttribute('aria-label')).toBe(
      'Chapters, current: Browse',
    );
  });

  it('remove a chapter from the list with Delete or its trash can, when the host allows', async () => {
    const removed: string[] = [];
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: {
            items,
            kinds,
            onRemove: ({ id }: { id: string }) => removed.push(id),
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>(
        '.rr-toolbar button[aria-label^="Chapters"]',
      )!
      .click();
    await tick();
    const rows = [
      ...target.querySelectorAll<HTMLButtonElement>(
        '.rr-control-panel .rr-chapter',
      ),
    ];
    rows[1].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }),
    );
    target
      .querySelector<HTMLButtonElement>(
        '[aria-label="Remove chapter: Browse"]',
      )!
      .click();
    expect(removed).toEqual(['c2', 'c1']);
  });

  it('move focus to the timeline when the last chapter is removed', async () => {
    let shown = items.filter((item) => item.id === 'c1');
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: {
            items: shown,
            kinds,
            onRemove: ({ id }: { id: string }) => {
              shown = shown.filter((item) => item.id !== id);
              player.setTimelineMarkers(shown);
            },
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>(
        '.rr-toolbar button[aria-label^="Chapters"]',
      )!
      .click();
    await tick();
    const row = target.querySelector<HTMLButtonElement>(
      '.rr-control-panel .rr-chapter',
    )!;
    row.focus();
    row.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }),
    );
    await tick();
    expect(
      target.querySelector('.rr-toolbar button[aria-label^="Chapters"]'),
    ).toBeNull();
    expect(document.activeElement).toBe(
      target.querySelector('[role="slider"][aria-label="Playback position"]'),
    );
  });

  it('offer no removal in the chapter list without onRemove', async () => {
    await mount({
      features: {
        toolbar: true,
        timeline: { markers: { items, kinds, onRemove: undefined } },
      },
    });
    target
      .querySelector<HTMLButtonElement>(
        '.rr-toolbar button[aria-label^="Chapters"]',
      )!
      .click();
    await tick();
    expect(target.querySelector('[aria-label^="Remove chapter"]')).toBeNull();
    const row = target.querySelector<HTMLButtonElement>(
      '.rr-control-panel .rr-chapter',
    )!;
    const event = new KeyboardEvent('keydown', {
      key: 'Delete',
      bubbles: true,
      cancelable: true,
    });
    row.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('let viewers add markers only while a kind besides chapters shows', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: {
            items: items.filter(
              (item) => item.kind === 'chapter' || item.kind === 'pageview',
            ),
            kinds,
            onMarkerChange: () => {},
          },
        },
      },
    });
    const lane = () => target.querySelector('.rr-timeline-markers__lane');
    const roomBelow = () =>
      target
        .querySelector('.rr-timeline')!
        .classList.contains('rr-timeline--markers');
    expect(lane()).not.toBeNull();
    expect(roomBelow()).toBe(true);
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    for (const label of ['Page views', 'Notes', 'Custom events']) {
      target
        .querySelector<HTMLInputElement>(
          `[role="switch"][aria-label="${label}"]`,
        )!
        .click();
      await tick();
    }
    expect(
      switches()
        .filter(([, on]) => on)
        .map(([label]) => label),
    ).toEqual(['Timeline markers', 'Chapters']);
    // Only chapters show: a new marker would have nowhere to show, and the
    // track needs no room below it.
    expect(lane()).toBeNull();
    expect(roomBelow()).toBe(false);
  });

  it('keep a long chapter title within the track, the time still shown', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    await mount({
      features: {
        timeline: {
          seekPreview: true,
          markers: {
            kinds,
            items: [
              {
                id: 'c',
                kind: 'chapter',
                timeOffset: 0,
                endOffset: 10000,
                text: 'A very long chapter title '.repeat(8),
              },
            ],
          },
        },
      },
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 300,
      top: 0,
      height: 12,
    } as DOMRect);
    target.querySelector('.rr-progress')!.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 150,
        pointerType: 'mouse',
        bubbles: true,
      }),
    );
    await tick();
    await tick();
    const box = target.querySelector<HTMLElement>(
      '.rr-progress > .rr-seek-preview .rr-seek-preview__box',
    )!;
    expect(box.style.maxWidth).toBe('300px');
    expect(box.querySelector('.rr-seek-preview__time')?.textContent).toMatch(
      /^\d\d:\d\d$/,
    );
  });

  it('offer a way back on for a sole kind that starts hidden', async () => {
    await mount({
      // No recorded notes or custom events: the host's kind is the only one.
      events: [
        ...recording.filter(
          (event) =>
            event.type !== EventType.Annotation &&
            event.type !== EventType.Custom,
        ),
        {
          type: EventType.IncrementalSnapshot,
          timestamp: start + 10000,
          data: {
            source: 1,
            positions: [{ x: 1, y: 1, id: 1, timeOffset: 0 }],
          },
        } as eventWithTime,
      ],
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: { error: { label: 'Errors', hidden: true } },
            items: [
              { id: 'e', kind: 'error', timeOffset: 4000, text: 'TypeError' },
            ],
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    const errors = target.querySelector<HTMLInputElement>(
      '[role="switch"][aria-label="Errors"]',
    );
    expect(errors?.checked).toBe(false);
    errors!.click();
    await tick();
    expect(
      target.querySelector('[aria-label="Errors: TypeError"]'),
    ).not.toBeNull();
    expect(target.querySelector('[role="switch"][aria-label="Errors"]')).toBe(
      errors,
    );
  });

  it('keep the switch of a kind the viewer hid when the other kinds go away', async () => {
    await mount({
      events: [
        ...recording.filter(
          (event) =>
            event.type !== EventType.Annotation &&
            event.type !== EventType.Custom,
        ),
        {
          type: EventType.IncrementalSnapshot,
          timestamp: start + 10000,
          data: {
            source: 1,
            positions: [{ x: 1, y: 1, id: 1, timeOffset: 0 }],
          },
        } as eventWithTime,
      ],
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: { a: { label: 'Alpha' }, b: { label: 'Beta' } },
            items: [
              { id: 'a1', kind: 'a', timeOffset: 3000, text: 'A' },
              { id: 'b1', kind: 'b', timeOffset: 6000, text: 'B' },
            ],
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    const alpha = () =>
      target.querySelector<HTMLInputElement>(
        '[role="switch"][aria-label="Alpha"]',
      );
    alpha()!.click();
    await tick();
    player.setTimelineMarkers([
      { id: 'a1', kind: 'a', timeOffset: 3000, text: 'A' },
    ]);
    await tick();
    expect(alpha()?.checked).toBe(false);
    const sw = alpha()!;
    sw.click();
    await tick();
    expect(target.querySelector('[aria-label="Alpha: A"]')).not.toBeNull();
    expect(alpha()).toBe(sw);
  });

  it('make room in a stack for dots, wider than ticks and wider still when active', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    await mount({
      features: {
        timeline: {
          markers: {
            kinds,
            active: 'p2',
            items: ['p1', 'p2', 'p3'].map((id) => ({
              id,
              kind: 'pageview',
              timeOffset: 5000,
              text: id,
            })),
          },
        },
      },
    });
    const stack = target.querySelector<HTMLButtonElement>(
      '[aria-label="3 timeline markers: p1"], [aria-label^="3 "]',
    )!;
    // Two 7px dots, a 10px active one and two 2px gaps.
    expect(stack.parentElement!.style.width).toBe('28px');
    expect(stack.querySelectorAll('.rr-custom-event__tick--dot')).toHaveLength(
      3,
    );
  });

  it('keep host kinds apart from the built-in ones, whatever their names', async () => {
    await mount({
      features: {
        toolbar: true,
        timeline: {
          markers: {
            kinds: {
              'builtin:notes': { label: 'Mine', hidden: true },
              'rr-notes': { label: 'Also mine' },
            },
            items: [
              { id: 'a', kind: 'builtin:notes', timeOffset: 3000, text: 'A' },
              { id: 'b', kind: 'rr-notes', timeOffset: 6000, text: 'B' },
            ],
          },
        },
      },
    });
    target
      .querySelector<HTMLButtonElement>('[aria-label="Timeline activity"]')!
      .click();
    await tick();
    expect(
      ['Mine', 'Also mine', 'Notes'].map(
        (label) =>
          target.querySelector<HTMLInputElement>(
            `[role="switch"][aria-label="${label}"]`,
          )?.checked,
      ),
    ).toEqual([false, true, true]);
    expect(target.querySelector('[aria-label="Mine: A"]')).toBeNull();
    expect(target.querySelector('[aria-label="Also mine: B"]')).not.toBeNull();
  });

  it('reject a kind that is not a string', async () => {
    await mount();
    expect(() =>
      player.setTimelineMarkers([
        { id: 'x', timeOffset: 1, text: 'X', kind: 3 as unknown as string },
      ]),
    ).toThrow(TypeError);
  });
});

it('rejects a marker collection that is not an array and keeps the markers', async () => {
  await mount({
    features: {
      timeline: {
        markers: { items: [{ id: 'a', timeOffset: 4000, text: 'Kept' }] },
      },
    },
  });
  expect(() =>
    player.setTimelineMarkers({ items: [] } as unknown as never[]),
  ).toThrow(TypeError);
  expect(() =>
    player.$set({
      features: {
        timeline: { markers: { items: null as unknown as never[] } },
      },
    }),
  ).toThrow(TypeError);
  await tick();
  expect(button('Kept')).toBeTruthy();
});

it('clears the host markers when the host sets features to undefined', async () => {
  await mount({
    features: {
      timeline: {
        markers: { items: [{ id: 'a', timeOffset: 4000, text: 'Host' }] },
      },
    },
  });
  expect(button('Host')).toBeTruthy();
  player.$set({ features: undefined });
  await tick();
  expect(() => button('Host')).toThrow();
  expect(button('Recorded')).toBeTruthy();
});
