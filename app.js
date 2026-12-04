(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hud = document.querySelector('.hud');
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--hud-h', `${hud.offsetHeight}px`);
  }).observe(hud);

  const utc = document.getElementById('utc');
  const tick = () => { utc.textContent = new Date().toISOString().slice(11, 19); };
  tick();
  setInterval(tick, 1000);

  const typed = document.getElementById('typed');
  if (!still) {
    const TYPED = {
      id: ['N0CALL > ALL: Posko aman, menunggu instruksi.', 'TEKS >> NADA AUDIO >> RADIO >> TEKS', 'TANPA INTERNET. TANPA SINYAL SELULER.', 'CRC OK ... PESAN DITERIMA'],
      en: ['N0CALL > ALL: Command post safe, awaiting instructions.', 'TEXT >> AUDIO TONES >> RADIO >> TEXT', 'NO INTERNET. NO CELL SIGNAL.', 'CRC OK ... MESSAGE RECEIVED'],
      ja: ['N0CALL > ALL: 本部は無事、指示を待っています。', 'テキスト >> 音声トーン >> 無線 >> テキスト', 'インターネット不要。携帯電波不要。', 'CRC OK ... メッセージ受信']
    };
    const lines = TYPED[document.documentElement.lang] || TYPED.id;
    let line = 0, pos = 0, step = 1;
    const type = () => {
      pos += step;
      typed.textContent = lines[line].slice(0, pos);
      let wait = step > 0 ? 70 : 30;
      if (pos >= lines[line].length) { step = -1; wait = 1800; }
      else if (pos <= 0) { step = 1; line = (line + 1) % lines.length; }
      setTimeout(type, wait);
    };
    typed.textContent = '';
    type();
  }

  const box = document.getElementById('lightbox');
  const full = box.querySelector('img');
  const open = (img) => {
    full.src = img.src;
    full.alt = img.alt;
    box.showModal();
  };
  document.querySelectorAll('[data-zoom]').forEach((img) => {
    img.tabIndex = 0;
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(img); });
  });
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });

  // Theme music. Browsers only allow sound after an interaction, so retry on the first ones.
  const music = document.getElementById('theme');
  const button = document.getElementById('music');
  const slider = document.getElementById('music-vol');
  const videos = [...document.querySelectorAll('video')];
  const silent = () => videos.every((v) => v.paused);
  const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const keep = (key, value) => { try { localStorage.setItem(key, value); } catch { /* optional */ } };
  let wanted = load('music') !== 'off';
  slider.value = load('music-vol') ?? slider.value;
  const volume = () => { music.volume = (slider.value / 100) ** 2; };
  const label = () => {
    button.setAttribute('aria-pressed', String(wanted));
    // "TAP" means the browser is still waiting for a first interaction.
    button.textContent = !wanted ? '♫ OFF' : music.paused && silent() ? '♫ TAP' : '♫ ON';
  };
  const sync = () => {
    if (wanted && silent()) music.play().then(label, label);
    else music.pause();
    label();
  };
  button.addEventListener('click', () => {
    // A click while autoplay is blocked starts the music instead of switching it off.
    if (!(wanted && music.paused && silent())) wanted = !wanted;
    keep('music', wanted ? 'on' : 'off');
    sync();
  });
  slider.addEventListener('input', () => { keep('music-vol', slider.value); volume(); });
  const unlock = (e) => {
    if (e.target !== button && !videos.includes(e.target) && wanted && music.paused) sync();
  };
  for (const type of ['pointerup', 'keydown', 'touchend']) addEventListener(type, unlock, { capture: true, passive: true });
  // The videos have their own sound track; only one plays at a time.
  for (const video of videos) {
    video.addEventListener('play', () => videos.forEach((other) => { if (other !== video) other.pause(); }));
    for (const type of ['play', 'pause', 'ended']) video.addEventListener(type, sync);
  }
  volume();
  sync();

  // Background: stations on a grid, with packets hopping between neighbours in 8-bit steps.
  const canvas = document.getElementById('scene');
  const g = canvas.getContext('2d');
  let w = 0, h = 0, nodes = [], packets = [], last = 0;

  const nearest = (a) => nodes.filter((n) => n !== a)
    .sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))
    .slice(0, 3);

  const draw = () => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(255, 166, 43, 0.07)';
    for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 1);
    g.fillStyle = 'rgba(255, 200, 97, 0.55)';
    nodes.forEach((n) => g.fillRect(n.x - 3, n.y - 3, 6, 6));
    packets.forEach((p) => {
      const x = p.from.x + (p.to.x - p.from.x) * p.t;
      const y = p.from.y + (p.to.y - p.from.y) * p.t - Math.sin(p.t * Math.PI) * 40;
      g.fillStyle = '#fff08a';
      g.fillRect(Math.floor(x / 3) * 3 - 4, Math.floor(y / 3) * 3 - 3, 9, 6);
    });
  };

  const resize = () => {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    const count = Math.max(10, Math.min(40, Math.round(w * h / 38000)));
    nodes = Array.from({ length: count }, () => ({ x: Math.random() * w | 0, y: Math.random() * h | 0 }));
    packets = [];
    draw();
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    if (now - last < 80) return;              // about 12 frames a second
    last = now;
    if (packets.length < 5 && Math.random() < 0.12) {
      const from = nodes[Math.random() * nodes.length | 0];
      packets.push({ from, to: nearest(from)[Math.random() * 3 | 0], t: 0 });
    }
    packets.forEach((p) => { p.t += 0.07; });
    packets = packets.filter((p) => p.t < 1);
    draw();
  };

  addEventListener('resize', resize);
  resize();
  if (!still) requestAnimationFrame(frame);
})();
