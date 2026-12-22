// The terminal inside OnCallOS: prompt `abhinay@oncall:~$`, a small fake
// filesystem, playful ops commands, tab completion, history, typed-out output.

import { esc, sleep, reducedMotion, copyText, levenshtein, longDate, TZ } from './util.js';

const USER = 'abhinay';
const HOST = 'oncall';
const HOME = '/home/abhinay';
const HIST_KEY = 'ak-term-history';
const T0 = Date.now();

// ── text helpers ──────────────────────────────────────────────────────
const wrap = (text, width = 64, indent = '') => {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    if ((line + ' ' + word).trim().length > width - indent.length) { out.push(indent + line.trim()); line = word; }
    else line += ' ' + word;
  }
  if (line.trim()) out.push(indent + line.trim());
  return out.join('\n');
};
const pad = (s, n) => { s = String(s); return s.length >= n ? s + '  ' : s + ' '.repeat(n - s.length); };
const hex = (s, n = 12) => {
  let h = 2166136261;
  for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  let out = '';
  for (let i = 0; i < n; i++) { h = Math.imul(h ^ (h >>> 13), 2246822519); out += ((h >>> 0) % 16).toString(16); }
  return out;
};
const sessionAge = () => {
  const s = Math.max(1, Math.round((Date.now() - T0) / 1000));
  if (s < 60) return { long: `${s} second${s === 1 ? '' : 's'}`, short: `${s}s`, min: 0 };
  const m = Math.round(s / 60);
  return { long: `${m} minute${m === 1 ? '' : 's'}`, short: `${m}m`, min: m };
};

// ── content builders (all from data.js) ───────────────────────────────
function files(d) {
  const p = d.person;
  const ol = d.projects.find((x) => x.id === 'orbitlearn');
  const id = d.projects.find((x) => x.id === 'intellidocs');
  const projectMd = (x) => [
    `# ${x.name}`,
    `${x.sub} · ${x.duration}`,
    '',
    wrap(x.lede),
    '',
    `stack  ${x.stack.join(' · ')}`,
    '',
    ...x.bullets.map((b) => wrap(`- ${b}`, 64, '').replace(/\n/g, '\n  ')),
    ...(x.pipeline ? ['', `pipeline  ${x.pipeline.join(' → ')}`] : []),
    ...(x.services ? ['', `services  ${x.services.map((s) => s.name).join(' · ')}`, `          ${x.note}`] : []),
    '',
    `repo   ${x.repo}`,
  ].join('\n');
  const labMd = (x) => [
    `# ${x.name}`,
    `${x.tag} · in the lab`,
    '',
    wrap(x.text),
    '',
    `stack  ${x.stack.join(' · ')}`,
    ...(x.demo ? [`clip   ${x.demo.caption}`, `       (play ${x.id === 'n8nhub' ? 'n8n' : x.id})`] : []),
    '',
    `repo   ${x.repo}`,
  ].join('\n');
  const buildMd = (x) => [
    `# ${x.name}`,
    `${x.tag}`,
    '',
    wrap(x.text),
    '',
    `stack  ${x.stack.join(' · ')}`,
    '',
    `link   ${x.url}`,
  ].join('\n');
  const groupW = Math.max(...d.skills.groups.map((g) => g.name.length)) + 2;
  return {
    'about.txt': [`# ${p.name}`, `${p.role} · ${p.place}`, '', ...d.about.paragraphs.flatMap((t) => [wrap(t), '']), ...d.about.facts.map(([k, v]) => `${pad(k, 12)}${v}`)].join('\n'),
    'now.txt': ['# now', '', wrap(d.now.lede), '', ...d.now.rows.map(([k, v]) => `${pad(k, 15)}${wrap(v, 64, ' '.repeat(15)).trimStart()}`)].join('\n'),
    'skills.txt': ['# toolbox', '', wrap(d.skills.lede), '', ...d.skills.groups.map((g) => `${pad(g.name, groupW)}${wrap(g.items.join(' · '), 66, ' '.repeat(groupW)).trimStart()}`)].join('\n'),
    'experience.txt': [
      `# ${d.experience.role}`,
      `${d.experience.company} · ${d.experience.where} · ${d.experience.when}`,
      '',
      wrap(d.experience.lede),
      '',
      ...d.experience.bullets.map((b) => wrap(`- ${b}`).replace(/\n/g, '\n  ')),
      '',
      `runbook  ${d.experience.runbook.map((r) => r.step.toLowerCase()).join(' → ')}`,
    ].join('\n'),
    'contact.txt': ['# contact', '', `${pad('email', 10)}${p.email}`, `${pad('linkedin', 10)}${p.linkedin.replace(/^https?:\/\/(www\.)?/, '')}`, `${pad('github', 10)}${p.github.replace(/^https?:\/\//, '')}`, '', 'tip: sudo hire abhinay'].join('\n'),
    'resume.pdf': null, // binary: handled specially
    'projects/orbitlearn.md': ol ? projectMd(ol) : '',
    'projects/intellidocs.md': id ? projectMd(id) : '',
    ...Object.fromEntries(((d.lab && d.lab.items) || []).map((x) => [`lab/${x.id}.md`, labMd(x)])),
    ...Object.fromEntries((d.builds || []).map((x) => [`builds/${x.id}.md`, buildMd(x)])),
    'logs/oncall.log': null, // replayed, not printed
  };
}

const DIRS = ['projects', 'lab', 'builds', 'logs'];
const ROOT_FILES = ['about.txt', 'now.txt', 'skills.txt', 'experience.txt', 'contact.txt', 'resume.pdf'];

