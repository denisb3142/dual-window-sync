// Runs against Luna.MockEngine: no LUNA needed. `npm test`.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Luna } from './luna.js';

globalThis.Luna = Luna; // logic.js is a classic script that reads the Luna global
await import('../logic.js');
const logic = globalThis.AddOnLogic;

describe('shared selection', () => {
  const settle = async (engine) => { for (let i = 0; i < 4; i++) { await engine.settled(); await new Promise((r) => setTimeout(r, 10)); } };
  const selection = { selection_tracks: ['old'], last_selected_track: 'old', selection_playlists: ['oldp'], selection_start: 5, focus: 'timeline' };

  async function setup() {
    const engine = new Luna.MockEngine();
    engine.addSession('s1', { name: 'Test' });
    engine.addTrack('s1', 't1', { name: 'Bass' });
    engine.addTrack('s1', 't2', { name: 'Synth' });
    for (const id of ['alt_0', 'alt_1']) engine.addNode(`/sessions/s1/contexts/${id}`, { properties: { context_type: id, ...selection } });
    engine.addNode('/gui/windows/alt_0', { properties: { page: 'mixer' } });   // alt_1 is closed
    await engine.settled();
    const luna = await Luna.connect({ port_: engine.port() });
    await luna.sessions.ready();
    const session = luna.sessions.current();
    await session.ready();
    await luna.gui.windows.watch().ready;
    const read = (ctx, prop) => engine.value(`/sessions/s1/contexts/${ctx}`, prop);
    const select = async (uids, last = uids[0]) => {
      engine.setValue('/sessions/s1/contexts/main', 'selection_tracks', uids);
      if (last) engine.setValue('/sessions/s1/contexts/main', 'last_selected_track', last);
      await settle(engine);
    };
    return { engine, luna, session, read, select };
  }

  it('copies the main selection to the open alternate window only', async () => {
    const { engine, luna, session, read, select } = await setup();
    const stop = logic.shareSelection(luna, session);
    await select(['t2', 't1'], 't2');
    expect(read('alt_0', 'selection_tracks')).toEqual(['t2', 't1']);
    expect(read('alt_0', 'last_selected_track')).toBe('t2');
    expect(read('alt_1', 'selection_tracks')).toEqual(['old']);
    expect([read('alt_0', 'selection_start'), read('alt_0', 'focus')]).toEqual([5, 'timeline']);
    await select([], null);
    expect(read('alt_0', 'selection_tracks')).toEqual([]);

    engine.addNode('/gui/windows/alt_1', { properties: { page: 'timeline' } });   // opened later
    await select(['t1']);
    expect(read('alt_1', 'selection_tracks')).toEqual(['t1']);
    stop();
    await select(['t2']);
    expect(read('alt_0', 'selection_tracks')).toEqual(['t1']);
  });

  it('passes on a change made in the alternate window, and the MCU side follows', async () => {
    const { engine, luna, session, read, select } = await setup();
    const stop = logic.shareSelection(luna, session);
    await select(['t1']);
    const writes = [];
    for (const id of ['main', 'alt_0']) {
      const prop = session.contexts.byId(id).selectionTracks;
      const set = prop.set.bind(prop);
      prop.set = (v) => { writes.push(`${id}:${v}`); return set(v); };
    }
    const undo = engine.value('/sessions/s1', 'undo_uid');
    engine.setValue('/sessions/s1/contexts/alt_0', 'selection_tracks', ['t2']);
    engine.setValue('/sessions/s1/contexts/alt_0', 'last_selected_track', 't2');
    await settle(engine);
    expect(read('main', 'selection_tracks')).toEqual(['t2']);
    expect(session.focusedChannel.value.id).toBe('t2');
    expect(writes.filter((w) => w.startsWith('alt_0'))).toEqual([]);   // never sent back
    await select(['t1', 't2'], 't1');   // and the other way again
    expect(read('alt_0', 'selection_tracks')).toEqual(['t1', 't2']);
    expect(read('main', 'selection_tracks')).toEqual(['t1', 't2']);
    expect(engine.value('/sessions/s1', 'undo_uid')).toBe(undo);
    expect(read('alt_1', 'selection_tracks')).toEqual(['old']);   // closed window
    stop();
  });

  it('writes the focused track before the selection, so LUNA scrolls to it, whatever came first', async () => {
    const { engine, luna, session } = await setup();
    const stop = logic.shareSelection(luna, session);
    const log = [];
    const alt = session.contexts.byId('alt_0');
    for (const name of ['selectionTracks', 'lastSelectedTrack']) { const set = alt[name].set.bind(alt[name]); alt[name].set = (v) => { log.push(name); return set(v); }; }
    const main = '/sessions/s1/contexts/main';
    engine.setValue(main, 'selection_tracks', ['t1']);      // the selection, then the focused track
    await settle(engine);
    expect(log).toEqual([]);                                 // halfway: not copied yet
    engine.setValue(main, 'last_selected_track', 't1');
    await settle(engine);
    expect(log).toEqual(['lastSelectedTrack', 'selectionTracks']);
    log.length = 0;
    engine.setValue(main, 'last_selected_track', 't2');      // as a click in LUNA sends them
    engine.setValue(main, 'selection_tracks', ['t2']);
    await settle(engine);
    expect(log).toEqual(['lastSelectedTrack', 'selectionTracks']);
    log.length = 0;
    engine.setValue(main, 'selection_tracks', ['t1']);      // selected without being focused
    await new Promise((r) => setTimeout(r, 160));
    await settle(engine);
    expect(log).toEqual(['selectionTracks']);
    stop();
  });

  it('never sends the old track back when LUNA announces the playlists first', async () => {
    // As in LUNA's web view: listeners run at the next animation frame, after a write is answered.
    globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 16);
    globalThis.cancelAnimationFrame = clearTimeout;
    try {
      const { engine, luna, session, read, select } = await setup();
      const stop = logic.shareSelection(luna, session);
      await select(['t1']);
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(60);
      for (let i = 0; i < 24; i++) {
        const from = i % 8 < 6 ? 'main' : 'alt_0', path = `/sessions/s1/contexts/${from}`, uid = i % 2 ? 't1' : 't2';
        engine.setValue(path, 'selection_playlists', [`p${i}`]);
        await wait((i * 3) % 40);
        engine.setValue(path, 'last_selected_track', uid);
        engine.setValue(path, 'selection_tracks', [uid]);
        await wait(90);
        for (const ctx of ['main', 'alt_0']) expect([i, ctx, read(ctx, 'last_selected_track'), read(ctx, 'selection_tracks'), read(ctx, 'selection_playlists')]).toEqual([i, ctx, uid, [uid], [`p${i}`]]);
      }
      stop();
    } finally { delete globalThis.requestAnimationFrame; delete globalThis.cancelAnimationFrame; }
  });

  it('ends on the last change when the two windows alternate quickly', async () => {
    const { engine, luna, session, read } = await setup();
    const stop = logic.shareSelection(luna, session);
    for (let i = 0; i < 20; i++) {
      engine.setValue(`/sessions/s1/contexts/${i % 2 ? 'alt_0' : 'main'}`, 'selection_tracks', [i % 4 < 2 ? 't1' : 't2']);
      await engine.settled();
    }
    await settle(engine);
    expect([read('main', 'selection_tracks'), read('alt_0', 'selection_tracks')]).toEqual([['t2'], ['t2']]);
    stop();
  });

  it('does not take a refused write for a change', async () => {
    const { engine, luna, session, read, select } = await setup();
    const stop = logic.shareSelection(luna, session);
    await select(['t1']);
    const prop = session.contexts.byId('alt_0').selectionTracks;
    let tries = 0;
    prop.set = async () => { tries++; throw new Error('refused'); };
    await select(['t2']);
    expect(tries).toBeGreaterThan(0);
    expect(tries).toBeLessThanOrEqual(2);   // a pick comes as two pushes: at most one try each
    const before = tries;
    await new Promise((r) => setTimeout(r, 700));
    expect(tries).toBe(before);             // and no retry loop
    expect(read('main', 'selection_tracks')).toEqual(['t2']);
    stop();
  });

  it('brings a newly opened alternate window in line at once', async () => {
    const { engine, luna, session, read, select } = await setup();
    await select(['t2']);
    const stop = logic.shareSelection(luna, session);
    await settle(engine);
    expect(read('alt_0', 'selection_tracks')).toEqual(['t2']);
    engine.addNode('/gui/windows/alt_1', { properties: { page: 'mixer' } });
    await settle(engine);
    expect(read('alt_1', 'selection_tracks')).toEqual(['t2']);
    stop();
  });

  it('says whether the selection is shared, and why not', async () => {
    const { engine, luna, session } = await setup();
    expect(logic.status(luna, session, true)).toEqual({ active: true, text: 'Main and alternate windows in sync. Click to turn it off.' });
    expect(logic.status(luna, session, false)).toEqual({ active: false, text: 'Sync is off. Click to turn it on.' });
    expect(logic.status(luna, undefined, true).text).toMatch(/waiting for a session/);
    engine.removeNode('/gui/windows/alt_0');
    await settle(engine);
    expect(logic.status(luna, session, true)).toMatchObject({ active: false, text: expect.stringMatching(/waiting for an alternate window/) });
  });

  it('is on at first, and keeps the choice for the next launch', async () => {
    const { engine, luna } = await setup();
    expect(await logic.loadEnabled(luna)).toBe(true);
    for (const on of [false, true, false]) {
      await logic.saveEnabled(luna, on);
      const later = await Luna.connect({ port_: engine.port() });
      expect(await logic.loadEnabled(later)).toBe(on);
    }
  });
});

