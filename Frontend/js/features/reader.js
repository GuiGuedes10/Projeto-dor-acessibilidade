(() => {
  const Dor = (globalThis.Dor ||= {});

  const SELECTOR = 'main h1,main h2,main h3,main p,article h1,article h2,article p,h1,h2,p';
  const MAX_CHUNKS = 60;
  const STEP_MS = 1300;

  const $ = (id) => Dor.ui.$(id);
  let run = 0;
  let reading = false;
  let chunks = [];
  let timer = null;

  function setButton(on) {
    $('a-read').classList.toggle('on', on);
    $('a-read').textContent = on ? 'Parar leitura' : 'Ler a página';
    $('a-read').setAttribute('aria-pressed', String(on));
  }

  function collect() {
    return [...document.querySelectorAll(SELECTOR)]
      .filter((el) => el.offsetParent !== null && el.innerText.trim().length > 2)
      .slice(0, MAX_CHUNKS);
  }

  function clearMarks() {
    chunks.forEach((el) => { el.style.background = ''; });
  }

  function mark(index) {
    clearMarks();
    const el = chunks[index];
    if (!el) return;
    el.style.background = 'rgba(0,0,0,.12)';
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function readSilently(id) {
    let i = 0;
    mark(0);
    const step = () => {
      if (id !== run) return;
      i++;
      if (i < chunks.length) { mark(i); timer = setTimeout(step, STEP_MS); }
      else stop();
    };
    timer = setTimeout(step, STEP_MS);
  }

  function readAloud(id) {
    let i = 0;
    const next = () => {
      if (id !== run) return;
      if (i >= chunks.length) { stop(); return; }
      mark(i);
      const advance = () => { i++; next(); };
      Dor.speech.speak(chunks[i].innerText.trim(), { rate: Dor.prefs.values.speed, onEnd: advance, onError: advance });
    };
    next();
  }

  function read() {
    Dor.player.stop();
    stop();
    chunks = collect();
    if (!chunks.length) { Dor.ui.toast('Sem texto para ler.'); return; }
    const id = ++run;
    reading = true;
    setButton(true);
    if (!Dor.speech.available()) { readSilently(id); return; }
    readAloud(id);
    Dor.ui.toast('Lendo…');
  }

  function stop() {
    run++;
    if (reading) Dor.speech.cancel();
    reading = false;
    clearTimeout(timer);
    clearMarks();
    setButton(false);
  }

  function init() {
    $('a-read').setAttribute('aria-pressed', 'false');
    $('a-read').addEventListener('click', () => (reading ? stop() : read()));
  }

  Dor.reader = { init, read, stop, isReading: () => reading };
})();
