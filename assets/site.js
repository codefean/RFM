// REMOTE and WORK are drawn to fit whatever space they are given.
// Only the straight parts stretch, so the bars, gaps and corners keep their shape on any screen.
const drawWord = (word, width, height) => {
  const GAP = 18, R = 50, BAR = 100;
  const stems = { R: 2, E: 2, M: 3, O: 2, T: 3, W: 3, K: 2 };
  const n = [...word].reduce((sum, c) => sum + stems[c], 0);
  const U = Math.max(480, height * 1634 / width);        // height in letter units
  const TOTAL = width * U / height;                      // width in letter units
  const T = (TOTAL - GAP * (n - 1)) / n;                 // stem width
  const m = BAR + (U - 418) / 2;                         // where the middle of R, E and K begins
  const letters = {
    R: (x, w, a, b) => `M${x} 0H${w - R}A${R} ${R} 0 0 1 ${w} ${R}V${m + 51}A${R} ${R} 0 0 1 ${w - R} ${m + 101}H${a}V${m + 119}H${w - R}A${R} ${R} 0 0 1 ${w} ${m + 169}V${U}H${b}V${m + 218}H${a}V${U}H${x}ZM${a} ${BAR}H${b}V${m}H${a}Z`,
    K: (x, w, a, b) => `M${x} 0H${a}V${m}H${b}V0H${w}V${m + 51}A${R} ${R} 0 0 1 ${w - R} ${m + 101}H${a}V${m + 119}H${w - R}A${R} ${R} 0 0 1 ${w} ${m + 169}V${U}H${b}V${m + 218}H${a}V${U}H${x}Z`,
    E: (x, w, a, b) => `M${x} 0H${w}V${m + 41}H${b}V${BAR}H${a}V${m + 59}H${w}V${m + 160}H${a}V${U - BAR}H${b}V${m + 178}H${w}V${U}H${x}Z`,
    O: (x, w, a, b) => `M${x + R} 0H${w - R}A${R} ${R} 0 0 1 ${w} ${R}V${U}H${x}V${R}A${R} ${R} 0 0 1 ${x + R} 0ZM${a} ${BAR}H${b}V${U - BAR}H${a}Z`,
    M: (x, w, a, b, c, d) => `M${x} 0H${w - R}A${R} ${R} 0 0 1 ${w} ${R}V${U}H${d}V${BAR}H${c}V${U}H${b}V${BAR}H${a}V${U}H${x}Z`,
    T: (x, w, a, b, c, d) => `M${x} 0H${w}V${m + 101}H${d}V${BAR}H${c}V${U}H${b}V${BAR}H${a}V${m + 101}H${x}Z`,
    W: (x, w, a, b, c, d) => `M${x} 0H${a}V${U - BAR}H${b}V0H${c}V${U - BAR}H${d}V0H${w}V${U}H${x}Z`,
  };
  let x = 0;
  const d = [...word].map((c) => {
    const w = x + stems[c] * T + (stems[c] - 1) * GAP;
    const a = x + T, b = a + GAP, e = b + T, f = e + GAP;
    const path = letters[c](x, w, a, b, e, f);
    x = w + GAP;
    return path;
  }).join('').replace(/\d+\.\d+/g, (v) => +(+v).toFixed(1));
  return { d, box: `0 0 ${TOTAL.toFixed(1)} ${U.toFixed(1)}` };
};

// Locked stories. The text on the page is scrambled, and the password is what unscrambles it.
// Once someone has entered a password, this browser remembers it for the other stories.
const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const unlock = async (key, sealed) => {
  const data = bytes(sealed);
  const k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, k, data.slice(12)));
};
const keyFor = async (word, salt) => {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(word.trim().toLowerCase()), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: 600000 }, raw, 256));
};
const openGate = (gate) => {
  const { access, salt, some, all, text } = gate.dataset;
  const form = gate.querySelector('form'), note = form.querySelector('[role=status]'), button = form.querySelector('button');
  const STORE = 'remote-field-work-keys';
  const saved = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const save = (keys) => { try { localStorage.setItem(STORE, JSON.stringify(keys)); } catch { /* it just won't be remembered */ } };
  const show = async (keys) => {
    if (!keys[access]) {
      gate.querySelector('.some').hidden = !keys.some;
      return false;
    }
    const story = document.createElement('div');
    story.className = 'prose';
    story.innerHTML = text ? new TextDecoder().decode(await unlock(bytes(keys[access]), text)) : '<p><em>This one’s still being written down.</em></p>';
    gate.replaceWith(story);
    return true;
  };
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!window.crypto?.subtle) { note.textContent = 'Passwords only work on the secure version of this page. Check that the address starts with https.'; return; }
    button.disabled = true;
    note.textContent = 'Opening…';
    const pack = (key) => btoa(String.fromCharCode(...key));
    const key = await keyFor(form.word.value, salt);
    const keys = await unlock(key, all).then((inner) => ({ all: pack(key), some: pack(inner) }))
      .catch(() => unlock(key, some).then(() => ({ some: pack(key) })))
      .catch(() => null);
    button.disabled = false;
    note.textContent = keys ? '' : 'That’s not it. Check the spelling and try again.';
    if (!keys) { form.word.select(); return; }
    const have = { ...saved(), ...keys };
    save(have);
    form.word.value = '';
    await show(have);
  });
  show(saved()).catch(() => false).then((open) => { form.hidden = open; });
};

if (typeof document !== 'undefined') {
  document.querySelectorAll('.gate').forEach(openGate);
  const fit = (svg) => {
    const { width, height } = svg.getBoundingClientRect();
    if (!width || !height) return;
    const { d, box } = drawWord(svg.dataset.word, width, height);
    svg.setAttribute('viewBox', box);
    svg.firstElementChild.setAttribute('d', d);
  };
  const words = new ResizeObserver((entries) => entries.forEach((e) => fit(e.target)));
  document.querySelectorAll('.word').forEach((svg) => { fit(svg); words.observe(svg); });

  // On phones there is no hovering, so each person fidgets for a moment as they scroll into view.
  if (matchMedia('(hover: none)').matches) {
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      e.target.classList.toggle('fidget', e.isIntersecting);
    }), { threshold: 0.7 });
    document.querySelectorAll('.fig').forEach((el) => seen.observe(el));
  }
} else {
  module.exports = drawWord;
}