it('uses only the documented, typed SDK', () => {
  for (const file of ['logic.js', 'main.js']) {
    const code = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/\.raw\b|\.execute\(|\.wire\b|\.store\b|\.settings\b/);
  }
});

it('leaves room for the button under the title bar', () => {
  // LUNA 3.1.3 counts the window's title bar (28 px on macOS) in max_height, so a limit of 30
  // left a 2 px page. With `fixed_size` it makes the window 128 x 128 at least.
  const m = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  // macOS draws a cut piece of the title beside the three buttons from 80 px wide, and at 68 or
  // less; none from 70 to 76.
  expect(m.fixed_size).toBeUndefined();
  expect([m.width, m.min_width, m.max_width]).toEqual([74, 74, 74]);
  expect([m.height, m.min_height, m.max_height]).toEqual([58, 58, 58]);
});

describe('the page, opened with LUNA before any session', () => {
  const until = async (ok, ms = 6000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (ok()) return true; await new Promise((r) => setTimeout(r, 20)); } return false; };

  async function openPage(engine, { busyMs }) {
    const classes = new Set();
    const button = { title: '', classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) }, setAttribute() {}, addEventListener: (type, fn) => { button[type] = fn; } };
    let luna;
    const connect = async () => {
      luna = await Luna.connect({ port_: engine.port() });
      // LUNA does not answer in time while it loads a large session: every read fails until then.
      const current = luna.sessions.current.bind(luna.sessions);
      luna.sessions.current = () => {
        const s = current();
        if (s && !s.slow) { s.slow = true; const ready = s.ready.bind(s), free = Date.now() + busyMs; s.ready = () => (Date.now() < free ? Promise.reject(new Error('timeout')) : ready()); }
        return s;
      };
      return luna;
    };
    const code = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
    new Function('document', 'Luna', 'AddOnLogic', code)({ getElementById: () => button }, { connect, bindShortcuts() {}, NotRunning: Luna.NotRunning }, logic);
    expect(await until(() => classes.has('enabled'))).toBe(true);
    return { button, lit: () => classes.has('active') };
  }

  it.each([0, 1200])('lights up once the session is loaded, LUNA busy for %i ms', async (busyMs) => {
    const engine = new Luna.MockEngine();
    engine.addNode('/gui/windows/main', { properties: { page: 'timeline' } });
    await engine.settled();
    const { button, lit } = await openPage(engine, { busyMs });
    expect(button.title).toMatch(/waiting for a session/);
    engine.addSession('s1', { name: 'Test' });
    engine.addTrack('s1', 't1', { name: 'Bass' });
    engine.setValue('/sessions', 'focused_session', 's1');
    await new Promise((r) => setTimeout(r, 100));
    engine.addNode('/gui/windows/alt_0', { properties: { page: 'mixer' } });   // the window first,
    await new Promise((r) => setTimeout(r, 400));
    engine.addNode('/sessions/s1/contexts/alt_0', { properties: { context_type: 'alt_0', selection_tracks: [], last_selected_track: '' } });   // its context later
    expect(await until(lit), button.title).toBe(true);
    const picked = () => JSON.stringify(engine.value('/sessions/s1/contexts/alt_0', 'selection_tracks')) === '["t1"]';
    engine.setValue('/sessions/s1/contexts/main', 'last_selected_track', 't1');
    engine.setValue('/sessions/s1/contexts/main', 'selection_tracks', ['t1']);
    expect(await until(picked, 3000), 'copied').toBe(true);
  }, 15000);
});
