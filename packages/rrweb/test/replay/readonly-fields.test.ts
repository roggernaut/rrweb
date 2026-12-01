/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import {
  EventType,
  IncrementalSource,
  NodeType,
  type eventWithTime,
} from '@rrweb/types';
import record from '../../src/record';
import { Replayer } from '../../src/replay';

// jsdom has no iframe.sandbox, which the protected rebuild checks
Object.defineProperty(HTMLIFrameElement.prototype, 'sandbox', {
  get(this: HTMLIFrameElement) {
    return (this.getAttribute('sandbox') || '').split(/\s+/).filter(Boolean);
  },
});

function recordPage(html: string) {
  document.body.innerHTML = html;
  const events: eventWithTime[] = [];
  const stop = record({ emit: (e) => events.push(e) })!;
  stop();
  const ids: Record<string, number> = {};
  document
    .querySelectorAll('[id]')
    .forEach((el) => (ids[el.id] = record.mirror.getId(el)));
  ids.body = record.mirror.getId(document.body);
  document.body.innerHTML = '';
  const start = events[0].timestamp;
  const at = (dt: number, data: unknown) =>
    ({
      type: EventType.IncrementalSnapshot,
      timestamp: start + dt,
      data,
    } as eventWithTime);
  const mutation = (dt: number, data: object) =>
    at(dt, {
      source: IncrementalSource.Mutation,
      adds: [],
      removes: [],
      texts: [],
      attributes: [],
      ...data,
    });
  return { events, ids, at, mutation };
}

const fieldsOf = (replayer: Replayer) =>
  Array.from(
    replayer.iframe.contentDocument!.querySelectorAll('input, textarea'),
  );

describe.each([
  ['with', true],
  ['without', false],
])('replayed form fields %s the virtual dom', (_, useVirtualDom) => {
  it('marks fields from the full snapshot readonly', () => {
    const { events, mutation } = recordPage(
      '<input id="i" autocomplete="postal-code"><textarea id="t"></textarea>',
    );
    // an empty mutation gives the replay a length to pause in
    const replayer = new Replayer([...events, mutation(10, {})], {
      useVirtualDom,
    });
    replayer.pause(20);
    const fields = fieldsOf(replayer);
    expect(fields).toHaveLength(2);
    fields.forEach((f) => expect(f.hasAttribute('readonly')).toBe(true));
  });

  it('marks fields added by mutations readonly', () => {
    const { events, ids, mutation } = recordPage('<div id="d"></div>');
    const replayer = new Replayer(
      [
        ...events,
        mutation(10, {
          adds: [
            {
              parentId: ids.d,
              nextId: null,
              node: {
                type: NodeType.Element,
                tagName: 'input',
                attributes: {},
                childNodes: [],
                id: 1001,
              },
            },
            {
              parentId: ids.d,
              nextId: null,
              node: {
                type: NodeType.Element,
                tagName: 'textarea',
                attributes: {},
                childNodes: [],
                id: 1002,
              },
            },
          ],
        }),
      ],
      { useVirtualDom },
    );
    replayer.pause(20);
    const fields = fieldsOf(replayer);
    expect(fields).toHaveLength(2);
    fields.forEach((f) => expect(f.hasAttribute('readonly')).toBe(true));
  });

  it('marks fields in a replayed iframe document readonly', () => {
    const { events, ids, mutation } = recordPage('<iframe id="f"></iframe>');
    const el = (id: number, tagName: string, childNodes: object[] = []) => ({
      type: NodeType.Element,
      tagName,
      attributes: {},
      childNodes,
      id,
      rootId: 1000,
    });
    const replayer = new Replayer(
      [
        ...events,
        mutation(10, {
          adds: [
            {
              parentId: ids.f,
              nextId: null,
              node: {
                type: NodeType.Document,
                childNodes: [
                  el(1001, 'html', [
                    el(1002, 'body', [el(1003, 'input'), el(1004, 'textarea')]),
                  ]),
                ],
                id: 1000,
              },
            },
          ],
        }),
      ],
      { useVirtualDom },
    );
    replayer.pause(20);
    const doc = (
      replayer.iframe.contentDocument!.querySelector(
        'iframe',
      ) as HTMLIFrameElement
    ).contentDocument!;
    const fields = Array.from(doc.querySelectorAll('input, textarea'));
    expect(fields).toHaveLength(2);
    fields.forEach((f) => expect(f.hasAttribute('readonly')).toBe(true));
  });

  it('keeps fields readonly when a mutation removes the attribute', () => {
    const { events, ids, mutation } = recordPage(
      '<input id="i" readonly><textarea id="t" readonly></textarea>',
    );
    const replayer = new Replayer(
      [
        ...events,
        mutation(10, {
          attributes: [
            { id: ids.i, attributes: { readonly: null } },
            { id: ids.t, attributes: { readonly: null } },
          ],
        }),
      ],
      { useVirtualDom },
    );
    replayer.pause(20);
    const fields = fieldsOf(replayer);
    expect(fields).toHaveLength(2);
    fields.forEach((f) => expect(f.hasAttribute('readonly')).toBe(true));
  });

  it('still replays input values on readonly fields', () => {
    const { events, ids, at } = recordPage(
      '<input id="i"><textarea id="t"></textarea>',
    );
    const input = (dt: number, id: number, text: string) =>
      at(dt, { source: IncrementalSource.Input, id, text, isChecked: false });
    const replayer = new Replayer(
      [...events, input(10, ids.i, '1234 AB'), input(10, ids.t, 'note')],
      { useVirtualDom },
    );
    replayer.pause(20);
    const [i, t] = fieldsOf(replayer) as [
      HTMLInputElement,
      HTMLTextAreaElement,
    ];
    expect(i.hasAttribute('readonly')).toBe(true);
    expect(i.value).toBe('1234 AB');
    expect(t.hasAttribute('readonly')).toBe(true);
    expect(t.value).toBe('note');
  });
});
