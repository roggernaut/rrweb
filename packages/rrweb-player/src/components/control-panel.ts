export type Panel =
  | 'speed'
  | 'zoom'
  | 'settings'
  | 'activityGraph'
  | 'download'
  | 'chapters'
  | 'details';

/**
 * The toolbar's open panel. A panel the pointer opened closes when the
 * pointer leaves it; a pinned one stays open until dismissed.
 */
export type PanelState =
  | { kind: 'closed' }
  | { kind: 'hover' | 'pinned'; panel: Panel };
