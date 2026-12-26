// The page for adding stories. It shares bytes, unlock and keyFor with site.js.
// Everything happens in the browser: the text and the password are never sent anywhere.

// Plain text with *stars* to the page's HTML, and back again.
const escapeText = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (text) => text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
  if (/^(\*\s*){3,}$/.test(line)) return '<hr>';
  const inner = escapeText(line.replace(/\\\*/g, '\uE000'))
    .replace(/\*\*(\S(?:.*?\S)?)\*\*(?!\*)/g, '<strong>$1</strong>')
    .replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g, '<em>$1</em>')
    .replace(/\uE000/g, '*');
  return `<p>${inner}</p>`;
}).join('\n');

// Reads saved stories, and whatever Word or Google Docs puts on the clipboard.
const toText = (html) => {
  const BLOCK = /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|TR|TABLE|SECTION|ARTICLE)$/;
  const runs = [];
  const walk = (node, em, strong) => {
    if (node.nodeType === 3) {
      const t = node.data.replace(/[ \t\r\n]+/g, ' ');
      if (t) runs.push({ t, em, strong });
      return;
    }
    if (node.nodeType !== 1 || /^(STYLE|SCRIPT|TITLE|META)$/.test(node.tagName)) return;
    if (node.tagName === 'BR') { runs.push({ line: true }); return; }
    if (node.tagName === 'HR') { runs.push({ line: true }, { rule: true }, { line: true }); return; }
    const { fontStyle, fontWeight } = node.style;
    if (/^(I|EM)$/.test(node.tagName)) em = true;
    if (/^(B|STRONG)$/.test(node.tagName)) strong = true;
    if (fontStyle) em = /italic|oblique/.test(fontStyle);
    if (fontWeight) strong = fontWeight === 'bold' || +fontWeight >= 600;
    const block = BLOCK.test(node.tagName);
    if (block) runs.push({ line: true });
    node.childNodes.forEach((child) => walk(child, em, strong));
    if (block) runs.push({ line: true });
  };
  walk(new DOMParser().parseFromString(html, 'text/html').body, false, false);
  const lines = [[]];
  for (const run of runs) {
    if (run.line) { lines.push([]); continue; }
    const line = lines[lines.length - 1], last = line[line.length - 1];
    if (last && !run.rule && !last.rule && last.em === run.em && last.strong === run.strong) last.t += run.t;
    else line.push({ ...run });
  }
  return lines.map((line) => line.map((run) => {
    if (run.rule) return '***';
    const mark = (run.strong ? '**' : '') + (run.em ? '*' : '');
    const [, before, middle, after] = run.t.match(/^(\s*)([^]*?)(\s*)$/);
    const safe = middle.replace(/\*/g, '\\*');
    return middle && mark ? before + mark + safe + [...mark].reverse().join('') + after : before + safe + after;
  }).join('').trim()).filter(Boolean).join('\n\n');
};

const seal = async (key, html) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(html)));
  let out = '';
  for (const byte of [...iv, ...locked]) out += String.fromCharCode(byte);
  return btoa(out);
};

