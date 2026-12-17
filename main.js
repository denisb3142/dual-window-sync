// Dual Window Sync: DOM wiring. One button: the sync between LUNA's windows, on or off, for the
// focused session while this Add On is open.

const L = AddOnLogic;
const button = document.getElementById('sync');
let luna = null;
let session = null;
let enabled = null;      // null until LUNA has given the saved choice
let stopSharing = null;
let binding = 0;

function render(problem) {
  const s = problem ? { active: false, text: problem } : L.status(luna, session, enabled);
  button.classList.toggle('enabled', !problem && enabled === true);
  button.classList.toggle('active', s.active);
  button.setAttribute('aria-pressed', String(enabled === true));
  button.title = s.text;
}

function share() {
  stopSharing?.();
  stopSharing = enabled && session ? L.shareSelection(luna, session) : null;
  render();
}

async function bindSession() {
  const turn = ++binding;
  stopSharing?.();
  stopSharing = null;
  session = null;
  const next = luna.sessions.current();
  if (next) {
    if (!(await L.sessionReady(next, () => turn === binding))) return;   // it changed again meanwhile
    session = next;
  }
  share();
}

// Not a <button>: it would take the focus, and Space would then toggle the sync as well as
// start LUNA's transport.
button.addEventListener('click', () => {
  if (enabled === null) return;
  enabled = !enabled;
  share();
  L.saveEnabled(luna, enabled).catch(() => {});
});

async function connect() {
  for (;;) {
    try {
      luna = await Luna.connect();
      break;
    } catch (e) {
      render(e instanceof Luna.NotRunning ? 'Waiting for LUNA...' : e.message);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  Luna.bindShortcuts(luna);
  if (!(await luna.gui.available())) return render('LUNA has no windows here');
  await luna.gui.windows.watch().ready;
  await luna.sessions.ready();
  enabled = await L.loadEnabled(luna).catch(() => true);
  luna.gui.windows.onChange(() => render());
  luna.sessions.focused.onChange(bindSession);
  luna.sessions.onChange(bindSession);
  luna.status.onChange(() => render(luna.status.value === 'disconnected' ? 'Reconnecting to LUNA...' : undefined));
  await bindSession();
}

connect();
