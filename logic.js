// Dual Window Sync: engine logic with no DOM, tested against Luna.MockEngine.
//
// Only typed, documented SDK calls here: session.contexts, the contexts' selection props and
// luna.gui.windows. No luna.raw and no luna.gui.execute (tests/ checks that).

const SHARED_SELECTION = ['lastSelectedTrack', 'selectionTracks', 'selectionPlaylists'];   // written in this order
const HALFWAY_MS = 100;
const REFUSED_MS = 300;
const same = (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);

const RETRY_MS = 500;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Waits for `session` to be read, for as long as `wanted()`. LUNA can be too busy to answer in
 * time while it loads a large session, as when it starts with this Add On open: try again.
 * Resolves to whether it is ready and still wanted.
 */
async function sessionReady(session, wanted) {
  while (wanted()) {
    try {
      await session.ready();
      return wanted();
    } catch {
      await pause(RETRY_MS);
    }
  }
  return false;
}

/** Ids of LUNA's open alternate windows: `alt_0`, `alt_1`... */
function openAlternates(luna) {
  return luna.gui.windows.items.map((w) => w.path.slice(w.path.lastIndexOf('/') + 1)).filter((id) => /^alt_\d+$/.test(id));
}

/**
 * Keeps one track selection in LUNA's main window and its open alternate windows, which each
 * hold their own: the window where it last changed gives it to the others.
 *
 * LUNA then scrolls the other window to the track if it is out of view.
 *
 * No loop: a window is written only when it differs, LUNA does not echo a write to its
 * writer, and what a window says while our own write to it is pending (including the old
 * value coming back if LUNA refuses it) is not taken for a change. Time range, notes and
 * focus stay each window's own. Nothing enters the undo history.
 *
 * At the start, and for a window opened later, the main window's selection wins. Needs
 * `luna.gui.windows` watched and the session ready. Returns a stop function.
 */
function shareSelection(luna, session) {
  const contextOf = (id) => (id === 'main' ? session.context : session.contexts.byId(id));
  const followed = new Map();   // window id → its listeners' release functions
  const writing = new Map();    // "window/property" → our latest write there, until LUNA answers
  const known = new Map();      // "window/property" → the value already dealt with, ours or the user's
  const halfway = new Map();    // window id → timer, while its focused track is not in its selection
  let stopped = false;

  const copy = (from, to, name) => {
    const source = contextOf(from)?.[name].value;
    const target = contextOf(to)?.[name];
    if (!target || source === undefined || (name === 'lastSelectedTrack' && typeof source !== 'string')) return;
    if (same(source, target.value)) return;
    const value = source ?? [];   // nothing selected: an empty list, as LUNA keeps it
    const key = `${to}/${name}`;
    const write = {};
    writing.set(key, write);
    known.set(key, value);
    const done = () => { if (writing.get(key) === write) writing.delete(key); };   // else a newer write took over
    target.set(value).then(() => {
      if (writing.get(key) !== write) return;
      done();
      // The user changed that window while our write was on its way: that is the newest.
      if (!same(target.value, value)) changed(to, name);
    }, () => setTimeout(() => {               // the old value comes back: not a change
      if (writing.get(key) === write) known.set(key, target.value);
      done();
    }, REFUSED_MS));
  };

  // The focused track goes first: LUNA scrolls a window, Mixer or Timeline, to its focused
  // track when the selection that holds it arrives, and only if the track is out of view
  // (measured on 3.1.3). The other way round it does not scroll.
  const share = (id) => {
    clearTimeout(halfway.get(id));
    halfway.delete(id);
    const open = ['main', ...openAlternates(luna)];
    if (stopped || !open.includes(id)) return;
    for (const other of open) if (other !== id) for (const name of SHARED_SELECTION) copy(id, other, name);
  };

  const changed = (id, name) => {
    const key = `${id}/${name}`;
    if (stopped || writing.has(key)) return;
    // Our own write is announced here too, at the next frame, often after LUNA's answer. Taken
    // for a change, it would send this window's old track over the one just picked.
    const value = contextOf(id)[name].value;
    if (known.has(key) && same(known.get(key), value)) return;
    known.set(key, value);
    const { selectionTracks, lastSelectedTrack } = contextOf(id);
    const tracks = selectionTracks.value ?? [];
    // Selection and focused track come as two pushes. Wait for the second, but not for long:
    // an Add On may select without focusing.
    if (tracks.length && !tracks.includes(lastSelectedTrack.value)) {
      if (!halfway.has(id)) halfway.set(id, setTimeout(() => share(id), HALFWAY_MS));
    } else share(id);
  };

  const follow = (id) => {
    if (followed.has(id)) return;
    for (const name of SHARED_SELECTION) if (!writing.has(`${id}/${name}`)) known.set(`${id}/${name}`, contextOf(id)[name].value);
    followed.set(id, SHARED_SELECTION.map((name) => contextOf(id)[name].onChange(() => changed(id, name))));
  };

  const join = async (id) => {
    // LUNA creates a window's context the first time that window opens.
    const gone = () => stopped || followed.has(id) || !openAlternates(luna).includes(id);
    while (!gone() && !contextOf(id)) {
      await session.contexts.reload().catch(() => {});
      if (!contextOf(id)) await pause(RETRY_MS);   // the window can come before its context
    }
    if (gone()) return;
    for (const name of SHARED_SELECTION) copy('main', id, name);
    follow(id);
  };

  const scan = () => {
    const open = openAlternates(luna);
    for (const [id, offs] of followed) if (id !== 'main' && !open.includes(id)) { for (const off of offs) off(); followed.delete(id); }
    for (const id of open) if (!followed.has(id)) join(id);
  };

  follow('main');
  const offWindows = luna.gui.windows.onChange(scan);
  scan();
  return () => {
    stopped = true;
    offWindows();
    for (const offs of followed.values()) for (const off of offs) off();
    followed.clear();
    for (const timer of halfway.values()) clearTimeout(timer);
    halfway.clear();
  };
}

// The on/off choice, kept on this computer for every session. On until the user turns it off.
const STORE_CONTEXT = 'com.denisb3142.dual-window-sync';

async function loadEnabled(luna) {
  return (await luna.storage.context(STORE_CONTEXT).get('enabled')) !== false;
}

function saveEnabled(luna, enabled) {
  return luna.storage.context(STORE_CONTEXT).set('enabled', enabled);
}

/**
 * What the button shows. `active`: the selection is shared right now (light on). `text`: the
 * tooltip, which says why when it is not.
 */
function status(luna, session, enabled) {
  const count = openAlternates(luna).length;
  if (!enabled) return { active: false, text: 'Sync is off. Click to turn it on.' };
  if (!session) return { active: false, text: 'Sync is on, waiting for a session. Click to turn it off.' };
  if (!count) return { active: false, text: 'Sync is on, waiting for an alternate window (Window > New Alternate Window). Click to turn it off.' };
  return { active: true, text: `Main and ${count === 1 ? 'alternate' : `${count} alternate`} windows in sync. Click to turn it off.` };
}

globalThis.AddOnLogic = { openAlternates, sessionReady, shareSelection, loadEnabled, saveEnabled, status };
