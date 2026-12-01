// Exercise native focus movement and controls in the built player.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { EventType, IncrementalSource, MouseInteractions, NodeType } from '@rrweb/types';

const dist = new URL('../dist/', import.meta.url);
const styles = await readFile(new URL('style.css', dist), 'utf8');
const playerScript = await readFile(new URL('rrweb-player.umd.cjs', dist), 'utf8');
const start = 1_700_000_000_000;
const events = [
  { type: EventType.Meta, timestamp: start, data: { href: 'https://example.test', width: 800, height: 450 } },
  {
    type: EventType.FullSnapshot,
    timestamp: start + 1,
    data: {
      initialOffset: { top: 0, left: 0 },
      node: { type: NodeType.Document, id: 1, childNodes: [
        { type: NodeType.Element, id: 2, tagName: 'html', attributes: {}, childNodes: [
          { type: NodeType.Element, id: 3, tagName: 'head', attributes: {}, childNodes: [] },
          { type: NodeType.Element, id: 4, tagName: 'body', attributes: {}, childNodes: [
            { type: NodeType.Element, id: 5, tagName: 'input', attributes: { id: 'recorded-input' }, childNodes: [] },
          ] },
        ] },
      ] },
    },
  },
  { type: EventType.Annotation, timestamp: start + 1000, data: { type: 'caption', text: 'The user opened the form.' } },
  {
    type: EventType.IncrementalSnapshot,
    timestamp: start + 7000,
    data: { source: IncrementalSource.MouseInteraction, type: MouseInteractions.Click, id: 5, x: 5, y: 5 },
  },
  { type: EventType.Custom, timestamp: start + 60000, data: { tag: 'end', payload: {} } },
];
const executablePath = process.env.RRWEB_CHROMIUM_EXECUTABLE_PATH;
const browser = await chromium.launch(executablePath ? {
  executablePath,
  args: process.platform === 'darwin' ? ['--single-process', '--disable-features=MachPortRendezvous'] : [],
} : {});
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 620 } });
  page.setDefaultTimeout(5000);
  await page.setContent('<style>body{margin:0}</style><button id="before">Before</button><div id="host"></div><button id="after">After</button>');
  await page.addStyleTag({ content: styles });
  await page.addScriptTag({ content: playerScript });
  await page.evaluate((events) => {
    window.changes = [];
    window.spoken = [];
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak: item => window.spoken.push(item.text),
        cancel: () => window.spoken.push('stop'),
        pause: () => window.spoken.push('pause'),
        resume: () => window.spoken.push('resume'),
      },
    });
    window.player = new window.rrwebPlayer({
      target: document.querySelector('#host'),
      props: {
        events, width: 640, height: 220, autoPlay: false, clickToPlay: true, showPlayOverlay: true,
        captionStyle: { color: '#fff', background: '#fff' },
        features: {
          toolbar: true, jump: { seconds: 10, keyboard: 'player' }, zoom: { max: 3 },
          timeline: {
            activityGraph: true, compressInactive: true, seekPreview: true,
            markers: { items: [{ id: 'note', text: 'Open form', timeOffset: 4200 }] },
            selection: {
              items: [{ id: 'range', text: 'Selection example', timeOffset: 26000, endOffset: 34000 }],
              onCreate: change => window.changes.push(change),
              onChange: change => window.changes.push(change),
            },
          },
        },
      },
    });
    window.player.goto(2000, false);
  }, events);

  const button = name => page.getByRole('button', { name, exact: true });
  const focused = () => page.evaluate(() => {
    const element = document.activeElement;
    assertFocusable(element);
    function assertFocusable(el) {
      if (!el || el.tagName === 'IFRAME') throw new Error('Tab entered an iframe');
    }
    return element.id || element.getAttribute('aria-label') || element.textContent.trim();
  });
  async function followTab(from, key, expectedLast) {
    await page.locator(from).focus();
    const visited = [];
    for (let step = 0; step < 35; step++) {
      await page.keyboard.press(key);
      const current = await focused();
      visited.push(current);
      if (current === expectedLast) return visited;
    }
    assert.fail(`${key} could not leave the player: ${visited.join(', ')}`);
  }

  const forward = await followTab('#before', 'Tab', 'after');
  assert.equal(forward[0], 'Play');
  assert.equal(forward.filter(name => name === 'Selection: Selection example').length, 1);
  const backward = await followTab('#after', 'Shift+Tab', 'before');
  assert.equal(backward.filter(name => name === 'Selection: Selection example').length, 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  assert.equal(await page.locator('.replayer-wrapper iframe').getAttribute('aria-hidden'), 'true');
  assert.equal(await page.evaluate(() => window.player.getReplayer().config.skipInactive), false);

  const seek = page.getByRole('slider', { name: 'Playback position' });
  await seek.focus();
  await page.keyboard.press('m');
  assert.deepEqual(await page.evaluate(() => window.changes), [{ timeOffset: 2000 }]);

  await button('Replay details').focus();
  await page.keyboard.press('Enter');
  const details = page.getByRole('dialog', { name: 'Replay details' });
  assert.equal(await details.count(), 1);
  assert.match(await details.getByText('The user opened the form.').innerText(), /opened the form/);
  await details.getByRole('checkbox', { name: 'High contrast captions' }).check();
  assert.equal(await page.locator('.rr-player__caption').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(24, 29, 40)');

  await button('Set start').click();
  await details.getByRole('spinbutton', { name: 'Playback position (seconds)' }).fill('6');
  await button('Seek').click();
  await button('Set end').click();
  assert.deepEqual(await page.evaluate(() => window.changes.at(-1)), { timeOffset: 2000, endOffset: 6000 });

  await button('Edit range: Selection example').click();
  await details.getByRole('spinbutton', { name: 'Start (seconds)' }).fill('27.5');
  await details.getByRole('spinbutton', { name: 'End (seconds)' }).fill('35');
  await button('Save').click();
  assert.deepEqual(await page.evaluate(() => window.changes.at(-1)), {
    type: 'adjust', id: 'range', timeOffset: 27500, endOffset: 35000,
  });

  await button('Read aloud').click();
  assert.deepEqual(await page.evaluate(() => window.spoken), ['00:01. The user opened the form.']);
  await button('Pause reading').click();
  await button('Resume reading').click();
  await button('Stop reading').click();
  assert.deepEqual(await page.evaluate(() => window.spoken.slice(1)), ['pause', 'resume', 'stop']);
  await page.keyboard.press('Escape');
  assert.equal(await focused(), 'Replay details');

  const graph = page.locator('.rr-activity');
  const activityTrigger = button('Timeline activity');
  assert.equal(await activityTrigger.locator('svg').count(), 1);
  assert.equal(await button('Replay details').locator('svg').count(), 1);
  assert.equal(await button('Activity graph').count(), 0);
  await activityTrigger.click();
  const pinGraph = page.getByRole('switch', { name: 'Keep graph visible' });
  await pinGraph.check();
  assert.equal(await graph.evaluate(el => el.classList.contains('shown')), true);
  await page.locator('#after').focus();
  await page.keyboard.press('Escape');
  assert.equal(await graph.evaluate(el => el.classList.contains('shown')), true);
  await graph.focus();
  await page.keyboard.press('Escape');
  assert.equal(await focused(), 'Timeline activity');
  assert.equal(await graph.evaluate(el => el.classList.contains('suppressed')), true);

  await page.evaluate(() => window.player.setZoom(2));
  await button('Pan right').click();
  assert.match(await page.locator('.replayer-wrapper').evaluate(el => el.style.translate), /^-/);
  await page.keyboard.press('Escape');
  assert.equal(await button('Pan right').count(), 0);
  assert.equal(await page.getByRole('button', { name: /zoom/i }).evaluate(el => el === document.activeElement), true);

  await page.evaluate(() => window.player.getReplayer().enableInteract());
  assert.equal(await page.locator('.replayer-wrapper iframe').getAttribute('aria-hidden'), null);
  assert.equal(await page.locator('.replayer-wrapper iframe').getAttribute('title'), 'Recorded session');
  console.log('Chromium: native tab order, selection editing, captions, speech controls, graph dismissal, and pan controls passed.');
} finally {
  await browser.close();
}