{
  const $ = (id) => document.getElementById(id);
  const { locks, stories } = JSON.parse($('shelf').textContent);
  const form = $('desk'), f = form.elements;
  let story = null;      // the one being changed, or null for a new one
  let current = null;    // what its page holds now: { sealed, open }
  let edited = false, turn = 0, fileUrl = null;

  const slug = (title) => title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘]/g, '').replace(/&/g, ' and ')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const say = (message, field) => { $('status').textContent = message; field?.focus(); };
  const safeHere = () => Boolean(window.crypto?.subtle);

  const keysFor = async (word) => {
    const key = await keyFor(word, locks.salt);
    return unlock(key, locks.all).then((some) => ({ all: key, some }))
      .catch(() => unlock(key, locks.some).then(() => ({ some: key })))
      .catch(() => ({}));
  };

  const refresh = () => {
    const open = f.access.value === 'open';
    $('password-part').hidden = open && !(story?.sealed);
    $('opening-part').hidden = open;
    $('figure-name').textContent = f.figure.value;
    $('load').hidden = !story?.sealed;
    const clash = stories.find((s) => s !== story && s.number === +f.number.value);
    $('number-hint').textContent = clash ? `“${clash.title}” is already number ${clash.number}.` : '';
  };

  const choose = async () => {
    const mine = ++turn;
    story = f.pick.value === '' ? null : stories[+f.pick.value];
    current = null;
    const s = story || { title: '', number: Math.max(0, ...stories.map((x) => x.number)) + 1, city: '', country: '', figure: 'wave', access: 'all' };
    f.title.value = s.title; f.number.value = s.number; f.country.value = s.country || '';
    f.city.value = s.city === 'Not specified' ? '' : s.city || '';
    f.figure.value = s.figure; f.access.value = s.access;
    f.author.value = s.author || ''; f.summary.value = s.summary || '';
    f.text.value = ''; f.opening.value = '';
    $('load-hint').textContent = s.sealed ? 'This story already has text. Leave the story box empty to keep it, or paste a new version to replace it.' : '';
    $('done').hidden = true; edited = false; say(''); refresh(); preview();
    if (!story) return;
    try {
      const reply = await fetch(story.url, { cache: 'no-cache' });
      if (!reply.ok) throw new Error(reply.status);
      const page = new DOMParser().parseFromString(await reply.text(), 'text/html');
      if (mine !== turn) return;
      const body = page.querySelector('article > .prose');
      current = { sealed: page.querySelector('.gate')?.dataset.text || '' };
      const placeholder = story.access === 'open' && body?.textContent.trim() === 'This one’s still being written down.';
      if (body && !placeholder) {
        const box = story.access === 'open' ? f.text : f.opening;
        if (!box.value) box.value = toText(body.innerHTML);
        if (box === f.opening) $('more').open = true;
        preview();
      }
    } catch {
      if (mine === turn) say('Couldn’t read the current version of this story. Check your connection, then choose it again.');
    }
  };

  const preview = () => { if ($('look').open) $('preview').innerHTML = toHtml(f.text.value) || '<p><em>Nothing here yet.</em></p>'; };

  const insert = (box, text) => {
    box.focus();
    if (!document.execCommand('insertText', false, text)) box.setRangeText(text, box.selectionStart, box.selectionEnd, 'end');
    edited = true; preview();
  };

  f.pick.addEventListener('change', () => {
    if (edited && !confirm('Leave this story? What you’ve typed here will be lost.')) { f.pick.value = story ? stories.indexOf(story) : ''; return; }
    choose();
  });
  form.addEventListener('input', (e) => {
    if (e.target === f.pick) return;
    if (e.target !== f.word) { edited = true; $('done').hidden = true; }
    refresh(); preview();
  });
  $('look').addEventListener('toggle', preview);
  window.addEventListener('beforeunload', (e) => { if (edited) e.preventDefault(); });

  // Keep the italics and bold when a story is pasted from Word, Google Docs or Pages.
  [f.text, f.opening].forEach((box) => box.addEventListener('paste', (e) => {
    const html = e.clipboardData?.getData('text/html');
    const text = html && toText(html);
    if (!text || !/<(em|strong|hr)>/.test(toHtml(text))) return;
    e.preventDefault();
    insert(box, text);
  }));

  document.querySelectorAll('[data-mark]').forEach((b) => b.addEventListener('click', () => {
    const box = f.text, mark = b.dataset.mark;
    if (mark === 'break') { insert(box, '\n\n***\n\n'); return; }
    const [from, to] = [box.selectionStart, box.selectionEnd];
    insert(box, mark + box.value.slice(from, to) + mark);
    if (from === to) box.setSelectionRange(from + mark.length, from + mark.length);
  }));

  $('load').addEventListener('click', async () => {
    const hint = $('load-hint'), mine = turn, s = story;
    if (!safeHere()) { hint.textContent = 'This only works on the secure version of the page. Check that the address starts with https.'; return; }
    if (!f.word.value.trim()) { hint.textContent = 'Type the password first.'; f.word.focus(); return; }
    if (!current?.sealed) { hint.textContent = 'The current text hasn’t loaded. Choose the story again.'; return; }
    if (f.text.value.trim() && !confirm('Replace what’s in the story box with the current text?')) return;
    const { sealed } = current;
    $('load').disabled = true; hint.textContent = 'Opening…';
    try {
      const key = (await keysFor(f.word.value))[s.access];
      if (mine !== turn) return;
      if (!key) { hint.textContent = 'That password doesn’t open this story.'; return; }
      const text = toText(new TextDecoder().decode(await unlock(key, sealed)));
      if (mine !== turn) return;
      f.text.value = text;
      hint.textContent = 'Opened. Make your changes below.';
      preview();
    } catch { hint.textContent = 'This story couldn’t be opened.'; } finally { $('load').disabled = false; }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('done').hidden = true;
    const v = (name) => f[name].value.trim();
    const title = v('title'), number = +v('number'), country = v('country'), access = f.access.value, locked = access !== 'open';
    const html = toHtml(f.text.value), opening = locked ? toHtml(f.opening.value) : '';
    if (!title) return say('Give the story a title.', f.title);
    if (!Number.isInteger(number) || number < 1 || number > 40) return say('The number needs to be a whole number from 1 to 40.', f.number);
    if (!country) return say('Add a country.', f.country);
    if (story && !current) return say('The current version of this story hasn’t loaded. Choose it again.', f.pick);
    const name = slug(title);
    const file = story ? story.file : `${String(number).padStart(2, '0')}-${name}.md`;
    const permalink = story ? story.permalink : `/stories/${name}.html`;
    if (!story && !name) return say('The title needs at least one letter from A to Z or a number, for the web address.', f.title);
    if (!story && stories.some((s) => s.permalink === permalink || s.file === file)) return say('There’s already a story with this title. Choose it from the list at the top to change it.', f.title);

    let sealed = '';
    const keep = !html && story?.sealed;
    if (keep && access !== story.access) return say('To change who can read this story, open its current text first.', f.word);
    if (!html && !keep) return say('The story box is empty.', f.text);
    if (keep) sealed = current.sealed;
    else if (locked) {
      if (!safeHere()) return say('Locking only works on the secure version of this page. Check that the address starts with https.');
      if (!v('word')) return say('Type the password to lock the story with.', f.word);
      $('go').disabled = true; say('Locking…');
      try {
        const keys = await keysFor(f.word.value);
        if (!keys[access]) return say(keys.some ? 'That’s the password for only some stories. This one needs the password for everything.' : 'That isn’t one of the site’s passwords. Check the spelling and try again.', f.word);
        sealed = await seal(keys[access], html);
        if (new TextDecoder().decode(await unlock(keys[access], sealed)) !== html) throw new Error('mismatch');
      } catch { return say('Something went wrong while locking the story, so no file was made. Try again.'); } finally { $('go').disabled = false; }
    }

    const q = JSON.stringify;
    const rows = [`title: ${q(title)}`, `number: ${number}`, `city: ${q(v('city') || 'Not specified')}`, `country: ${q(country)}`, `figure: ${f.figure.value}`];
    if (locked) rows.push(`access: ${access}`);
    rows.push(`permalink: ${q(permalink)}`);
    if (v('author')) rows.push(`author: ${q(v('author'))}`);
    if (v('summary')) rows.push(`summary: ${q(v('summary'))}`);
    if (sealed) rows.push(`sealed: "${sealed}"`);
    const body = (locked ? opening : html).replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');   // so the site builder doesn't read braces as code
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = URL.createObjectURL(new Blob([`---\n${rows.join('\n')}\n---\n${body ? body + '\n' : ''}`], { type: 'application/octet-stream' }));
    $('again').href = fileUrl; $('again').download = file;
    $('file-name').textContent = file;
    $('again').click();
    edited = false; say(''); $('done').hidden = false; $('done').focus();
  });

  choose();
}