function resolvePath(arg, cwd) {
  let p = String(arg || '').trim();
  p = p.replace(/^~\/?/, '/').replace(new RegExp(`^${HOME}/?`), '/').replace(/\/+$/, '');
  if (p === '' && String(arg || '').trim().startsWith('~')) return '';
  if (p === '.' || p === './') return cwd;
  if (p === '..' || p === '../') return '';
  if (p === '/') return '';
  if (p.startsWith('/')) return p.slice(1);
  p = p.replace(/^\.\//, '');
  if (p.startsWith('../')) return p.slice(3);
  return cwd ? `${cwd}/${p}` : p;
}

// ASCII "A" for neofetch
const ART = [
  '         /\\',
  '        /  \\',
  '       / /\\ \\',
  '      / /  \\ \\',
  '     / /____\\ \\',
  '    / ________ \\',
  '   / /        \\ \\',
  '  /_/          \\_\\',
  '',
  '   [ pod-01 :: up ]',
];

// ── the terminal ──────────────────────────────────────────────────────
let uid = 0;

export function createTerminal(ctx, mount) {
  const d = ctx.data;
  const FILES = files(d);
  const inputId = `term-in-${++uid}`;
  const el = document.createElement('div');
  el.className = 'term';
  el.innerHTML = `<div class="term-out" role="log" aria-live="polite" aria-label="Terminal output"></div>
<form class="term-line" autocomplete="off">
  <label class="term-prompt" for="${inputId}"></label>
  <span class="term-field"><span class="term-mirror" aria-hidden="true"></span><input id="${inputId}" class="term-in" type="text" aria-label="Terminal command" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" /></span>
</form>`;
  mount.appendChild(el);

  const out = el.querySelector('.term-out');
  const form = el.querySelector('.term-line');
  const input = el.querySelector('.term-in');
  const promptEl = el.querySelector('.term-prompt');
  const mirror = el.querySelector('.term-mirror');

  let cwd = '';
  let hist = [];
  try { hist = JSON.parse(sessionStorage.getItem(HIST_KEY) || '[]'); } catch (e) { hist = []; }
  let hi = hist.length;
  let draft = '';
  let running = null; // { cancelled }
  const state = { lamp: true, lights: true, neon: true, fanDown: false };

  const prompt = () => `${USER}@${HOST}:~${cwd ? `/${cwd}` : ''}$`;
  const setPrompt = () => { promptEl.textContent = prompt(); };
  setPrompt();
  const toBottom = () => { out.scrollTop = out.scrollHeight; };

  // ── typed-out output queue ──
  const queue = [];
  let raf = 0;
  const idleWaiters = [];
  const typing = () => !reducedMotion();

  function pump() {
    raf = 0;
    let budget = 1;
    while (queue.length && budget-- > 0) {
      const job = queue[0];
      if (job.kind === 'html') {
        job.row.hidden = false;
        queue.shift();
      } else if (job.kind === 'pre') {
        job.row.hidden = false;
        const line = job.lines.shift();
        job.row.textContent += (job.started ? '\n' : '') + line;
        job.started = true;
        if (!job.lines.length) queue.shift();
      } else {
        job.row.hidden = false;
        const n = Math.max(3, Math.ceil(job.text.length / 9));
        job.row.textContent += job.text.slice(job.i, job.i + n);
        job.i += n;
        if (job.i >= job.text.length) queue.shift();
      }
    }
    toBottom();
    if (queue.length) raf = requestAnimationFrame(pump);
    else while (idleWaiters.length) idleWaiters.shift()();
  }

  function flush() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    while (queue.length) {
      const job = queue.shift();
      job.row.hidden = false;
      if (job.kind === 'pre') job.row.textContent += (job.started ? '\n' : '') + job.lines.join('\n');
      else if (job.kind === 'text') job.row.textContent += job.text.slice(job.i);
    }
    toBottom();
    while (idleWaiters.length) idleWaiters.shift()();
  }

  const idle = () => (queue.length ? new Promise((r) => idleWaiters.push(r)) : Promise.resolve());

  function addRow(cls) {
    const row = document.createElement('div');
    row.className = `t-row${cls ? ` ${cls}` : ''}`;
    out.appendChild(row);
    return row;
  }

  function enqueue(job) {
    if (!typing()) {
      queue.push(job);
      flush();
      return;
    }
    job.row.hidden = true;
    queue.push(job);
    if (!raf) raf = requestAnimationFrame(pump);
  }

  const link = (href, label, cls = '') => {
    const ext = /^https?:/.test(href) || /\.pdf$/.test(href);
    return `<a${cls ? ` class="${cls}"` : ''} href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a>`;
  };

  function api(signal) {
    return {
      signal,
      print(text, cls) { const row = addRow(cls); enqueue({ kind: 'text', row, text: text == null ? '' : String(text), i: 0 }); return row; },
      html(html, cls) { const row = addRow(cls); row.innerHTML = html; enqueue({ kind: 'html', row }); return row; },
      pre(text, cls) { const row = addRow(`t-pre${cls ? ` ${cls}` : ''}`); enqueue({ kind: 'pre', row, lines: String(text).split('\n'), started: false }); return row; },
      gap() { return this.html('&nbsp;'); },
      a: link,
      clear() { flush(); out.innerHTML = ''; },
      sleep: (ms) => sleep(reducedMotion() ? Math.min(ms, 30) : ms),
      idle,
    };
  }

  function echo(line) {
    flush();
    const row = addRow('t-echo');
    row.innerHTML = `<span class="t-prompt">${esc(prompt())}</span> ${esc(line)}`;
    toBottom();
  }

  const room = () => (ctx.isPage() ? null : ctx.room());
  const roomAsleep = (t) => t.print('the room is asleep (page mode). type room to wake it.', 't-dim');

  function toggleCmd(name, key, words, msg, roomFn) {
    return {
      desc: name === 'fan' ? "don't." : `${name} ${words.join('|')}`,
      usage: ` [${words.join('|')}]`,
      complete: () => words,
      run(args, t) {
        const r = room();
        if (!r) return roomAsleep(t);
        let next;
        if (key === 'lamp' && typeof r.lampOn === 'boolean') state.lamp = r.lampOn; // it can be clicked too
        if (!args[0]) next = !state[key];
        else if (args[0] === words[0]) next = true;
        else if (args[0] === words[1]) next = false;
        else return t.print(`${name}: try ${words.join(' or ')}`, 't-err');
        state[key] = next;
        try { roomFn(r, next); } catch (e) { /* room method missing */ }
        t.print(msg(next));
      },
    };
  }

  const sec = (id) => d.sections.find((s) => s.id === id);
  const labItems = (d.lab && d.lab.items) || [];
  const buildItems = d.builds || [];
  // what you type → data id (and back): n8n / automation-hub → n8nhub
  const ITEM_ALIAS = { n8n: 'n8nhub', 'automation-hub': 'n8nhub', automationhub: 'n8nhub', automation: 'n8nhub' };
  const cmdFor = (id) => (id === 'n8nhub' ? 'n8n' : id);
  const firstSentence = (text) => { const m = String(text).match(/^.*?[.!?](?=\s|$)/); return m ? m[0] : String(text); };
  const openSectionLink = (id, label) => `<a href="#/${esc(id)}" class="t-open">${esc(label || `open ${id}`)}</a>`;

  // ── commands ──
  const C = {
    help: {
      desc: 'what I can do',
      run(args, t) {
        const groups = [
          ['about me', ['whoami', 'about', 'now', 'skills', 'experience', 'contact', 'resume', 'email']],
          ['work', ['projects', 'orbitlearn', 'intellidocs', 'builds', 'fixguard', 'gh', 'career', 'education', 'honours']],
          ['the lab', ['lab', 'opsmesh', 'sitewise', 'prospector', 'n8n', 'play']],
          ['files', ['ls', 'cd', 'cat', 'pwd', 'open']],
          ['on call', ['docker ps', 'kubectl get pods', 'systemctl status', 'journalctl', 'tail -f logs', 'uptime', 'ping']],
          ['the room', ['lamp', 'lights', 'neon', 'fan', 'pod-01', 'sound', 'page', 'room']],
          ['shell', ['date', 'neofetch', 'uname', 'history', 'echo', 'theme', 'clear', 'exit', 'sudo', 'github', 'linkedin']],
        ];
        let h = '<div class="term-help">';
        for (const [g, cmds] of groups) {
          h += `<p class="t-group">${esc(g)}</p>`;
          for (const c of cmds) {
            const base = C[c.split(' ')[0]];
            const usage = c.includes(' ') ? '' : base?.usage || '';
            h += `<p><span class="t-c"><span class="t-cmd">${esc(c)}</span><span class="t-dim">${esc(usage)}</span></span><span class="t-desc">${esc(base?.desc || '')}</span></p>`;
          }
        }
        h += '</div>';
        t.html(h);
        t.print('tab completes. ↑/↓ walks history. ctrl+l clears. ctrl+c cancels. try: sudo hire abhinay', 't-dim');
      },
    },
    whoami: {
      desc: 'the short version',
      run(args, t) {
        t.html(`<span class="t-hi">${esc(d.person.name)}</span> · ${esc(d.person.role)}`);
        t.print(`${d.person.place}. ${d.person.tagline}`);
        const ex = d.now.rows.find((r) => r[0] === 'Exploring');
        if (ex) t.print(`lately: ${ex[1]}`, 't-dim');
      },
    },
    about: {
      desc: 'the long version',
      run(args, t) {
        t.pre(FILES['about.txt']);
        t.html(`<span class="t-dim">the drawn version:</span> ${openSectionLink('about')}`);
      },
    },
    now: { desc: "what I'm doing now", run: (a, t) => t.pre(FILES['now.txt']) },
    skills: { desc: 'the toolbox', run: (a, t) => t.pre(FILES['skills.txt']) },
    experience: {
      desc: 'a year and a half on call',
      run(a, t) {
        t.pre(FILES['experience.txt']);
        t.html(`<span class="t-dim">see also:</span> ${openSectionLink('experience')} <span class="t-dim">·</span> <span class="t-cmd">journalctl</span>`);
      },
    },
    projects: {
      desc: 'everything I built',
      run(a, t) {
        t.html('<span class="t-group">flagship</span>');
        for (const p of d.projects) {
          t.html(`${link(p.repo, p.name, 't-hi')} <span class="t-dim">${esc(p.sub)} · ${esc(p.duration)}</span><br><span class="t-indent">${esc(p.lede)}</span>`);
        }
        if (labItems.length) {
          t.html(`<span class="t-group">${esc((d.lab.title || 'the lab').toLowerCase())} · agents, each with a clip</span>`);
          for (const x of labItems) t.html(`${link(x.repo, x.name, 't-hi')} <span class="t-dim">${esc(x.tag)}</span><br><span class="t-indent">${esc(firstSentence(x.text))}</span>`);
        }
        if (buildItems.length) {
          t.html('<span class="t-group">smaller builds</span>');
          for (const x of buildItems) t.html(`${link(x.url, x.name, 't-hi')} <span class="t-dim">${esc(x.tag)}</span><br><span class="t-indent">${esc(firstSentence(x.text))}</span>`);
        }
        t.print(`details: ${[...d.projects.map((p) => p.id), ...labItems.map((x) => cmdFor(x.id)), ...buildItems.slice(0, 1).map((x) => x.id)].join(' · ')}. or: lab · builds · ls`, 't-dim');
      },
    },
    lab: {
      desc: 'four agents, with clips',
      run(a, t) {
        if (!labItems.length) return t.print('lab: empty right now.', 't-dim');
        t.print(d.lab.lede, 't-dim');
        for (const x of labItems) {
          t.html(`${link(x.repo, x.name, 't-hi')} <span class="t-dim">· ${esc(x.tag)}</span><br><span class="t-indent">${esc(firstSentence(x.text))}</span><br><span class="t-indent">${link(x.repo, x.repo.replace(/^https?:\/\//, ''))}${x.demo ? ` <span class="t-dim">·</span> <button type="button" class="t-try">play ${esc(cmdFor(x.id))}</button>` : ''}</span>`);
        }
        t.html(`<span class="t-dim">watch all four:</span> ${openSectionLink('lab', 'open lab')} <span class="t-dim">· details:</span> ${labItems.map((x) => `<span class="t-cmd">${esc(cmdFor(x.id))}</span>`).join(' <span class="t-dim">·</span> ')}`);
      },
    },
    builds: {
      desc: 'smaller things, shipped',
      run(a, t) {
        if (!buildItems.length) return t.print('builds: none yet.', 't-dim');
        for (const x of buildItems) {
          t.html(`${link(x.url, x.name, 't-hi')} <span class="t-dim">· ${esc(x.tag)}</span><br><span class="t-indent">${esc(firstSentence(x.text))}</span><br><span class="t-indent">${link(x.url, x.url.replace(/^https?:\/\/(www\.)?/, ''))}</span>`);
        }
        t.html(`<span class="t-dim">they're pinned to the corkboard:</span> ${openSectionLink('projects', 'open projects')}`);
      },
    },
    play: {
      desc: 'play a demo clip',
      usage: ' <clip>',
      complete: () => [...labItems.filter((x) => x.demo).map((x) => cmdFor(x.id)), ...d.projects.filter((p) => p.demo).map((p) => p.id)],
      async run(args, t) {
        const raw = (args[0] || '').toLowerCase();
        const id = ITEM_ALIAS[raw] || raw;
        const item = labItems.find((x) => x.id === id) || d.projects.find((p) => p.id === id);
        const clips = [...labItems.filter((x) => x.demo).map((x) => cmdFor(x.id)), ...d.projects.filter((p) => p.demo).map((p) => p.id)];
        if (!raw) return t.print(`play what? clips: ${clips.join(' · ')}`, 't-err');
        if (!item || !item.demo) return t.print(`play: no clip called "${args[0]}". clips: ${clips.join(' · ')}`, 't-err');
        const secId = labItems.includes(item) ? 'lab' : item.id;
        if (reducedMotion()) {
          t.print(`your system asks for reduced motion, so clips don't start on their own. open the section and press the clip to play it:`, 't-dim');
          t.print(`"${item.demo.caption}"`);
          t.html(openSectionLink(secId, `open ${secId}`));
          return;
        }
        t.print(`▶ ${item.name}: ${item.demo.caption} (silent)`, 't-dim');
        await t.idle();
        await t.sleep(350);
        if (t.signal.cancelled) return;
        if (ctx.playDemo) ctx.playDemo(item.id);
        else ctx.go(secId);
      },
    },
    orbitlearn: { desc: 'social learning platform', run: (a, t) => projectCmd('orbitlearn', t) },
    intellidocs: { desc: 'ask your PDFs', run: (a, t) => projectCmd('intellidocs', t) },
    opsmesh: { desc: 'five agents, one email', run: (a, t) => itemCmd('opsmesh', t) },
    sitewise: { desc: 'support bot that hands off', run: (a, t) => itemCmd('sitewise', t) },
    prospector: { desc: 'research, then outreach', run: (a, t) => itemCmd('prospector', t) },
    n8n: { desc: 'automation hub', run: (a, t) => itemCmd('n8nhub', t) },
    fixguard: { desc: 'scan, fix, roll back', run: (a, t) => itemCmd('fixguard', t) },
    career: {
      desc: 'the road so far',
      run(a, t) {
        for (const x of d.timeline) {
          const when = esc(pad(x.when + (x.end ? ` – ${x.end}` : ''), 20));
          if (x.kind === 'track') t.html(`<span class="t-dim">${when}○ ${esc(x.title)} · ${esc(x.org)}</span>`, 't-track');
          else t.html(`<span class="t-dim">${when}</span><span class="t-key">●</span> <span class="t-hi">${esc(x.title)}</span> <span class="t-dim">·</span> ${esc(x.org)}${x.now ? ' <span class="t-ok">← latest</span>' : ''}`);
        }
        t.print('● milestone   ○ self-taught track', 't-dim');
        t.html(`<span class="t-dim">the whiteboard version:</span> ${openSectionLink('career')}`);
      },
    },
    education: {
      desc: 'schooling',
      run(a, t) {
        for (const e of d.education) {
          t.html(`<span class="t-hi">${esc(e.degree)}</span> <span class="t-dim">·</span> ${esc(e.school)}, ${esc(e.place)} <span class="t-dim">· ${esc(e.when)}</span>`);
          t.print(`  ${e.degreeLong}${e.score ? ` · ${e.score} (${e.scoreNote})` : ''}`, 't-dim');
          if (e.coursework) t.print(`  coursework: ${e.coursework.join(' · ')}`, 't-dim');
        }
      },
    },
    honours: {
      desc: 'trophies & leadership',
      run(a, t) {
        for (const h of d.honours) t.html(`<span class="t-key">★</span> <span class="t-hi">${esc(h.title)}</span><br><span class="t-indent">${esc(h.text)}</span>`);
      },
    },
    contact: {
      desc: 'ways to reach me',
      run(a, t) {
        const p = d.person;
        t.html(`<span class="t-key">${pad('email', 10)}</span><a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`);
        t.html(`<span class="t-key">${pad('linkedin', 10)}</span>${link(p.linkedin, p.linkedinLabel)}`);
        t.html(`<span class="t-key">${pad('github', 10)}</span>${link(p.github, p.githubLabel)}`);
        t.print('or: sudo hire abhinay', 't-dim');
      },
    },
    resume: {
      desc: 'open the PDF',
      run(a, t) {
        let opened = false;
        try { opened = !!window.open(d.person.resume, '_blank', 'noopener'); } catch (e) { /* blocked */ }
        t.print('opening resume.pdf…', 't-dim');
        t.html(`→ ${link(d.person.resume, 'Abhinay_Kumar_Resume.pdf')}${opened ? '' : ' <span class="t-dim">(click if it didn\'t open)</span>'}`);
      },
    },
    email: {
      desc: 'copy my email',
      async run(a, t) {
        const ok = await copyText(d.person.email);
        t.html(`<a href="mailto:${esc(d.person.email)}">${esc(d.person.email)}</a>${ok ? ' <span class="t-dim">(copied)</span>' : ''}`);
        if (ok) ctx.toast(`Copied ${d.person.email}`);
      },
    },
    github: { desc: 'open GitHub', run: (a, t) => openUrl(d.person.github, t) },
    gh: {
      desc: 'live numbers from GitHub',
      async run(a, t) {
        const g = ctx.github;
        if (!g) return t.print('gh: not here.', 't-err');
        await g.refresh();
        if (t.signal.cancelled) return;
        const x = g.data;
        t.html(`<span class="t-hi">${x.merged} merged pull requests</span> · ${x.repos.length} repos · ${x.commits} public commits`);
        for (const p of x.prs.slice(0, 5)) t.html(`${link(`https://github.com/${p.repo}/pull/${Number(p.n)}`, p.title)} <span class="t-dim">${esc(p.repo)}</span>`);
        t.print(`freshest: ${g.latest(5).map((r) => r.name).join(', ')}`);
        t.html(`<span class="t-dim">${esc(g.status())}.</span> ${openSectionLink('live', 'see all of it')}`);
      },
    },
    linkedin: { desc: 'open LinkedIn', run: (a, t) => openUrl(d.person.linkedin, t) },
    open: {
      desc: 'open a section or link',
      usage: ' <thing>',
      complete: () => [...d.sections.map((s) => s.id), ...labItems.map((x) => cmdFor(x.id)), ...buildItems.map((x) => x.id), 'github', 'linkedin', 'resume', 'email'],
      async run(args, t) {
        const raw = (args[0] || '').toLowerCase().replace(/\/$/, '');
        if (!raw) return t.print('open what? try: open projects · open github · open resume', 't-err');
        const alias = { school: 'education', cv: 'resume', phone: 'contact', call: 'contact', work: 'experience', oncall: 'experience', road: 'career', timeline: 'career', whoami: 'about', mail: 'email', demos: 'lab', agents: 'lab', clips: 'lab', builds: 'projects', gh: 'live', prs: 'live', repos: 'live' };
        const k = alias[raw] || ITEM_ALIAS[raw] || raw;
        if (labItems.some((x) => x.id === k)) return C.play.run([k], t);
        const b = buildItems.find((x) => x.id === k);
        if (b) return openUrl(b.url, t);
        if (k === 'terminal' || k === 'os') return t.print("you're already in it.", 't-dim');
        if (sec(k)) {
          t.print(`opening ${k}…`, 't-dim');
          await t.idle();
          await t.sleep(300);
          if (!t.signal.cancelled) ctx.go(k);
          return;
        }
        if (k === 'github') return openUrl(d.person.github, t);
        if (k === 'linkedin') return openUrl(d.person.linkedin, t);
        if (k === 'resume') return C.resume.run([], t);
        if (k === 'email') { t.html(`→ <a href="mailto:${esc(d.person.email)}">${esc(d.person.email)}</a>`); try { location.href = `mailto:${d.person.email}`; } catch (e) { /* ignore */ } return; }
        t.print(`open: nothing called "${args[0]}". try: open github`, 't-err');
      },
    },
    ls: {
      desc: 'list files',
      usage: ' [dir]',
      complete: () => [...DIRS.map((x) => `${x}/`), '-la'],
      run(args, t) {
        const long = args.some((x) => /^-\w*[la]/.test(x));
        const target = resolvePath(args.find((x) => !x.startsWith('-')) || '.', cwd);
        let entries;
        if (target === '') entries = [...ROOT_FILES.map((n) => ({ n, f: n })), ...DIRS.map((n) => ({ n: `${n}/`, dir: true }))];
        else if (DIRS.includes(target)) entries = Object.keys(FILES).filter((f) => f.startsWith(`${target}/`)).map((f) => ({ n: f.slice(target.length + 1), f }));
        else if (target in FILES) entries = [{ n: target.split('/').pop(), f: target }];
        else return t.print(`ls: ${args.find((x) => !x.startsWith('-'))}: no such file or directory`, 't-err');
        if (long) {
          if (target === '') entries.unshift({ n: '.oncall', hidden: true });
          t.pre(entries.map((e) => {
            const size = e.dir ? 4096 : e.hidden ? 42 : e.f === 'resume.pdf' ? 82246 : e.f === 'logs/oncall.log' ? 1337 : (FILES[e.f] || '').length;
            return `${e.dir ? 'drwxr-xr-x' : '-rw-r--r--'}  ${USER}  ${String(size).padStart(6)}  ${e.n}`;
          }).join('\n'));
          return;
        }
        t.html(`<div class="t-cols">${entries.map((e) => `<span class="${e.dir ? 't-dir' : 't-file'}">${esc(e.n)}</span>`).join('')}</div>`);
      },
    },
    cd: {
      desc: 'change directory',
      usage: ' <dir>',
      complete: () => [...DIRS.map((x) => `${x}/`), '..', '~'],
      run(args, t) {
        const p = resolvePath(args[0] || '~', cwd);
        if (p === '' || DIRS.includes(p)) { cwd = p; setPrompt(); }
        else if (p in FILES) t.print(`cd: not a directory: ${args[0]}`, 't-err');
        else t.print(`cd: no such directory: ${args[0]}`, 't-err');
      },
    },
    pwd: { desc: 'where am I', run: (a, t) => t.print(cwd ? `${HOME}/${cwd}` : HOME) },
    cat: {
      desc: 'read a file',
      usage: ' <file>',
      complete: () => [...ROOT_FILES, ...Object.keys(FILES).filter((f) => f.includes('/'))],
      async run(args, t) {
        if (!args[0]) return t.print('cat: which file? try: cat about.txt', 't-err');
        const p = resolvePath(args[0], cwd);
        if (p === 'resume.pdf') {
          t.print('cat: resume.pdf: binary file (it is a PDF). type resume to open it.', 't-err');
          return;
        }
        if (p === 'logs/oncall.log') return C.journalctl.run([], t);
        if (p === '.oncall') return t.print('# pod-01 was here. the containers are fine.', 't-dim');
        if (DIRS.includes(p) || p === '') return t.print(`cat: ${args[0]}: is a directory`, 't-err');
        if (FILES[p]) return t.pre(FILES[p]);
        t.print(`cat: ${args[0]}: no such file. try: ls`, 't-err');
      },
    },
    date: {
      desc: 'Pune and UTC, right now',
      run(a, t) {
        const now = new Date();
        t.html(`<span class="t-key">${pad('Pune', 7)}</span>${esc(longDate(TZ, now))}`);
        t.html(`<span class="t-key">${pad('UTC', 7)}</span>${esc(longDate('UTC', now))}`);
        t.print('Pune runs 5h30m ahead of UTC. the servers keep UTC.', 't-dim');
      },
    },
    uptime: {
      desc: 'how long this tab has been up',
      run(a, t) {
        const now = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());
        t.print(` ${now} up ${sessionAge().long},  1 user,  load average: 0.08, 0.04, 0.01`);
        t.print('(this tab. pod-01 keeps its own hours.)', 't-dim');
      },
    },
    docker: {
      desc: 'Orbit Learn containers',
      usage: ' ps',
      complete: () => ['ps', 'ps -a', 'compose ps'],
      run(args, t) {
        const sub = args.filter((x) => x !== 'compose' && x !== '-a').join(' ');
        if (sub !== 'ps') return t.print('docker: this box only knows `docker ps`.', 't-err');
        const ol = d.projects.find((x) => x.id === 'orbitlearn');
        if (!ol) return t.print('docker: no containers.', 't-dim');
        const age = sessionAge();
        const rows = ol.services.map((s) => {
          return [hex(s.name), s.name, `Up ${age.short}`];
        });
        // Kept to three columns so the table fits the narrow tty window.
        const head = ['CONTAINER ID', 'NAME', 'STATUS'];
        const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)) + 2);
        const line = (r) => r.map((c, i) => (i === r.length - 1 ? c : c.padEnd(w[i]))).join('');
        t.pre([line(head), ...rows.map(line)].join('\n'), 't-scroll');
        t.print(`all ${ol.services.length} up. ${ol.note}`, 't-dim');
        t.print(`core-api: ${ol.services.find((s) => s.name === 'core-api')?.kind || 'Spring Boot'} · web: React · quiz/notify/analytics: ASP.NET Core`, 't-dim');
      },
    },
    kubectl: {
      desc: 'pods, kind of',
      usage: ' get pods',
      complete: () => ['get pods'],
      run(args, t) {
        if (args[0] !== 'get' || !/^(pods?|po)$/.test(args[1] || '')) return t.print('kubectl: try `kubectl get pods`', 't-err');
        const ol = d.projects.find((x) => x.id === 'orbitlearn');
        const age = sessionAge().short;
        const rows = [...(ol ? ol.services : []).map((s) => [`${s.name}-${hex(s.name + 'rs', 5)}-${hex(s.name + 'pod', 5)}`, '1/1', 'Running', '0', age]), ['pod-01', '1/1', 'Running', '0', '∞']];
        const head = ['NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE'];
        const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)) + 3);
        const line = (r) => r.map((c, i) => (i === r.length - 1 ? c : c.padEnd(w[i]))).join('');
        t.pre([line(head), ...rows.map(line)].join('\n'), 't-scroll');
        t.print('(simulated. Orbit Learn ships with Docker Compose + Jenkins. pod-01 is real, ask it.)', 't-dim');
      },
    },
    systemctl: {
      desc: 'service status',
      usage: ' status',
      complete: () => ['status', 'status oncall'],
      run(args, t) {
        if (args[0] !== 'status') return t.print('systemctl: try `systemctl status`', 't-err');
        const e = d.experience;
        t.html(`<span class="t-ok">●</span> oncall.service - ${esc(d.person.name)} · ${esc(d.person.role)}`);
        t.pre([
          '     Loaded: loaded (/etc/systemd/system/oncall.service; enabled)',
          `     Active: active (running) since ${e.when.split(' – ')[0]}`,
          '       Docs: man abhinay · ' + d.person.github.replace(/^https?:\/\//, ''),
          '   Main PID: 1 (abhinay)',
          '     CGroup: /pune.slice/oncall.service',
          '             ├─ spring-boot (java 17)',
          '             ├─ asp.net core',
          '             ├─ fastapi (python)',
          '             ├─ react',
          '             └─ docker · kubernetes · jenkins · aws',
          '',
          ...d.timeline.filter((x) => /Engineer|PG-DAC/.test(x.title)).flatMap((x) => [
            `${pad(x.when, 9)}abhinay[1]: started ${x.title} @ ${x.org} (${x.place})`,
            ...(x.end ? [`${pad(x.end, 9)}abhinay[1]: ${x.title} wrapped up`] : []),
          ]),
          `${pad('now', 9)}abhinay[1]: ${d.now.rows.find((r) => r[0] === 'Open to')?.[1] || 'listening.'}`,
        ].join('\n'));
      },
    },
    journalctl: {
      desc: 'replay a night on call',
      async run(args, t) {
        const L = [
          ['02:14:07', 'WARN', 'payments', 'online transaction failed, user retrying'],
          ['02:14:09', 'INFO', 'abhinay', 'reading the logs…'],
          ['02:14:31', 'INFO', 'abhinay', 'traced the failed transaction back to its cause'],
          ['02:15:02', 'WARN', 'auth', 'login failures climbing'],
          ['02:15:10', 'INFO', 'abhinay', 'checking background services… one is down'],
          ['02:15:14', 'OK', 'auth', 'service back up, logins recovered'],
          ['06:00:00', 'CRON', 'report-transfer.sh', 'reports copied between servers'],
          ['06:05:00', 'CRON', 'healthcheck.sh', 'disk ok · memory ok · load ok'],
          ['09:00:00', 'INFO', 'reports', 'payment success/failure report generated'],
          ['09:00:01', 'INFO', 'pod-01', 'all quiet. the containers are up.'],
        ];
        t.print('-- replaying a typical night on call (dramatised, no real data) --', 't-dim');
        for (const [ts, lvl, who, msg] of L) {
          await t.idle();
          if (t.signal.cancelled) return;
          await t.sleep(220);
          if (t.signal.cancelled) return;
          const cls = lvl === 'WARN' ? 't-key' : lvl === 'OK' ? 't-ok' : lvl === 'CRON' ? 't-cmd' : 't-dim';
          t.html(`<span class="t-dim">${ts}</span> <span class="${cls}">${esc(pad(lvl, 5))}</span>${esc(who)}: ${esc(msg)}`);
          ctx.sound && ctx.sound.play('key');
        }
        await t.idle();
        t.print('-- end of replay. the real version: experience --', 't-dim');
      },
    },
    tail: {
      desc: 'follow the logs',
      usage: ' -f logs',
      complete: () => ['-f logs', '-f logs/oncall.log'],
      run(args, t) {
        const target = args.filter((x) => !x.startsWith('-'))[0] || '';
        if (/^(logs|logs\/oncall\.log|oncall\.log)$/.test(resolvePath(target, cwd)) || /logs/.test(target)) return C.journalctl.run([], t);
        t.print('tail: try `tail -f logs`', 't-err');
      },
    },
    ping: {
      desc: 'is anyone there?',
      usage: ' [host]',
      async run(args, t) {
        const host = args[0] || USER;
        t.print(`PING ${host} (pune.in): 56 data bytes`);
        for (let i = 0; i < 3; i++) {
          await t.idle();
          await t.sleep(420);
          if (t.signal.cancelled) return;
          t.print(`64 bytes from pune: icmp_seq=${i} ttl=64 time=${(0.3 + ((i * 7) % 5) / 10).toFixed(2)} ms`);
        }
        await t.idle();
        t.print(`--- ${host} ping statistics ---`);
        t.print('3 packets transmitted, 3 received, 0.0% packet loss');
        t.html(`<span class="t-dim">for a human reply:</span> <a href="mailto:${esc(d.person.email)}">${esc(d.person.email)}</a>`);
      },
    },
    neofetch: {
      desc: 'system info',
      run(a, t) {
        const who = `${USER}@${HOST}`;
        const info = [
          ['OS', 'OnCallOS 1.5 (pod-01)'],
          ['Host', d.person.place],
          ['Role', d.person.role],
          ['Experience', d.about.facts.find((f) => f[0] === 'Experience')?.[1] || ''],
          ['Last role', `${d.experience.role}, ${d.experience.company.replace(/ Pvt\. Ltd$/, '')}`],
          ['Schooling', d.about.facts.find((f) => f[0] === 'Schooling')?.[1] || ''],
          ['Builds with', 'Java/Spring Boot · Python · React'],
          ['Ships with', 'Docker · Kubernetes · Jenkins · AWS'],
          ...(labItems.length ? [['Agents', `${labItems.map((x) => x.name).join(' · ')} (type lab)`]] : []),
          ['Shell', 'bash, shell scripts, crontab'],
          ['Uptime', `${sessionAge().long} (this tab)`],
          ['Theme', 'night, desk lamp on'],
        ];
        const lines = [
          `<span class="t-hi">${esc(who)}</span>`,
          `<span class="t-dim">${'-'.repeat(who.length)}</span>`,
          ...info.map(([k, v]) => `<span class="t-key">${esc(k)}</span>: ${esc(v)}`),
          '',
          `<span class="t-swatches">${['bg2', 'ink3', 'ink2', 'ink', 'accent', 'neon', 'screen'].map((s) => `<i class="sw sw-${s}"></i>`).join('')}</span>`,
        ];
        t.html(`<div class="term-fetch"><pre class="t-art" aria-hidden="true">${esc(ART.join('\n'))}</pre><div class="t-info">${lines.map((l) => `<p>${l || '&nbsp;'}</p>`).join('')}</div></div>`);
      },
    },
    lamp: toggleCmd('lamp', 'lamp', ['on', 'off'], (on) => (on ? 'lamp on. back to work.' : 'lamp off. go back to the room and look up.'), (r, on) => r.setLamp && r.setLamp(on)),
    lights: toggleCmd('lights', 'lights', ['on', 'off'], (on) => (on ? 'lights on. pod-01 approves.' : 'lights off. just the lamp and the screens now.'), (r, on) => r.setLights && r.setLights(on)),
    neon: toggleCmd('neon', 'neon', ['on', 'off'], (on) => (on ? 'neon on. there he is.' : 'neon off. the sign was the best part.'), (r, on) => r.setNeon && r.setNeon(on)),
    fan: {
      desc: "don't.",
      usage: ' knock',
      complete: () => ['knock'],
      run(args, t) {
        const r = room();
        if (!r) return roomAsleep(t);
        if (args[0] && args[0] !== 'knock') return t.print('fan: the only option is knock.', 't-err');
        try { r.knockFan && r.knockFan(); } catch (e) { /* ignore */ }
        t.print('thunk. pod-01 has been notified.');
      },
    },
    'pod-01': {
      desc: 'make the robot say something',
      usage: ' <text>',
      run(args, t) {
        const text = args.join(' ').trim().slice(0, 80);
        if (!text) return t.print('pod-01: say what?', 't-err');
        const r = room();
        if (!r || typeof r.say !== 'function') return t.print('pod-01 is asleep in page mode. type room to wake it.', 't-dim');
        try { r.say(text, 3600); } catch (e) { /* ignore */ }
        t.print(`pod-01: "${text}"`, 't-dim');
      },
    },
    sound: {
      desc: 'sound on|off',
      usage: ' [on|off]',
      complete: () => ['on', 'off'],
      run(args, t) {
        const s = ctx.sound;
        if (!s || !s.supported) return t.print('sound: this browser has no WebAudio.', 't-err');
        const next = !args[0] ? !s.enabled : args[0] === 'on' ? true : args[0] === 'off' ? false : null;
        if (next === null) return t.print('sound: try on or off', 't-err');
        if (next === s.enabled) return t.print(`sound: already ${next ? 'on' : 'off'}.`, 't-dim');
        ctx.setSound(next);
        t.print(next ? 'sound on. all synthesized, nothing downloaded.' : 'sound off.');
      },
    },
    page: {
      desc: 'read everything as a page',
      async run(a, t) {
        t.print('switching to the page…', 't-dim');
        await t.idle();
        await t.sleep(220);
        ctx.setMode('page');
      },
    },
    room: {
      desc: 'back to the room',
      async run(a, t) {
        t.print('bye.', 't-dim');
        await t.idle();
        await t.sleep(180);
        if (ctx.isPage()) ctx.setMode('3d');
        else ctx.closeTerminal();
      },
    },
    exit: {
      desc: 'close the terminal',
      async run(a, t) {
        t.print('logout', 't-dim');
        await t.idle();
        await t.sleep(160);
        ctx.closeTerminal();
      },
    },
    theme: { desc: 'change the theme', run: (a, t) => t.print('there is only night. the desk lamp is the light theme.') },
    clear: { desc: 'clear the screen', run: (a, t) => t.clear() },
    history: {
      desc: 'what you typed',
      run(a, t) {
        if (!hist.length) return t.print('nothing yet.', 't-dim');
        t.pre(hist.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n'));
      },
    },
    echo: { desc: 'say it back', usage: ' <text>', run: (a, t) => t.print(a.join(' ')) },
    uname: {
      desc: 'system info',
      usage: ' [-a]',
      complete: () => ['-a'],
      run(args, t) {
        t.print(args.includes('-a') ? `OnCallOS ${HOST} 1.5.0-pune #1 SMP ${new Date().getFullYear()} x86_pencil GNU/Linux` : 'OnCallOS');
      },
    },
    sudo: {
      desc: 'you know what to do',
      usage: ' <cmd>',
      complete: () => ['hire abhinay'],
      async run(args, t) {
        const cmd = args.join(' ').trim().toLowerCase();
        if (!/^hire\s+abhinay\b/.test(cmd)) {
          if (!cmd) return t.print('usage: sudo <cmd>. one of them is special.', 't-err');
          return t.print(`nice try. ${USER} is not letting you ${cmd.split(' ')[0]} as root. this incident will be reported to pod-01.`, 't-err');
        }
        const pw = t.print('[sudo] password for recruiter: ');
        await t.idle();
        for (let i = 0; i < 8; i++) {
          await t.sleep(70);
          if (t.signal.cancelled) return;
          pw.textContent += '*';
        }
        await t.sleep(200);
        if (t.signal.cancelled) return;
        t.print('access granted.', 't-ok');
        ctx.sound && ctx.sound.play('success');
        t.pre(['   \\o/    offer.exe running', '    |     pod-01 is doing a little dance', '   / \\    the containers are cheering'].join('\n'), 't-key');
        const subject = `Hiring: ${d.person.name} (${d.person.role})`;
        const href = `mailto:${d.person.email}?subject=${encodeURIComponent(subject)}`;
        await t.idle();
        await t.sleep(240);
        if (t.signal.cancelled) return;
        t.print(`drafting an email to ${d.person.email}…`);
        t.html(`→ <a class="t-hi" href="${esc(href)}">mailto:${esc(d.person.email)}</a> <span class="t-dim">(if your mail app didn't open, click that)</span>`);
        const r = room();
        if (r) {
          try { r.say && r.say('Finally. Let\'s talk.', 4000); } catch (e) { /* ignore */ }
          if (state.neon && r.setNeon) [120, 90, 160, 80].reduce((acc, ms, i) => { acc += ms; setTimeout(() => { try { r.setNeon(i % 2 === 1); } catch (e) { /* ignore */ } }, acc); return acc; }, 0);
        }
        await t.sleep(200);
        try { location.href = href; } catch (e) { /* ignore */ }
      },
    },
    // hidden extras
    rm: { hidden: true, run: (a, t) => t.print(a.join(' ').includes('-rf') ? 'nice try.' : 'rm: read-only file system. like a pencil drawing.', 't-err') },
    vim: { hidden: true, run: (a, t) => t.print('this terminal only does one-liners. you are free. no :q needed.', 't-dim') },
    hello: { hidden: true, run: (a, t) => t.print("hi. try 'help'.") },
    hire: { hidden: true, run: (a, t) => t.print("almost. it's sudo hire abhinay.", 't-dim') },
    coffee: { hidden: true, run: (a, t) => t.print('chai, actually. the mug by the keyboard is always full.') },
    ssh: { hidden: true, run: (a, t) => t.print('ssh: you are already on the only box that matters.', 't-dim') },
    man: { hidden: true, run: (a, t) => C.help.run([], t) },
  };
  C.say = { ...C['pod-01'], desc: 'alias for pod-01', hidden: true };
  C.hi = C.hey = C.hello;
  C.vi = C.nano = C.emacs = C.vim;
  C.cv = { ...C.resume, hidden: true };
  C.logs = { ...C.journalctl, hidden: true };
  C.ll = { hidden: true, run: (a, t) => C.ls.run(['-la', ...a], t) };
  C.school = { ...C.education, hidden: true };
  C['automation-hub'] = { ...C.n8n, hidden: true };
  C.n8nhub = { ...C.n8n, hidden: true };
  C.demos = { ...C.lab, hidden: true };
  for (const x of buildItems) if (!C[x.id]) C[x.id] = { hidden: true, run: (a, t) => itemCmd(x.id, t) };

  function itemCmd(id, t) {
    const x = labItems.find((i) => i.id === id) || buildItems.find((i) => i.id === id);
    if (!x) return t.print(`${id}: not found`, 't-err');
    const inLab = labItems.includes(x);
    t.html(`<span class="t-hi">${esc(x.name)}</span> <span class="t-dim">· ${esc(x.tag)}${inLab ? ' · in the lab' : ' · on the corkboard'}</span>`);
    t.pre(wrap(x.text));
    t.html(`<span class="t-key">stack</span>  ${esc(x.stack.join(' · '))}`);
    const href = x.repo || x.url;
    const parts = [link(href, href.replace(/^https?:\/\/(www\.)?/, ''))];
    if (inLab && x.demo) parts.push(`<button type="button" class="t-try">play ${esc(cmdFor(x.id))}</button>`);
    parts.push(openSectionLink(inLab ? 'lab' : 'projects', inLab ? 'open lab' : 'open projects'));
    t.html(parts.join(' <span class="t-dim">·</span> '));
    if (inLab && x.demo) t.print(`clip: ${x.demo.caption}`, 't-dim');
  }

  function projectCmd(id, t) {
    const p = d.projects.find((x) => x.id === id);
    if (!p) return t.print(`${id}: not found`, 't-err');
    t.html(`<span class="t-hi">${esc(p.name)}</span> <span class="t-dim">· ${esc(p.sub)} · ${esc(p.duration)}</span>`);
    t.pre(FILES[`projects/${id}.md`].split('\n').slice(2).join('\n'));
    t.html(`${link(p.repo, p.repoLabel)} <span class="t-dim">·</span> ${openSectionLink(id)}`);
  }

  function openUrl(url, t) {
    let ok = false;
    try { ok = !!window.open(url, '_blank', 'noopener'); } catch (e) { /* ignore */ }
    t.html(`→ ${link(url, url.replace(/^https?:\/\/(www\.)?/, ''))}${ok ? '' : ' <span class="t-dim">(click it, the popup was blocked)</span>'}`);
  }

  const visible = () => Object.keys(C).filter((k) => !C[k].hidden);

  const tokenize = (s) => (s.match(/"[^"]*"|'[^']*'|\S+/g) || ['']).map((x) => x.replace(/^["']|["']$/g, ''));

  async function run(line) {
    line = String(line ?? '').trim();
    if (running) { running.cancelled = true; running = null; }
    echo(line);
    if (!line) return;
    if (hist[hist.length - 1] !== line) hist.push(line);
    hist = hist.slice(-80);
    hi = hist.length;
    draft = '';
    try { sessionStorage.setItem(HIST_KEY, JSON.stringify(hist)); } catch (e) { /* ignore */ }
    const [first, ...args] = tokenize(line);
    const name = first.toLowerCase();
    const cmd = C[name];
    const signal = { cancelled: false };
    running = signal;
    const t = api(signal);
    try {
      if (cmd) await cmd.run(args, t);
      else if (sec(name)) { t.print(`opening ${name}…`, 't-dim'); await t.idle(); await t.sleep(250); ctx.go(name); }
      else {
        const cands = [...visible(), ...d.sections.map((s) => s.id)];
        let best = null, bestD = 3;
        for (const c of cands) { const dd = levenshtein(name, c); if (dd < bestD) { bestD = dd; best = c; } }
        ctx.sound && ctx.sound.play('error');
        if (best && bestD <= (name.length <= 4 ? 1 : 2)) t.html(`<span class="t-err">command not found: ${esc(first)}.</span> <span class="t-dim">did you mean</span> <button type="button" class="t-try">${esc(best)}</button><span class="t-dim">?</span>`);
        else t.print(`command not found: ${first}. try 'help'`, 't-err');
      }
    } catch (e) {
      console.warn('[terminal]', e);
      t.print(`${name}: something broke. pod-01 is looking into it.`, 't-err');
    }
    if (running === signal) running = null;
    toBottom();
  }

  // ── completion ──
  const common = (list) => list.reduce((a, b) => { let i = 0; while (i < a.length && i < b.length && a[i].toLowerCase() === b[i].toLowerCase()) i++; return a.slice(0, i); });

  function complete() {
    const v = input.value;
    const caret = input.selectionStart ?? v.length;
    const before = v.slice(0, caret);
    const parts = before.split(/\s+/);
    const word = parts[parts.length - 1];
    let pool;
    if (parts.length <= 1) pool = Object.keys(C).filter((k) => !C[k].hidden || word.length >= 2);
    else {
      const c = C[parts[0].toLowerCase()];
      // multi-word completions (e.g. "get pods", "hire abhinay", "-f logs")
      const opts = c && c.complete ? c.complete() : [];
      const argStr = parts.slice(1).join(' ');
      const multi = opts.filter((o) => o.includes(' ') && o.startsWith(argStr) && o !== argStr);
      if (multi.length === 1) { set(`${parts[0]} ${multi[0]}` + v.slice(caret)); return; }
      pool = opts.map((o) => o.split(' ')[parts.length - 2]).filter(Boolean);
    }
    const matches = [...new Set(pool)].filter((x) => x.toLowerCase().startsWith(word.toLowerCase()));
    if (!matches.length) { bell(); return; }
    if (matches.length === 1) {
      const m = matches[0] + (matches[0].endsWith('/') ? '' : ' ');
      set(before.slice(0, before.length - word.length) + m + v.slice(caret));
      return;
    }
    const pre = common(matches);
    if (pre.length > word.length) set(before.slice(0, before.length - word.length) + pre + v.slice(caret));
    else {
      echo(v);
      api({}).html(`<div class="t-cols">${matches.map((m) => `<span>${esc(m)}</span>`).join('')}</div>`);
    }
  }

  function set(v) { input.value = v; input.setSelectionRange(v.length, v.length); paint(); }
  function bell() { el.classList.remove('is-bell'); void el.offsetWidth; el.classList.add('is-bell'); ctx.sound && ctx.sound.play('error'); }
  function paint() {
    const v = input.value;
    const c = input.selectionStart ?? v.length;
    const ch = v[c] ?? ' ';
    mirror.innerHTML = `${esc(v.slice(0, c))}<span class="term-cursor">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>${esc(v.slice(c + 1))}`;
  }
  ['input', 'keyup', 'click', 'select', 'focus'].forEach((ev) => input.addEventListener(ev, paint));
  input.addEventListener('focus', () => el.classList.add('is-focused'));
  input.addEventListener('blur', () => el.classList.remove('is-focused'));

  input.addEventListener('keydown', (e) => {
    if (queue.length && !e.metaKey && e.key !== 'Shift') flush();
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); complete(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (hi === hist.length) draft = input.value; if (hi > 0) { hi--; set(hist[hi]); } return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); if (hi < hist.length) { hi++; set(hi === hist.length ? draft : hist[hi]); } return; }
    if (e.ctrlKey && !e.metaKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); flush(); out.innerHTML = ''; return; }
    if (e.ctrlKey && !e.metaKey && (e.key === 'c' || e.key === 'C')) {
      if (input.selectionStart !== input.selectionEnd) return;
      e.preventDefault();
      if (running) { running.cancelled = true; running = null; }
      flush();
      echo(`${input.value}^C`);
      set('');
      return;
    }
    if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); set(''); return; }
    if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter') ctx.sound && ctx.sound.play('key');
    requestAnimationFrame(paint);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value;
    set('');
    run(v);
  });

  el.addEventListener('pointerup', (e) => {
    if (queue.length) flush();
    if (e.target.closest('a, button')) return;
    if (String(window.getSelection ? window.getSelection() : '')) return;
    input.focus({ preventScroll: true });
  });
  out.addEventListener('click', (e) => {
    const b = e.target.closest('.t-try');
    if (b) { run(b.textContent); input.focus({ preventScroll: true }); }
  });

  // MOTD
  const motd = api({});
  motd.print(`OnCallOS 1.5 · tty1 · ${d.person.mascotLine}`, 't-dim');
  motd.print("Type 'help' to see what I can do.", 't-dim');
  motd.html('<span class="t-dim">try</span> <button type="button" class="t-try">whoami</button> <button type="button" class="t-try">lab</button> <button type="button" class="t-try">docker ps</button> <button type="button" class="t-try">neofetch</button> <button type="button" class="t-try">sudo hire abhinay</button>');
  paint();

  return {
    el,
    run,
    focus() { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } paint(); },
    get input() { return input; },
    get value() { return input.value; },
    clearInput() { set(''); },
    destroy() { el.remove(); },
  };
}
