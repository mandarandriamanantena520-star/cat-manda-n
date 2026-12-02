// Messagerie CAT V5.5 : interface Gmail, synchronisation des e-mails internes et réponses Gmail externes,
// moteur inchangé : chaque message part par e-mail (Supabase Edge Function « send-mail » / Gmail), accusés de lecture entre Chefs,
// suppression (pour moi / pour tout le monde), pièces jointes DPR / PPS.
document.addEventListener('DOMContentLoaded', () => {
  const db = window.CATdb, page = document.getElementById('page-messages');
  if (!db || !page || !db.messages || !db.lus) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const me = () => (window.CATme && window.CATme.id) || '';
  const myMail = () => String((window.CATme && window.CATme.email) || '').toLowerCase();
  const myName = () => (LS('catProf', {}) || {}).nom || myMail() || 'Moi';
  const isChef = () => document.body.dataset.role === 'chef';
  const RE = /^[A-Za-z0-9._%+'\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$/;
  const FAKE = /@(example|exemple|test|tests|domain|fake|faux|nomail|localhost)\.[a-z.]+$|\.(invalid|local|test|example|localhost)$/i;
  const uid8 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const p2 = n => String(n).padStart(2, '0');
  const hhmm = t => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const dmy = t => { const d = new Date(t); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1); };
  const when = t => new Date(t).toDateString() === new Date().toDateString() ? hhmm(t) : (Date.now() - t < 6 * 864e5 ? ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][new Date(t).getDay()] : dmy(t) + '/' + String(new Date(t).getFullYear()).slice(2));
  const full = t => dmy(t) + '/' + new Date(t).getFullYear() + ' à ' + hhmm(t);
  const dayLbl = t => { const d = new Date(t), n = new Date(); if (d.toDateString() === n.toDateString()) return "Aujourd'hui"; n.setDate(n.getDate() - 1); if (d.toDateString() === n.toDateString()) return 'Hier'; return dmy(t) + '/' + d.getFullYear(); };
  const S = (d, z = 22, extra = '') => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const IC = {
    back: S('<path d="M19 12H5M12 19l-7-7 7-7"/>'),
    clip: S('<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>'),
    send: S('<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>', 22),
    x: S('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 16),
    xl: S('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 24),
    trash: S('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
    plus: S('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 26),
    users: S('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
    ok: S('<polyline points="20 6 9 17 4 12"/>', 18),
    t1: S('<polyline points="20 6 9 17 4 12"/>', 15),
    t2: S('<polyline points="22 6 11 17 6 12"/><polyline points="17 6 6 17 1 12"/>', 16),
    clock: S('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>', 14),
    img: S('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>', 22),
    cam: S('<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>', 22),
    doc: S('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>', 22),
    rep: S('<path d="M9 17H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4l-3 4z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="13" y2="12"/>', 22),
    dl: S('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>', 20),
    info: S('<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>', 22),
    search: S('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>', 18),
    chat: S('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', 54)
  };

  const MAXF = 10, MAXONE = 8 * 1048576, MAXT = 8 * 1048576;   // 10 fichiers max, 8 Mo par fichier, 8 Mo par message
  const AUTO = /^(Message de |Message CAT)/i;
  let msgs = [], reads = [], people = LS('catPeople', []), peopleErr = '', built = false, loaded = false, q = '';
  let chat = null;                       // { key, people:[emails] } conversation ouverte
  let P = { files: [], att: null, subject: '', cc: [], bcc: [] };   // pièces jointes en attente d'envoi
  let sel = new Set();
  const hideKey = () => 'catMsgHide:' + me();
  const hidden = () => new Set(LS(hideKey(), []));
  const hideAdd = ids => { const h = hidden(); ids.forEach(i => h.add(i)); localStorage.setItem(hideKey(), JSON.stringify([...h])); };
  const rcpts = m => [...new Set([].concat(m.to ? String(m.to).split(',') : [], m.cc || [], m.bcc || []).map(x => String(x).trim().toLowerCase()).filter(Boolean))];
  const isRead = mid => reads.some(r => r.mid === mid && r.uid === me());
  const mails = () => msgs.filter(m => m.kind === 'mail' && m.mid && !hidden().has(m.mid) && (m.uid === me() || rcpts(m).includes(myMail())));
  const inbox = () => mails().filter(m => m.uid !== me()).sort((a, b) => b.ts - a.ts);
  const unread = () => inbox().filter(m => !isRead(m.mid)).length;
  const keyOf = l => [...l].sort().join('|');
  const partners = m => {   // les AUTRES personnes de la conversation
    const vis = [...String(m.to || '').split(','), ...(m.cc || [])].map(x => String(x).trim().toLowerCase()).filter(Boolean);
    const l = m.uid === me() ? vis : [String(m.from || '').toLowerCase(), ...vis];
    const r = [...new Set(l.filter(x => x && x !== myMail()))];
    return r.length ? r : [myMail()];
  };
  function convs() {
    const map = new Map();
    mails().forEach(m => { const p = partners(m), k = keyOf(p); if (!map.has(k)) map.set(k, { key: k, people: p, msgs: [] }); map.get(k).msgs.push(m); });
    map.forEach(c => { c.msgs.sort((a, b) => a.ts - b.ts); c.last = c.msgs[c.msgs.length - 1]; c.un = c.msgs.filter(m => m.uid !== me() && !isRead(m.mid)).length; });
    return [...map.values()].sort((a, b) => b.last.ts - a.last.ts);
  }
  const personOf = e => people.find(p => String(p.email).toLowerCase() === e);
  const nameOf = e => { const p = personOf(e); return (p && p.nom) || (e === myMail() ? 'Moi' : e); };
  const titleOf = list => list.map(nameOf).join(', ');
  const avOf = o => (window.CATavatarOf && window.CATavatarOf(o)) || '';
  const avSt = im => im ? ` style="background-image:url(${im});background-size:cover;background-position:center;color:transparent"` : '';
  function avatar(list, cls = '') {
    if (list.length > 1) return `<span class="wa-av grp ${cls}">${IC.users}</span>`;
    const e = list[0], p = personOf(e) || { email: e }, im = avOf(p);
    return `<span class="wa-av ${cls}"${avSt(im)}>${im ? '' : esc(String(nameOf(e)).trim().slice(0, 1).toUpperCase())}</span>`;
  }

  async function load() { msgs = await db.messages.toArray(); reads = await db.lus.toArray(); loaded = true; }
  async function loadPeople() {
    peopleErr = '';
    try {
      const r = await window.CATsb.from('profiles').select('id,nom,email,role,approved');
      if (r.error) peopleErr = r.error.message || 'Annuaire indisponible.';
      else if (r.data) {
        people = r.data.filter(p => p.approved && p.email && RE.test(String(p.email).trim()) && !FAKE.test(String(p.email).trim()))
          .map(p => ({ ...p, email: String(p.email).trim().toLowerCase() }))
          .sort((a, b) => (+(b.role === 'chef') - +(a.role === 'chef')) || String(a.nom || a.email).localeCompare(String(b.nom || b.email)));
        localStorage.setItem('catPeople', JSON.stringify(people)); localStorage.removeItem('catPeopleChef');
      }
    } catch (e) { peopleErr = 'Pas de réseau : annuaire non actualisé.'; }
  }
  function toast(t) {
    let d = $('mlToast'); if (!d) { d = document.createElement('div'); d.id = 'mlToast'; document.body.appendChild(d); }
    d.textContent = t; d.classList.add('on'); clearTimeout(d._t); d._t = setTimeout(() => d.classList.remove('on'), 2600);
  }
  function beep() {
    try { const ac = new (window.AudioContext || window.webkitAudioContext)(), t = ac.currentTime;
      [[880, 0], [1175, 0.14]].forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2); o.start(t + d); o.stop(t + d + 0.22); });
    } catch (e) {}
  }
  const fsize = n => n < 1024 ? n + ' o' : n < 1048576 ? Math.round(n / 1024) + ' Ko' : (n / 1048576).toFixed(1) + ' Mo';
  const isImg = f => /^image\//i.test(f.type || '') && !/svg/i.test(f.type);
  const ext = f => (String(f.name || '').split('.').pop() || 'FILE').slice(0, 4).toUpperCase();
  const durl = f => 'data:' + (f.type || 'application/octet-stream') + ';base64,' + f.data;
  const linkify = t => t.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');

  // ====================== LISTE DES CONVERSATIONS ======================
  function preview(m) {
    const fs = m.files || [], mine = m.uid === me() ? 'Vous : ' : '';
    const t = String(m.text || '').replace(/\s+/g, ' ').trim();
    let ic = '';
    if (fs.length) ic = (fs.every(isImg) ? IC.img.replace(/width="22" height="22"/, 'width="15" height="15"') : IC.doc.replace(/width="22" height="22"/, 'width="15" height="15"')) + ' ';
    else if (m.att) ic = IC.doc.replace(/width="22" height="22"/, 'width="15" height="15"') + ' ';
    const lab = t || (fs.length ? (fs.length === 1 ? fs[0].name : fs.length + (fs.every(isImg) ? ' photos' : ' fichiers')) : (m.att ? m.att.type + ' ' + m.att.date : (m.subject || '')));
    return mine + ic + esc(lab.slice(0, 80));
  }
  function tickOf(m) {
    if (m.uid !== me()) return '';
    if (m.state === 'failed') return '<i class="wa-tk e">!</i>';
    if (m.state === 'queued' || m.state === 'sending') return `<i class="wa-tk">${IC.clock}</i>`;
    const tracked = rcpts(m).filter(e => e !== myMail() && (personOf(e) || {}).role === 'chef');
    const seen = tracked.length && tracked.every(e => reads.some(r => r.mid === m.mid && r.uid === personOf(e).id));
    return `<i class="wa-tk${seen ? ' b' : ''}">${IC.t2}</i>`;
  }
  function build() {
    if (built) return; built = true;
    page.innerHTML = `<div class="wa-wrap"><div class="wa-head"><b>Messagerie</b><span id="waBadgeTop"></span></div>
      <div class="wa-search">${IC.search}<input id="waQ" type="search" placeholder="Rechercher dans les messages" autocomplete="off"></div>
      <div id="waList" class="wa-list"></div><button type="button" class="wa-fab" id="waNew" aria-label="Nouveau message">${IC.plus}</button></div>`;
    $('waQ').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); render(); });
    $('waNew').addEventListener('click', () => openPicker({}));
    $('waList').addEventListener('click', e => { const r = e.target.closest('[data-k]'); if (!r) return; const c = convs().find(x => x.key === r.dataset.k); if (c) openChat(c.people); });
  }
  function render() {
    if (!isChef()) { built = false; closeChat(); page.innerHTML = '<div class="ml-lock"><h2>Messagerie réservée aux Chefs</h2><p>Les agents de quart n\'ont pas accès à la messagerie.</p></div>'; return; }
    build();
    let list = convs();
    if (q) list = list.filter(c => titleOf(c.people).toLowerCase().includes(q) || c.people.some(e => e.includes(q)) || c.msgs.some(m => String(m.text || '').toLowerCase().includes(q)));
    $('waList').innerHTML = list.length ? list.map(c => `<div class="wa-cv${c.un ? ' un' : ''}" data-k="${esc(c.key)}">${avatar(c.people)}
        <div class="wa-cm"><div class="wa-c1"><b>${esc(titleOf(c.people))}</b><small>${when(c.last.ts)}</small></div>
        <div class="wa-c2"><span class="wa-pv">${tickOf(c.last)}${preview(c.last)}</span>${c.un ? `<em class="wa-bd">${c.un}</em>` : ''}</div></div></div>`).join('')
      : `<div class="wa-empty">${IC.chat}<p>${q ? 'Aucune conversation trouvée.' : 'Aucune conversation pour le moment.'}</p><small>${q ? '' : 'Touchez + pour écrire à un Chef, un agent ou une adresse e-mail.'}</small></div>`;
    const u = unread(), el = $('msgBadge'); if (el) { el.textContent = u; el.style.display = u ? '' : 'none'; }
  }
  async function refresh(sound) {
    const before = inbox().map(m => m.mid), wasLoaded = loaded;
    await load();
    const N = window.CATnotif, s0 = N ? N.since() : 0;
    const fresh = inbox().filter(m => !before.includes(m.mid) && !isRead(m.mid) && (!N || m.ts > s0));
    if (wasLoaded && fresh.length && sound && !(chat && document.visibilityState === 'visible' && fresh.every(m => keyOf(partners(m)) === chat.key))) {
      if (!N) beep();
      else if (fresh.length > 3) N.notify({ kind: 'mail', title: fresh.length + ' nouveaux messages', body: String(fresh[0].text || '').slice(0, 80), tag: 'mail-multi' });
      else fresh.reverse().forEach(m => N.notify({ kind: 'mail', title: 'Nouveau message' + (m.nom || m.from ? ' de ' + (m.nom || m.from) : ''), body: String(m.text || (m.files && m.files.length ? '📎 ' + m.files[0].name : m.subject) || '(sans texte)').slice(0, 100), tag: 'mail' + m.mid }));
    }
    render();
    if (chat) paintChat(true);
  }

  // ====================== SUPPRESSION ======================
  function askDelete(ids) {
    const rows = ids.map(id => msgs.find(m => m.mid === id)).filter(Boolean), mine = rows.length && rows.every(m => m.uid === me());
    const d = document.createElement('div'); d.id = 'mlDlg';
    d.innerHTML = `<div class="dlg"><h3>Supprimer ${rows.length > 1 ? rows.length + ' messages' : 'ce message'} ?</h3>
      <button type="button" data-d="me">Supprimer pour moi</button>
      ${mine ? '<button type="button" data-d="all" class="dng">Supprimer pour tout le monde</button><small>Les chefs ne le verront plus dans l\'application. Un e-mail déjà envoyé ne peut pas être rappelé.</small>' : ''}
      <button type="button" data-d="no" class="ghost">Annuler</button></div>`;
    document.body.appendChild(d);
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-d]'); if (!b && e.target !== d) return; const a = b ? b.dataset.d : 'no'; d.remove();
      if (a === 'no') return;
      if (a === 'me') hideAdd(ids);
      if (a === 'all') {
        for (const m of rows) { await db.messages.delete(m.id); for (const r of reads.filter(x => x.mid === m.mid)) await db.lus.delete(r.id); }
        hideAdd(ids);
      }
      sel.clear(); await load(); render();
      if (chat) { if (!convs().some(c => c.key === chat.key) && !P.files.length) { /* conversation vide : on reste dans le chat vide */ } paintChat(false); }
      toast(a === 'all' ? 'Supprimé pour tout le monde' : 'Message supprimé');
    });
  }

  // ====================== CONVERSATION (type WhatsApp) ======================
  function closeChat() { const v = $('waChat'); if (v) v.remove(); chat = null; sel.clear(); P = { files: [], att: null, subject: '', cc: [], bcc: [] }; }
  const draftKey = () => 'catChatDraft:' + me() + ':' + (chat ? chat.key : '');
  async function openChat(list, pre = {}) {
    closeChat();
    chat = { key: keyOf(list), people: list.slice() };
    P = { files: [], att: pre.att || null, subject: pre.subject || '', cc: [], bcc: [] };
    const v = document.createElement('div'); v.id = 'waChat';
    v.innerHTML = `<div class="wa-ch gmail-head" id="waCh"></div>
      <div class="gm-fields">
        <div class="gm-line"><label for="gmTo">À</label><input id="gmTo" value="${esc(chat.people.join(', '))}" placeholder="destinataire1@exemple.com, destinataire2@exemple.com" autocomplete="email"><button type="button" data-gm="cc">Cc</button><button type="button" data-gm="bcc">Bcc</button></div>
        <div class="gm-line gm-extra" id="gmCcRow" hidden><label for="gmCc">Cc</label><input id="gmCc" placeholder="Adresses e-mail séparées par des virgules"></div>
        <div class="gm-line gm-extra" id="gmBccRow" hidden><label for="gmBcc">Bcc</label><input id="gmBcc" placeholder="Adresses e-mail séparées par des virgules"></div>
        <div class="gm-line"><label for="gmSubject">Objet</label><input id="gmSubject" value="${esc(P.subject || ('Message de ' + myName()))}" placeholder="Objet du message"></div>
      </div>
      <div class="wa-bg" id="waMsgs"></div>
      <div class="wa-comp gmail-compose"><div id="waPend" class="wa-pend hidden"></div><div id="waErr" class="wa-err hidden"></div>
        <div class="gm-body-label">Message</div><div class="wa-cr"><button type="button" class="wa-ib" data-a="clip" aria-label="Joindre">${IC.clip}</button>
          <textarea id="waT" rows="3" placeholder="Rédigez votre message…" autocomplete="off"></textarea>
          <button type="button" class="wa-send" data-a="send" aria-label="Envoyer">${IC.send}</button></div></div>
      <div id="waMenu" class="wa-menu hidden"><button type="button" data-a="gal"><span class="c1">${IC.img}</span>Galerie</button><button type="button" data-a="cam"><span class="c2">${IC.cam}</span>Appareil photo</button><button type="button" data-a="fil"><span class="c3">${IC.doc}</span>Document</button><button type="button" data-a="rep"><span class="c4">${IC.rep}</span>Rapport DPR / PPS</button></div>
      <input type="file" id="waFG" accept="image/*,video/*" multiple hidden><input type="file" id="waFC" accept="image/*" capture="environment" hidden><input type="file" id="waFD" multiple hidden>`;
    document.body.appendChild(v);
    const t = $('waT'); t.value = pre.text ?? (localStorage.getItem(draftKey()) || '');
    const grow = () => { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; };
    t.addEventListener('input', () => { grow(); if (t.value) localStorage.setItem(draftKey(), t.value); else localStorage.removeItem(draftKey()); });
    t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(hover:hover) and (pointer:fine)').matches) { e.preventDefault(); doSend(); } });
    ['waFG', 'waFC', 'waFD'].forEach(id => $(id).addEventListener('change', async e => { const l = [...e.target.files]; e.target.value = ''; await addFiles(l); }));
    v.addEventListener('click', e => {
      const toggle = e.target.closest('[data-gm]');
      if (toggle) { const row = $(toggle.dataset.gm === 'cc' ? 'gmCcRow' : 'gmBccRow'); if (row) { row.hidden = false; $(toggle.dataset.gm === 'cc' ? 'gmCc' : 'gmBcc').focus(); } return; }
      onChatClick(e);
    });
    // appui long = sélection (comme WhatsApp)
    let tm = null, lp = false;
    v.addEventListener('pointerdown', e => { lp = false; const b = e.target.closest('[data-m]'); if (!b || e.target.closest('button,a')) return; clearTimeout(tm); tm = setTimeout(() => { lp = true; toggleSel(b.dataset.m); if (navigator.vibrate) navigator.vibrate(15); }, 450); });
    ['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach(ev => v.addEventListener(ev, () => clearTimeout(tm)));
    v.addEventListener('contextmenu', e => { const b = e.target.closest('[data-m]'); if (b) { e.preventDefault(); toggleSel(b.dataset.m); } });
    v.addEventListener('click', e => { if (lp) { lp = false; e.stopPropagation(); e.preventDefault(); } }, true);
    paintChat(false); paintPend(); grow();
    if (!people.length) loadPeople().then(() => paintChat(true));
    if (pre._type) attach(pre._type, pre._date);   // rapport DPR / PPS joint d'office
    setTimeout(() => { const el = $('waT'); if (el && !pre.noFocus) el.focus(); }, 80);
  }
  function toggleSel(mid) { sel.has(mid) ? sel.delete(mid) : sel.add(mid); paintChat(true); }
  function paintHead() {
    const h = $('waCh'); if (!h || !chat) return;
    if (sel.size) {
      const one = sel.size === 1 ? msgs.find(m => m.mid === [...sel][0]) : null;
      h.innerHTML = `<button type="button" data-a="unsel" aria-label="Annuler">${IC.xl}</button><b>${sel.size}</b><span class="wa-sp"></span>${one && one.uid === me() ? `<button type="button" data-a="info" aria-label="Infos">${IC.info}</button>` : ''}<button type="button" data-a="del" aria-label="Supprimer">${IC.trash}</button>`;
      h.classList.add('sel'); return;
    }
    h.classList.remove('sel');
    h.innerHTML = `<button type="button" data-a="back" aria-label="Retour">${IC.back}</button>${avatar(chat.people, 'sm')}<div class="wa-ht"><b>${esc(titleOf(chat.people))}</b><small>${chat.people.length > 1 ? chat.people.length + ' participants' : esc(chat.people[0])}</small></div>`;
  }
  function filesHtml(m) {
    const fs = m.files || [], im = fs.map((f, i) => [f, i]).filter(([f]) => isImg(f)), ot = fs.map((f, i) => [f, i]).filter(([f]) => !isImg(f));
    let h = '';
    if (im.length) {
      const show = im.slice(0, 4), more = im.length - 4;
      h += `<div class="wa-ig n${Math.min(im.length, 4)}">${show.map(([f, i], k) => `<button type="button" class="wa-im" data-a="img" data-m="${m.mid}" data-i="${i}" style="background-image:url(${durl(f)})" aria-label="${esc(f.name)}">${k === 3 && more > 0 ? `<span>+${more}</span>` : ''}</button>`).join('')}</div>`;
    }
    ot.forEach(([f, i]) => { h += `<button type="button" class="wa-fc" data-a="dl" data-m="${m.mid}" data-i="${i}"><span class="wa-fx">${esc(ext(f))}</span><span class="wa-fn"><b>${esc(f.name)}</b><small>${fsize(f.size || 0)}</small></span><span class="wa-fd">${IC.dl}</span></button>`; });
    if (m.att) h += `<div class="wa-rp"><div class="wa-fc rp"><span class="wa-fx r">${esc(m.att.type)}</span><span class="wa-fn"><b>${esc(m.att.name || (m.att.type + '_MAHANORO_' + m.att.date + '.pdf'))}</b><small>${esc(m.att.type)} · ${esc(m.att.date)}</small></span></div><div class="wa-rb"><button type="button" data-a="open" data-m="${m.mid}">Ouvrir</button><button type="button" data-a="pdf" data-m="${m.mid}">PDF</button><button type="button" data-a="print" data-m="${m.mid}">Imprimer</button></div></div>`;
    return h;
  }
  function bubble(m, grp) {
    const out = m.uid === me(), txt = String(m.text || '');
    const subj = m.subject && !AUTO.test(m.subject) && !/^re:/i.test(m.subject) && m.subject !== (m.att ? m.att.type + ' MAHANORO ' + m.att.date : '') ? `<div class="wa-sj">${esc(m.subject)}</div>` : '';
    const who = !out && grp ? `<div class="wa-wh">${esc(m.nom || nameOf(String(m.from || '').toLowerCase()))}</div>` : '';
    const err = out && m.state === 'failed' ? `<div class="wa-fl">Non envoyé${m.err ? ' : ' + esc(m.err) : ''}<span><button type="button" data-a="retry" data-m="${m.mid}">Réessayer</button><button type="button" data-a="mailto" data-m="${m.mid}">Ouvrir dans ma messagerie</button></span></div>` : '';
    return `<div class="wa-row ${out ? 'out' : 'in'}${sel.has(m.mid) ? ' on' : ''}" data-m="${m.mid}"><div class="wa-b">${who}${subj}${filesHtml(m)}${txt ? `<div class="wa-tx">${linkify(esc(txt)).replace(/\n/g, '<br>')}</div>` : ''}${err}<span class="wa-mt">${hhmm(m.ts)}${tickOf(m)}</span></div></div>`;
  }
  async function markRead() {
    if (!chat) return;
    const c = convs().find(x => x.key === chat.key); if (!c) return;
    const un = c.msgs.filter(m => m.uid !== me() && !isRead(m.mid)); if (!un.length) return;
    for (const m of un) await db.lus.add({ mid: m.mid, uid: me(), nom: myName(), email: myMail(), ts: Date.now(), _rk: 'lu:' + m.mid + ':' + me() });
    reads = await db.lus.toArray(); render();
  }
  function paintChat(keep) {
    const box = $('waMsgs'); if (!box || !chat) return;
    paintHead();
    const c = convs().find(x => x.key === chat.key), list = c ? c.msgs : [], grp = chat.people.length > 1;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 120, top0 = box.scrollTop;
    let last = '', h = '';
    list.forEach(m => { const d = new Date(m.ts).toDateString(); if (d !== last) { last = d; h += `<div class="wa-dy"><span>${dayLbl(m.ts)}</span></div>`; } h += bubble(m, grp); });
    box.innerHTML = list.length ? h : `<div class="wa-dy"><span>Nouvelle conversation</span></div><div class="wa-note">Chaque message part aussi par e-mail à ${esc(titleOf(chat.people))}.</div>`;
    if (!keep || atEnd) box.scrollTop = box.scrollHeight; else box.scrollTop = top0;
    markRead();
  }
  function paintPend() {
    const el = $('waPend'); if (!el) return;
    const items = P.files.map((f, i) => isImg(f)
      ? `<div class="wa-pi"><span class="wa-pm" style="background-image:url(${durl(f)})"></span><button type="button" data-rm="${i}" aria-label="Retirer">${IC.x}</button></div>`
      : `<div class="wa-pi f"><span class="wa-fx">${esc(ext(f))}</span><small>${esc(f.name)}</small><button type="button" data-rm="${i}" aria-label="Retirer">${IC.x}</button></div>`).join('')
      + (P.att ? `<div class="wa-pi f"><span class="wa-fx r">${esc(P.att.type)}</span><small>${esc(P.att.type)} · ${esc(P.att.date)}</small><button type="button" data-rm="att" aria-label="Retirer">${IC.x}</button></div>` : '');
    el.classList.toggle('hidden', !items); el.innerHTML = items ? `<div class="wa-pl">${items}</div><small class="wa-ps">${P.files.length} fichier(s) · ${fsize(P.files.reduce((s, f) => s + f.size, 0))} / ${fsize(MAXT)}</small>` : '';
  }
  function err(t) { const e = $('waErr'); if (!e) return; e.textContent = t || ''; e.classList.toggle('hidden', !t); }

  // ---- fichiers ----
  const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
  async function squeeze(file) {   // photos : réduites à 1600 px max (JPEG) pour partir vite par e-mail
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size < 250000) return file;
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
      return b && b.size < file.size ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch (e) { return file; }
  }
  async function addFiles(list) {
    err('');
    for (const f of list) {
      if (P.files.length >= MAXF) { err(MAXF + ' fichiers maximum par message.'); break; }
      const g = await squeeze(f);
      if (g.size > MAXONE) { err('« ' + f.name + ' » dépasse ' + fsize(MAXONE) + '.'); continue; }
      if (P.files.reduce((s, x) => s + x.size, 0) + g.size > MAXT) { err('Total limité à ' + fsize(MAXT) + ' par message : envoyez le reste dans un autre message.'); continue; }
      P.files.push({ name: g.name || 'fichier', type: g.type || 'application/octet-stream', size: g.size, data: await toB64(g) });
      paintPend();
    }
    paintPend();
  }
  function saveFile(f) {
    const bin = atob(f.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u], { type: f.type })), a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function viewer(m, idx) {
    const imgs = (m.files || []).map((f, i) => [f, i]).filter(([f]) => isImg(f)); let pos = Math.max(0, imgs.findIndex(([, i]) => i === idx));
    const v = document.createElement('div'); v.id = 'waViewer';
    const paint = () => { const f = imgs[pos][0]; v.innerHTML = `<div class="wv-b"><button type="button" data-v="x">${IC.xl}</button><span>${esc(f.name)}<small>${imgs.length > 1 ? (pos + 1) + ' / ' + imgs.length : fsize(f.size || 0)}</small></span><button type="button" data-v="dl">${IC.dl}</button></div><div class="wv-i"><img src="${durl(f)}" alt="${esc(f.name)}"></div>${imgs.length > 1 ? '<button type="button" class="wv-n l" data-v="p">‹</button><button type="button" class="wv-n r" data-v="n">›</button>' : ''}`; };
    v.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) { if (e.target === v || e.target.classList.contains('wv-i')) v.remove(); return; } const a = b.dataset.v;
      if (a === 'x') v.remove(); else if (a === 'dl') saveFile(imgs[pos][0]); else { pos = (pos + (a === 'n' ? 1 : imgs.length - 1)) % imgs.length; paint(); } });
    document.body.appendChild(v); paint();
  }

  // ---- rapports (DPR / PPS) ----
  function viewReport(m) {
    let v = $('msgView'); if (v) v.remove();
    v = document.createElement('div'); v.id = 'msgView';
    v.innerHTML = `<div class="mv-bar"><b>${esc(m.att.type)} · ${esc(m.att.date)}</b><span><button type="button" id="mvPrint">Imprimer</button><button type="button" id="mvClose">Fermer</button></span></div><div class="mv-body"><div id="chef-print">${m.att.html}</div></div>`;
    document.body.appendChild(v);
    $('mvClose').onclick = () => v.remove();
    $('mvPrint').onclick = () => { document.body.classList.add('print-msg'); window.print(); setTimeout(() => document.body.classList.remove('print-msg'), 600); };
    return v;
  }
  const standalone = a => '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(a.name) + '</title><style>@page{size:A4 landscape;margin:8mm}body{margin:10px;font-family:Arial,sans-serif}</style></head><body>' + a.html + '<script>addEventListener("beforeprint",function(){document.querySelectorAll(".dprx,.ppsx").forEach(function(e){e.style.zoom=1;var w=e.offsetWidth,h=e.offsetHeight;if(w&&h)e.style.zoom=Math.min(1.6,1030/w,700/h).toFixed(3)})})</script></body></html>';
  const u8b64 = u => { let s = ''; const n = 0x8000; for (let i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n)); return btoa(s); };
  const baseName = a => String(a.name || 'rapport').replace(/\.(pdf|html?)$/i, '');
  async function attFile(a) {
    try { if (window.CATpdf) return { name: baseName(a) + '.pdf', bytes: await window.CATpdf.fromHtml(a.html), type: 'application/pdf' }; } catch (x) { console.warn('PDF impossible, secours HTML', x); }
    return { name: baseName(a) + '.html', bytes: new TextEncoder().encode(standalone(a)), type: 'text/html' };
  }
  async function attDownload(m) {
    toast('Création du PDF…');
    const f = await attFile(m.att);
    if (window.CATpdf && f.type === 'application/pdf') window.CATpdf.download(f.bytes, f.name);
    else { const url = URL.createObjectURL(new Blob([f.bytes], { type: f.type })), a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); toast('PDF indisponible : fichier HTML enregistré'); }
  }
  function mailtoOf(m) {
    const note = (m.att ? '\n\n[Rapport ' + m.att.type + ' du ' + m.att.date + ' : utilisez « Partager » dans CAT pour l\'envoyer en pièce jointe]' : '') + ((m.files || []).length ? '\n\n[' + m.files.length + ' fichier(s) joint(s) dans CAT]' : '');
    return 'mailto:' + String(m.to || '').split(',').map(encodeURIComponent).join(',') + '?subject=' + encodeURIComponent(m.subject || '') + '&body=' + encodeURIComponent((m.text || '') + note + '\n\n— CAT by Manda');
  }
  function reportDialog() {
    const d = document.createElement('div'); d.id = 'mlDlg';
    d.innerHTML = `<div class="dlg"><h3>Joindre un rapport</h3><select id="rpT"><option>DPR</option><option>PPS</option></select><input type="date" id="rpD"><button type="button" data-d="ok" class="ok">Joindre</button><button type="button" data-d="no" class="ghost">Annuler</button></div>`;
    document.body.appendChild(d); $('rpD').value = window.CATficheDay ? window.CATficheDay() : new Date().toISOString().slice(0, 10);
    d.addEventListener('click', async e => { const b = e.target.closest('[data-d]'); if (!b && e.target !== d) return; const a = b ? b.dataset.d : 'no', t = $('rpT').value, dt = $('rpD').value; d.remove(); if (a === 'ok') await attach(t, dt); });
  }
  async function attach(type, date) {
    if (!chat) return;
    if (!window.CATreport) return err('Rapports indisponibles.');
    const r = await window.CATreport(type, date);
    if (!r) return err('Aucune fiche enregistrée à la date du ' + date + '.');
    const ext = window.CATextPdf ? await window.CATextPdf(type, date) : null;
    if (ext && ext.data) { P.att = null; P.files = P.files.filter(x => x.name !== ext.name); P.files.push({ name: ext.name, type: 'application/pdf', size: ext.size || Math.round(ext.data.length * 0.75), data: ext.data }); toast('PDF externe ' + type + ' joint'); }
    else P.att = { type, date, name: type + '_MAHANORO_' + date + '.pdf', html: r.html, summary: r.summary };
    const T = r.tpl, t = $('waT');
    if (!P.subject) P.subject = T ? T.subject : type + ' MAHANORO ' + date;
    if (t && !t.value.trim()) { t.value = T ? T.text : 'Bonjour,\n\nVeuillez trouver ci-joint le ' + type + ' de la centrale de Mahanoro du ' + date + '.\n\n' + r.summary + '\n\nCordialement,\n' + myName(); t.dispatchEvent(new Event('input')); }
    err(''); paintPend();
  }
  function infoDialog(m) {
    const list = rcpts(m).filter(e => e !== myMail());
    const st = m.state === 'sent' ? `${IC.t1} E-mail envoyé${m.sentAt ? ' le ' + full(m.sentAt) : ''}` : m.state === 'queued' ? 'En attente de réseau : partira automatiquement.' : m.state === 'sending' ? 'Envoi en cours…' : m.state === 'failed' ? 'Non envoyé : ' + esc(m.err || '') : '';
    const rows = list.map(e => { const p = personOf(e), nm = esc((p && p.nom) || e);
      if (!p) return `<div class="mv-r"><span>${nm}</span><small>Adresse externe : lecture non suivie</small></div>`;
      if (p.role !== 'chef') return `<div class="mv-r"><span>${nm}</span><small>Agent : reçu par e-mail, lecture non suivie</small></div>`;
      const r = reads.find(x => x.mid === m.mid && x.uid === p.id);
      return `<div class="mv-r"><span>${nm}</span>${r ? `<small class="ok">Vu le ${full(r.ts)}</small>` : '<small>Pas encore vu</small>'}</div>`; }).join('');
    const d = document.createElement('div'); d.id = 'mlDlg';
    d.innerHTML = `<div class="dlg"><h3>Infos du message</h3><small>${full(m.ts)}</small><div class="wa-inf">${st}</div>${rows}<button type="button" data-d="no" class="ghost">Fermer</button></div>`;
    document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-d]')) d.remove(); });
  }

  async function onChatClick(e) {
    const rm = e.target.closest('[data-rm]');
    if (rm) { if (rm.dataset.rm === 'att') { P.att = null; P.subject = ''; } else P.files.splice(+rm.dataset.rm, 1); err(''); return paintPend(); }
    const b = e.target.closest('button[data-a]');
    if (!b) { const mn = $('waMenu'); if (mn) mn.classList.add('hidden'); const row = e.target.closest('.wa-row'); if (row && sel.size) toggleSel(row.dataset.m); return; }
    const a = b.dataset.a, mid = b.dataset.m, m = mid ? msgs.find(x => x.mid === mid) : null;
    if (a !== 'clip' && $('waMenu')) $('waMenu').classList.add('hidden');
    if (sel.size && (a === 'img' || a === 'dl' || a === 'open' || a === 'pdf' || a === 'print')) return toggleSel(mid);
    if (a === 'back') { const t = $('waT'); if (t && t.value.trim()) localStorage.setItem(draftKey(), t.value); closeChat(); render(); return; }
    if (a === 'unsel') { sel.clear(); return paintChat(true); }
    if (a === 'del') return askDelete([...sel]);
    if (a === 'info') { const one = msgs.find(x => x.mid === [...sel][0]); sel.clear(); paintChat(true); return one && infoDialog(one); }
    if (a === 'clip') return $('waMenu').classList.toggle('hidden');
    if (a === 'gal') return $('waFG').click();
    if (a === 'cam') return $('waFC').click();
    if (a === 'fil') return $('waFD').click();
    if (a === 'rep') return reportDialog();
    if (a === 'send') return doSend();
    if (!m) return;
    if (a === 'img') return viewer(m, +b.dataset.i);
    if (a === 'dl') { const f = (m.files || [])[+b.dataset.i]; if (f) saveFile(f); return; }
    if (a === 'open') return viewReport(m);
    if (a === 'pdf') { if (m.att) await attDownload(m); return; }
    if (a === 'print') { viewReport(m); document.body.classList.add('print-msg'); window.print(); setTimeout(() => document.body.classList.remove('print-msg'), 600); return; }
    if (a === 'retry') return deliver(mid, true);
    if (a === 'mailto') { location.href = mailtoOf(m); }
  }

  // ====================== NOUVEAU MESSAGE : choix des contacts ======================
  function closePicker() { const d = $('waPick'); if (d) d.remove(); }
  function openPicker(opt) {
    closePicker();
    const chosen = new Set(), d = document.createElement('div'); d.id = 'waPick';
    const paint = () => {
      const qq = ($('wpQ') ? $('wpQ').value : '').trim().toLowerCase();
      const list = people.filter(p => p.email !== myMail() && (!qq || (p.nom || '').toLowerCase().includes(qq) || p.email.includes(qq)));
      const row = p => `<button type="button" class="wp-r${chosen.has(p.email) ? ' on' : ''}" data-e="${esc(p.email)}">${avatar([p.email], 'sm')}<span class="wp-n"><b>${esc(p.nom || p.email)}</b><small>${esc(p.email)} · ${p.role === 'chef' ? 'Chef' : 'Agent'}</small></span><span class="wp-ck">${chosen.has(p.email) ? IC.ok : ''}</span></button>`;
      const ext = qq && RE.test(qq) && !FAKE.test(qq) && !list.some(p => p.email === qq) ? `<button type="button" class="wp-r${chosen.has(qq) ? ' on' : ''}" data-e="${esc(qq)}"><span class="wa-av sm">@</span><span class="wp-n"><b>Écrire à ${esc(qq)}</b><small>Adresse e-mail externe</small></span><span class="wp-ck">${chosen.has(qq) ? IC.ok : ''}</span></button>` : '';
      const chefs = list.filter(p => p.role === 'chef'), ags = list.filter(p => p.role !== 'chef');
      $('wpL').innerHTML = (peopleErr ? `<p class="wp-w">${esc(peopleErr)}</p>` : '') + ext + (chefs.length ? '<h4>Chefs</h4>' + chefs.map(row).join('') : '') + (ags.length ? '<h4>Agents</h4>' + ags.map(row).join('') : '') +
        (!list.length && !ext ? `<p class="wp-w">Aucun contact${qq ? ' pour cette recherche' : ' pour le moment'}. Pour une personne sans compte, tapez son adresse e-mail complète.</p>` : '');
      const chips = [...chosen].map(e => `<span class="wp-chip">${esc(nameOf(e))}<button type="button" data-x="${esc(e)}" aria-label="Retirer">${IC.x}</button></span>`).join('');
      $('wpC').innerHTML = chips; $('wpC').classList.toggle('hidden', !chips);
      $('wpGo').disabled = !chosen.size; $('wpGo').innerHTML = IC.send + '<span>' + (chosen.size > 1 ? 'Groupe (' + chosen.size + ')' : 'Écrire') + '</span>';
    };
    d.innerHTML = `<div class="wp-b"><button type="button" data-p="x" aria-label="Retour">${IC.back}</button><span><b>${esc(opt.title || 'Nouveau message')}</b><small>Choisissez une ou plusieurs personnes</small></span></div>
      <div id="wpC" class="wp-c hidden"></div><div class="wa-search">${IC.search}<input id="wpQ" type="search" placeholder="Nom ou adresse e-mail" autocomplete="off"></div>
      <div id="wpL" class="wp-l"></div><div class="wp-f"><button type="button" data-p="ref">Actualiser la liste</button><button type="button" id="wpGo" class="wp-go" data-p="go" disabled></button></div>`;
    document.body.appendChild(d); paint();
    d.addEventListener('input', e => { if (e.target.id === 'wpQ') paint(); });
    d.addEventListener('keydown', e => { if (e.target.id === 'wpQ' && e.key === 'Enter') { const v = e.target.value.trim().toLowerCase(); if (RE.test(v) && !FAKE.test(v)) { chosen.add(v); e.target.value = ''; paint(); } } });
    d.addEventListener('click', async e => {
      const x = e.target.closest('[data-x]'); if (x) { chosen.delete(x.dataset.x); return paint(); }
      const r = e.target.closest('[data-e]'); if (r) { const em = r.dataset.e; chosen.has(em) ? chosen.delete(em) : chosen.add(em); if ($('wpQ')) { $('wpQ').value = ''; } return paint(); }
      const b = e.target.closest('[data-p]'); if (!b) return;
      if (b.dataset.p === 'x') closePicker();
      if (b.dataset.p === 'ref') { b.textContent = 'Actualisation…'; await loadPeople(); b.textContent = 'Actualiser la liste'; paint(); }
      if (b.dataset.p === 'go' && chosen.size) { const l = [...chosen]; closePicker(); const ex = convs().find(c => c.key === keyOf(l)); openChat(ex ? ex.people : l, opt.pre || {}); }
    });
    if (!people.length || peopleErr) loadPeople().then(paint);
    setTimeout(() => $('wpQ') && $('wpQ').focus(), 80);
  }

  // ====================== ENVOI RÉEL PAR E-MAIL ======================
  const inflight = new Set();
  async function deliver(mid, manual) {
    if (inflight.has(mid)) return;
    const row = (await db.messages.toArray()).find(x => x.mid === mid); if (!row || row.uid !== me() || row.state === 'sent') return;
    if (!navigator.onLine) { await db.messages.update(row.id, { state: 'queued' }); await load(); return render(); }
    inflight.add(mid);
    await db.messages.update(row.id, { state: 'sending', sendTs: Date.now(), err: '' }); await load(); render(); if (chat) paintChat(true);
    try {
      const sb = window.CATsb; if (!sb || !sb.functions) throw new Error('Connexion au serveur indisponible.');
      const payload = { to: String(row.to).split(','), cc: row.cc || [], bcc: row.bcc || [], subject: row.subject || 'Message CAT', text: (row.text || '') + '\n\n— CAT by Manda · Mahanoro',
        replyTo: row.from, fromName: row.nom, attachments: [] };
      if (row.att) { const af = await attFile(row.att); payload.attachments.push({ name: af.name, content: u8b64(af.bytes), type: af.type }); }
      (row.files || []).forEach(f => payload.attachments.push({ name: f.name, content: f.data, type: f.type }));
      const r = await sb.functions.invoke((window.CAT_CFG && window.CAT_CFG.mailFn) || 'send-mail', { body: payload });
      if (r.error) { let msg = r.error.message || 'Erreur'; try { const j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (x) {} throw new Error(msg); }
      if (r.data && r.data.error) throw new Error(r.data.error);
      await db.messages.update(row.id, { state: 'sent', err: '', sentAt: Date.now() });
    } catch (e) {
      let msg = String((e && e.message) || e);
      if (/not found|404|Failed to send a request|FunctionsFetchError|FunctionsRelayError|Failed to fetch|NetworkError/i.test(msg)) msg = 'Serveur d\'envoi e-mail injoignable : vérifiez Internet, ou déployez la fonction « ' + ((window.CAT_CFG && window.CAT_CFG.mailFn) || 'send-mail') + ' » (voir serveur-email/LISEZ-MOI.txt).';
      await db.messages.update(row.id, { state: 'failed', err: msg });
    }
    inflight.delete(mid); await load(); render(); if (chat) paintChat(true);
    if (manual) { const m = msgs.find(x => x.mid === mid); if (!m || m.state !== 'sent') toast('Envoi impossible'); }
  }
  // ====================== RÉCEPTION GMAIL EXTERNE ======================
  let inboxSyncBusy = false, inboxSyncLastError = ''; 
  async function syncExternalInbox() {
    if (inboxSyncBusy || !navigator.onLine || !me() || !isChef()) return 0;
    const sb = window.CATsb;
    if (!sb || !sb.functions) return 0;
    inboxSyncBusy = true;
    try {
      const fn = (window.CAT_CFG && window.CAT_CFG.gmailInboxFn) || 'gmail-inbox';
      // La table messages n'a pas d'index « mid » : on lit les identifiants Gmail déjà importés une seule fois.
      const known = new Set((await db.messages.toArray()).filter(m => m && typeof m.mid === 'string' && m.mid.indexOf('gmail-') === 0).map(m => m.mid));
      const r = await sb.functions.invoke(fn, { body: { known: [...known].map(x => x.slice(6)).slice(-300) } });
      if (r.error) {
        let msg = r.error.message || 'Synchronisation Gmail impossible.';
        try { const j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (_) {}
        if (/Failed to send a request|FunctionsFetchError|FunctionsRelayError|NetworkError|Failed to fetch/i.test(msg)) msg = 'Fonction « ' + fn + ' » injoignable : déployez-la dans Supabase (Edge Functions, Verify JWT désactivé) ou vérifiez Internet.';
        else if (/not found|404/i.test(msg)) msg = 'Fonction « ' + fn + ' » introuvable dans Supabase : déployez serveur-email/gmail-inbox.ts.';
        throw new Error(msg);
      }
      if (r.data && r.data.error) throw new Error(r.data.error);
      const incoming = Array.isArray(r.data?.messages) ? r.data.messages : [];
      let added = 0;
      for (const x of incoming) {
        const mid = 'gmail-' + String(x.id || '');
        if (mid === 'gmail-' || known.has(mid)) continue;
        known.add(mid);
        const from = String(x.from || '').trim().toLowerCase();
        if (!RE.test(from) || FAKE.test(from)) continue;
        const row = {
          kind: 'mail', mid, uid: 'gmail-external', nom: String(x.fromName || from),
          from, to: myMail(), cc: [], bcc: [], subject: String(x.subject || '(sans objet)'),
          text: String(x.text || '(Message sans texte)'), files: [], att: null,
          ts: Number(x.ts) || Date.now(), state: 'received',
          gmailId: String(x.id), gmailThreadId: String(x.threadId || ''),
          _rk: 'gmail-in:' + String(x.id)
        };
        await db.messages.add(row); added++;
      }
      inboxSyncLastError = '';
      if (added) {
        await load(); render();
        if (chat) paintChat(true);
        toast(added + ' nouveau' + (added > 1 ? 'x' : '') + ' e-mail' + (added > 1 ? 's' : '') + ' reçu' + (added > 1 ? 's' : ''));
      }
      return added;
    } catch (e) {
      const message = String((e && e.message) || e || 'Erreur inconnue');
      console.warn('[CAT Gmail Inbox]', message);
      // Show a setup/deployment error once instead of failing silently every minute.
      if (message !== inboxSyncLastError) {
        inboxSyncLastError = message;
        if (document.visibilityState === 'visible' && page.classList.contains('active')) {
          toast('Réception Gmail : ' + message.slice(0, 115));
        }
      }
      return 0;
    } finally { inboxSyncBusy = false; }
  }

  async function flush() {
    if (!navigator.onLine || !me()) return;
    await syncExternalInbox();
    await load();
    for (const m of msgs) if (m.kind === 'mail' && m.uid === me() && (m.state === 'queued' || (m.state === 'sending' && Date.now() - (m.sendTs || 0) > 120000))) await deliver(m.mid);
  }
  async function doSend() {
    if (!chat) return;
    const t = $('waT'), text = t.value.trim();
    if (!text && !P.files.length && !P.att) return;
    const parseEmails = id => [...new Set(String($(id)?.value || '').split(/[;,\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
    const to = parseEmails('gmTo'), cc = parseEmails('gmCc'), bcc = parseEmails('gmBcc');
    const invalid = [...to, ...cc, ...bcc].filter(e => !RE.test(e) || FAKE.test(e));
    if (invalid.length) return err('Adresse e-mail invalide : ' + invalid.join(', '));
    if (!to.length) return err('Ajoutez au moins un destinataire dans le champ À.');
    if (new Set([...to, ...cc, ...bcc]).size !== to.length + cc.length + bcc.length) return err('Une même adresse ne doit pas être répétée dans À, Cc ou Cci.');
    const subject = ($('gmSubject')?.value || '').trim() || ('Message de ' + myName());
    const files = P.files.map(f => ({ name: f.name, type: f.type, size: f.size, data: f.data }));
    const m = { kind: 'mail', mid: uid8(), uid: me(), nom: myName(), from: myMail(), to: to.join(','), cc, bcc, subject, text, att: P.att, files,
      ts: Date.now(), state: navigator.onLine ? 'sending' : 'queued', _rk: 'mail:' + me() + ':' + uid8() };
    try { await db.messages.add(m); } catch (e) { return err('Enregistrement impossible (mémoire pleine ?) : réduisez les fichiers.'); }
    localStorage.removeItem(draftKey()); t.value = ''; t.style.height = 'auto'; P = { files: [], att: null, subject: '', cc: [], bcc: [] }; err(''); paintPend();
    await load(); render(); paintChat(false);
    if (!navigator.onLine) toast('Hors ligne : il partira au retour du réseau');
    deliver(m.mid, true);
  }

  // Bouton « mail » du Chef (DPR / PPS) : choisir les destinataires puis envoyer le rapport comme dans une conversation
  window.CATcompose = async opt => {
    if (!isChef()) return;
    if (window.goToPage) window.goToPage('page-messages');
    await load(); render();
    const type = opt && opt.type, date = (opt && opt.date) || (window.CATficheDay ? window.CATficheDay() : '');
    openPicker({ title: type ? 'Envoyer le ' + type + ' à…' : 'Nouveau message', pre: type ? { noFocus: true, _type: type, _date: date } : {} });
  };

  // ====================== DÉMARRAGE ======================
  window.CATmsgShow = async () => { await load(); render(); await loadPeople(); render(); flush(); };
  window.addEventListener('cat-synced', () => { refresh(true); flush(); });
  window.addEventListener('online', flush);
  setInterval(flush, 60000);
  setTimeout(async () => { await load(); render(); if (isChef()) loadPeople(); flush(); }, 1800);
});
