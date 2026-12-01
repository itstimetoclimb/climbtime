class Component extends DCLogic {
  constructor(props) {
    super(props);
    let theme = 'blue';
    try { theme = localStorage.getItem('ct_theme') || 'blue'; } catch (e) {}
    this.state = {
      now: Date.now(), screen: 'loading', busy: '', toast: '', db: null, meId: null, meDraft: null,
      fUser: '', fName: '', fPass: '', authErr: '', showPass: false, keep: true,
      newsDraft: '', confirmDelete: false, friendsOnly: false, planDay: null, planMin: null, showLater: false,
      routeFilter: 'live', routeSort: 'recent', gradeDir: 'desc', wallTab: 'Gym',
      selectedId: null, vidIdx: 0, draft: '', pickColor: null,
      logOpen: false, logDraft: { grade: 4, attempts: 1, file: null, fileLabel: '' },
      videoOpen: false, themeName: theme, chat: [], bans: [], chatLimit: 200, report: null, reportReason: null, reportNote: '', chatDraft: '', attachMode: null, menuMsg: null, confirm: null, photoOpen: null, lastSeenChat: this.load('ct_chat_seen') || 0, friendDraft: '', friendMsg: '', friendOk: true, copied: false,
      up: this.blankUp()
    };
    this.sb = window.supabase.createClient(window.CT_CONFIG.url, window.CT_CONFIG.key);
  }

  // ---------- small helpers ----------
  store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  url(path) { return path ? this.sb.storage.from('media').getPublicUrl(path).data.publicUrl : ''; }
  say(msg) { this.setState({ toast: msg }); clearTimeout(this.toastT); this.toastT = setTimeout(() => this.setState({ toast: '' }), 4500); }
  async act(label, fn) {
    this.setState({ busy: label });
    try { await fn(); } catch (e) { this.say((e && e.message) || 'Something went wrong. Try again.'); }
    this.setState({ busy: '' });
    if (this.state.meId) await this.refresh();
  }
  check(res) { if (res && res.error) throw new Error(res.error.message); return res ? res.data : null; }
  blankUp() { return { step: 'pick', target: null, name: '', wall: 'Kilter Wall', color: '#E63B2E', gym: 3, sug: null, attempts: 1, file: null, fileLabel: '', fileDur: null, scan: 'confirm', detected: [], ar: 0.75, aiColor: null, holds: {}, hist: [], handEdit: false, mode: 'hand', spray: false, feet: 'Feet follow hands', matching: true, photoPath: null, localPhoto: null }; }
  grades() { return ['V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9+']; }
  holdColors() { return [['Red', '#E63B2E'], ['Orange', '#F28C28'], ['Yellow', '#F7C72B'], ['Green', '#1FA34A'], ['Blue', '#2F80ED'], ['Purple', '#7B4FC9'], ['Pink', '#F06BA8'], ['White', '#F4F1EA'], ['Black', '#222831']]; }
  hoursFor(dow) { return dow === 0 || dow === 6 ? [600, 1320] : [420, 1380]; }
  dayStart(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }
  closeAt(ms) { return this.dayStart(ms) + this.hoursFor(new Date(ms).getDay())[1] * 60000; }
  fmtMin(m) { const h = Math.floor(m / 60), mm = m % 60; return ((h + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); }
  clock(ms) { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  ago(ms) { const m = Math.floor((this.state.now - ms) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + 'm ago'; const h = Math.floor(m / 60); if (h < 24) return h + 'h ago'; return Math.floor(h / 24) + 'd ago'; }
  att(n) { return n === 1 ? 'Flash' : n >= 30 ? '30+ attempts' : n + ' attempts'; }
  dur(sec) { if (!sec && sec !== 0) return ''; const s = Math.round(sec); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  theme(name) {
    if (name === 'blue') return { bg: '#D3E7F7', surf: '#EEF6FD', surf2: '#C3DDF3', line: '#A9CDEB', line2: '#86B6DF', nav: '#EEF6FD', text: '#102B47', muted: '#3F5A76', soft: '#203D5A', accText: '#7A4E22', accTint: '#F3E3CC', accLine: '#D9B48A', accSoft: '#5C3A17', ok: '#15803D', okTint: '#DCFCE7', okLine: '#86EFAC', okText: '#166534', bad: '#DC2626', badTint: '#FEE2E2', badText: '#B91C1C', badLine: '#FCA5A5' };
    return name === 'light'
      ? { bg: '#FBF4E8', surf: '#FFFFFF', surf2: '#F3E8D6', line: '#E3D3B8', line2: '#CDB693', nav: '#FFFFFF', text: '#14213D', muted: '#56607A', soft: '#2E3A55', accText: '#7A4E22', accTint: '#F3E3CC', accLine: '#D9B48A', accSoft: '#5C3A17', ok: '#15803D', okTint: '#DCFCE7', okLine: '#86EFAC', okText: '#166534', bad: '#DC2626', badTint: '#FEE2E2', badText: '#B91C1C', badLine: '#FCA5A5' }
      : { bg: '#0E1A2E', surf: '#16243C', surf2: '#1E2E4A', line: '#2A3D5E', line2: '#3B5078', nav: '#0B1526', text: '#FBF4E8', muted: '#A9B6CC', soft: '#DCE3EE', accText: '#E3B77F', accTint: '#33271B', accLine: '#6B4A2A', accSoft: '#F3DDBF', ok: '#34D399', okTint: '#123528', okLine: '#1F5A43', okText: '#A7F3D0', bad: '#F87171', badTint: '#2A1416', badText: '#FCA5A5', badLine: '#5B2328' };
  }

  // ---------- images, video and hold detection ----------
  loadImage(src) {
    return new Promise((resolve, reject) => { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => resolve(img); img.onerror = () => reject(new Error('Couldn’t open that photo.')); img.src = src; });
  }
  async shrink(file, max) {
    const src = URL.createObjectURL(file);
    try {
      const img = await this.loadImage(src);
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.85));
    } finally { URL.revokeObjectURL(src); }
  }
  videoLength(file) {
    return new Promise((res) => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => { res(isFinite(v.duration) ? v.duration : null); URL.revokeObjectURL(v.src); }; v.onerror = () => res(null); v.src = URL.createObjectURL(file); });
  }
  // Re-records a video at 720p on the phone so it fits the 50 MB upload limit (sound is not kept).
  async compressVideo(file) {
    const MB = 1024 * 1024;
    if (file.size <= 10 * MB) return { blob: file, ext: (file.name.split('.').pop() || 'mp4').toLowerCase() };
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const can = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream;
    const mime = can && types.find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) { if (file.size > 50 * MB) throw new Error('This phone can\u2019t shrink videos. Trim it under 50 MB in Photos first.'); return { blob: file, ext: 'mp4' }; }
    const url = URL.createObjectURL(file), v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.appendChild(v);
    try {
      v.src = url;
      await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('Couldn\u2019t read that video.')); });
      const k = Math.min(1, 720 / Math.max(1, Math.min(v.videoWidth, v.videoHeight)));
      const W = Math.max(2, Math.round(v.videoWidth * k / 2) * 2), Hh = Math.max(2, Math.round(v.videoHeight * k / 2) * 2);
      const c = document.createElement('canvas'); c.width = W; c.height = Hh; const ctx = c.getContext('2d');
      const rec = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 2500000 });
      const chunks = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise((res) => { rec.onstop = res; });
      const ended = new Promise((res) => { v.onended = res; });
      let raf, lastPct = -1;
      const draw = () => {
        ctx.drawImage(v, 0, 0, W, Hh);
        const pct = Math.floor((v.currentTime / (v.duration || 1)) * 100);
        if (pct !== lastPct && pct % 5 === 0) { lastPct = pct; this.setState({ busy: 'Shrinking video… ' + pct + '% · keep the app open' }); }
        if (!v.ended) raf = requestAnimationFrame(draw);
      };
      ctx.drawImage(v, 0, 0, W, Hh); rec.start(1000);
      await v.play(); draw(); await ended;
      cancelAnimationFrame(raf); ctx.drawImage(v, 0, 0, W, Hh); rec.stop(); await stopped;
      const out = new Blob(chunks, { type: mime.split(';')[0] });
      const best = out.size && out.size < file.size ? out : file;
      if (best.size > 50 * MB) throw new Error('Even shrunk, this video is over 50 MB. Trim it to just the climb and try again.');
      return { blob: best, ext: best === file ? (file.name.split('.').pop() || 'mp4').toLowerCase() : (mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm') };
    } finally { v.pause(); v.remove(); URL.revokeObjectURL(url); }
  }
  async putFile(folder, blob, ext) {
    const path = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    this.check(await this.sb.storage.from('media').upload(path, blob, { contentType: blob.type || undefined, upsert: false }));
    return path;
  }
  // Finds colored holds on a wall photo: classify each pixel by color, then group touching pixels into holds.
  detectHolds(img) {
    const W = 200, H = Math.max(20, Math.round(W * img.naturalHeight / img.naturalWidth));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data, cols = this.holdColors(), lab = new Int8Array(W * H).fill(-1);
    for (let i = 0; i < W * H; i++) {
      const r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx, s = mx ? (mx - mn) / mx : 0, d = mx - mn;
      let h = 0;
      if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
      let k = -1;
      if (v < 0.25) k = 8;
      else if (s < 0.14 && v > 0.84) k = 7;
      else if (h >= 18 && h < 44 && s < 0.68) k = -1; // plywood
      else if ((h < 15 || h >= 345) && s > 0.5 && v > 0.3) k = 0;
      else if (h >= 15 && h < 40 && s > 0.68 && v > 0.55) k = 1;
      else if (h >= 40 && h < 68 && s > 0.5 && v > 0.5) k = 2;
      else if (h >= 68 && h < 170 && s > 0.3 && v > 0.2) k = 3;
      else if (h >= 170 && h < 255 && s > 0.3 && v > 0.2) k = 4;
      else if (h >= 255 && h < 290 && s > 0.25 && v > 0.2) k = 5;
      else if (h >= 290 && h < 345 && s > 0.3 && v > 0.35) k = 6;
      lab[i] = k;
    }
    const seen = new Uint8Array(W * H), out = [], minA = Math.max(5, W * H * 0.00015), maxA = W * H * 0.03, stack = [];
    for (let i = 0; i < W * H; i++) {
      if (seen[i] || lab[i] < 0) continue;
      const k = lab[i]; let area = 0, sx = 0, sy = 0; stack.length = 0; stack.push(i); seen[i] = 1;
      while (stack.length) {
        const j = stack.pop(), x = j % W, y = (j - x) / W; area++; sx += x; sy += y;
        const nb = [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1];
        for (let q = 0; q < 4; q++) { const n = nb[q]; if (n >= 0 && !seen[n] && lab[n] === k) { seen[n] = 1; stack.push(n); } }
      }
      if (area < minA || area > maxA) continue;
      out.push({ id: 'h' + out.length, x: +(sx / area / W * 100).toFixed(2), y: +(sy / area / H * 100).toFixed(2), r: +(Math.sqrt(area / Math.PI) / W * 100 * 1.25).toFixed(2), cname: cols[k][0], hex: cols[k][1] });
      if (out.length >= 150) break;
    }
    return { holds: out, ar: img.naturalHeight / img.naturalWidth };
  }
  autoMap(holds, cname) {
    const pick = holds.filter((x) => x.cname === cname).sort((a, b) => b.y - a.y), map = {};
    pick.forEach((x) => { map[x.id] = 'hand'; });
    if (pick.length) { map[pick[0].id] = 'start'; if (pick.length > 1) map[pick[pick.length - 1].id] = 'finish'; }
    return map;
  }
  // Markers drawn over a wall photo (or over the plywood drawing when there is no photo).
  holdItems(holds, map, opts) {
    const any = Object.keys(map).length > 0, sc = opts.scale || 1;
    const ring = { hand: '0 0 0 2.5px #FFFFFF, 0 0 6px 2px rgba(0,0,0,0.55)', start: '0 0 0 3px #22C55E, 0 0 6px 2px rgba(0,0,0,0.55)', finish: '0 0 0 3px #EF4444, 0 0 6px 2px rgba(0,0,0,0.55)', foot: '0 0 0 2.5px #F7C72B, 0 0 6px 2px rgba(0,0,0,0.55)' };
    const tag = { start: ['Start', '#15803D'], finish: ['Finish', '#DC2626'], foot: ['Foot', '#A16207'] };
    return holds.filter((x) => opts.showAll || map[x.id]).map((x) => {
      const role = map[x.id], size = Math.max(14, Math.min(60, x.r * 7.2 * sc)) + 'px';
      return { left: x.x + '%', top: x.y + '%', w: size, h: size, rot: '0deg', color: opts.photo ? 'transparent' : x.hex, on: !!role,
        op: role ? 1 : any ? 0.55 : 0.85, ring: role ? ring[role] : '0 0 0 1.5px rgba(255,255,255,0.85), 0 0 3px 1px rgba(0,0,0,0.5)',
        hasTag: !!tag[role] && !opts.noTags, tag: tag[role] ? tag[role][0] : '', tagBg: tag[role] ? tag[role][1] : '',
        off: !opts.editable, cursor: opts.editable ? 'pointer' : 'default', label: (x.cname || 'Marked') + ' hold' + (role ? ', marked ' + role : ''),
        pick: (e) => { if (e && e.stopPropagation) e.stopPropagation(); if (opts.onPick) opts.onPick(x.id); } };
    });
  }

  // ---------- loading data ----------
  async componentDidMount() {
    this.timer = setInterval(() => this.setState({ now: Date.now() }), 30000);
    this.poll = setInterval(() => { if (this.state.meId && !document.hidden && !this.state.busy) this.refresh(); }, 20000);
    this.chatPoll = setInterval(() => { if (this.state.screen === 'chat' && !document.hidden) this.refreshChat(); }, 4000);
    this.onVis = () => { if (!document.hidden && this.state.meId) this.refresh(); };
    document.addEventListener('visibilitychange', this.onVis);
    try {
      let alive = false; try { alive = !!sessionStorage.getItem('ct_alive'); } catch (e) {}
      if (this.load('ct_nokeep') && !alive) { this.store('ct_nokeep', null); await this.sb.auth.signOut(); }
      const { data } = await this.sb.auth.getSession();
      if (data && data.session) await this.afterLogin(data.session.user.id);
      else this.setState({ screen: 'welcome' });
    } catch (e) { this.setState({ screen: 'welcome' }); this.say('Couldn’t reach Climb Time. Check your connection.'); }
  }
  componentWillUnmount() { clearInterval(this.timer); clearInterval(this.poll); clearInterval(this.chatPoll); clearTimeout(this.toastT); clearTimeout(this.copyT); clearTimeout(this.saveT); document.removeEventListener('visibilitychange', this.onVis); }
  async afterLogin(uid) {
    this.setState({ meId: uid });
    await this.refresh();
    const me = this.state.db && this.state.db.profiles.find((p) => p.id === uid);
    if (!me) { this.setState({ screen: 'welcome' }); this.say('Your profile is missing. Try creating your account again.'); return; }
    this.setState({ screen: 'home', fUser: '', fName: '', fPass: '', authErr: '' });
    const m = (location.hash || '').match(/^#add-([a-z0-9_]{3,24})$/);
    if (m) { try { history.replaceState(null, '', location.pathname); } catch (e) {} this.addFriendByName(m[1]); }
  }
  async refresh() {
    const names = ['profiles', 'checkins', 'plans', 'friendships', 'walls', 'announcement', 'climbs', 'videos', 'video_likes', 'comments', 'logs', 'takedown_votes', 'reports'];
    const res = await Promise.all(names.map((t) => this.sb.from(t).select('*')));
    const bad = res.find((r) => r.error);
    if (bad) { this.say('Couldn’t load everything: ' + bad.error.message); if (!this.state.db) return; }
    const d = {}; names.forEach((n, i) => { d[n] = res[i].data || (this.state.db ? this.state.db[n] : []) || []; });
    this.setState({ db: d, now: Date.now() });
    await this.refreshChat();
  }
  async refreshChat() {
    const [m, b] = await Promise.all([
      this.sb.from('messages').select('*').eq('community', 'Las Rocas').order('created_at', { ascending: false }).limit(this.state.chatLimit),
      this.sb.from('chat_bans').select('*')
    ]);
    if (m.error) return;
    const patch = { chat: m.data || [], bans: (b && b.data) || [] };
    if (this.state.screen === 'chat' && patch.chat.length) { const top = Math.max.apply(null, patch.chat.map((x) => x.id)); if (top > this.state.lastSeenChat) { patch.lastSeenChat = top; this.store('ct_chat_seen', top); } }
    this.setState(patch);
  }
  ask(title, text, btn, fn) { this.setState({ confirm: { title, text, btn, fn }, menuMsg: null }); }
  async chatSend(row, label) {
    await this.act(label || '', async () => {
      this.check(await this.sb.from('messages').insert({ community: 'Las Rocas', user_id: this.state.meId, body: this.state.chatDraft.trim().slice(0, 1000), ...row }));
      this.setState({ chatDraft: '', attachMode: null });
    });
  }
  async addFriendByName(name) {
    const db = this.state.db, q = name.trim().toLowerCase().replace(/^@/, '');
    const p = db.profiles.find((x) => x.username === q);
    if (!p) return this.setState({ friendMsg: 'No climber found with @' + q + '.', friendOk: false });
    if (p.id === this.state.meId) return this.setState({ friendMsg: 'That’s you!', friendOk: false });
    if (db.friendships.some((f) => f.user_id === this.state.meId && f.friend_id === p.id)) return this.setState({ friendMsg: p.display_name + ' is already your friend.', friendOk: true, friendDraft: '' });
    await this.act('', async () => {
      this.check(await this.sb.from('friendships').insert({ user_id: this.state.meId, friend_id: p.id }));
      this.setState({ friendMsg: 'Added ' + p.display_name + ' as a friend.', friendOk: true, friendDraft: '' });
    });
  }
  saveProfile(patch) {
    this.setState((st) => ({ meDraft: { ...(st.meDraft || {}), ...patch } }));
    clearTimeout(this.saveT);
    this.saveT = setTimeout(async () => {
      const draft = { ...(this.state.meDraft || {}) };
      if (draft.display_name !== undefined && !draft.display_name.trim()) delete draft.display_name;
      if (!Object.keys(draft).length) return;
      const res = await this.sb.from('profiles').update(draft).eq('id', this.state.meId);
      if (res.error) this.say(res.error.message); else { await this.refresh(); this.setState((st) => { const left = { ...(st.meDraft || {}) }; Object.keys(draft).forEach((k) => { if (left[k] === draft[k]) delete left[k]; }); return { meDraft: Object.keys(left).length ? left : null }; }); }
    }, 800);
  }
  async scanFrom(src, extra) {
    this.setState((st) => ({ up: { ...st.up, ...(extra || {}), scan: 'scanning', aiColor: null, holds: {}, hist: [], handEdit: false, detected: [] } }));
    try {
      const img = await this.loadImage(src);
      const r = this.detectHolds(img);
      this.setState((st) => ({ up: { ...st.up, detected: r.holds, ar: r.ar, scan: 'done' } }));
    } catch (e) { this.setState((st) => ({ up: { ...st.up, scan: 'done' } })); this.say('Couldn’t scan that photo. You can still pick holds by hand.'); }
  }

  renderVals() {
    const WOOD = '#E6CCAA';
    const s = this.state, G = this.grades(), H = 3600000, T = this.theme(s.themeName);
    const db = s.db || { reports: [], profiles: [], checkins: [], plans: [], friendships: [], walls: [], announcement: [], climbs: [], videos: [], video_likes: [], comments: [], logs: [], takedown_votes: [] };
    const meRow = db.profiles.find((p) => p.id === s.meId) || { display_name: '', username: '', bio: '', avatar_color: '#D9A465', style: 'Slab' };
    const meP0 = { ...meRow, ...(s.meDraft || {}) };
    const me = { name: meP0.display_name, handle: '@' + meP0.username, bio: meP0.bio, color: meP0.avatar_color, style: meP0.style, photo: this.url(meP0.photo_path) };
    const isAdmin = !!meRow.is_admin;
    const go = (screen) => () => this.setState(screen === 'upload' ? { screen, logOpen: false, up: this.blankUp(), pickColor: null } : screen === 'walls' ? { screen, logOpen: false, routeFilter: 'live' } : { screen, logOpen: false });
    const chip = (on) => on ? { bg: WOOD, fg: '#0E1A2F', bd: '#D4B48B' } : { bg: T.surf2, fg: T.text, bd: T.line };
    const initials = (n) => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
    const myInitials = initials(me.name);
    const prof = {}; db.profiles.forEach((p) => { prof[p.id] = p; });
    const who = (id) => { const p = prof[id] || { display_name: 'Someone', avatar_color: '#A9B6CC' }; return { by: p.display_name, initials: initials(p.display_name), color: p.avatar_color }; };
    const wallRow = {}; db.walls.forEach((w) => { wallRow[w.name] = w; });
    const sw = (k) => ({ segBg: k ? T.line : 'transparent', segFg: k ? T.text : T.muted });

    // ----- climbs from the database -----
    const routes = db.climbs.map((c) => {
      const hm = c.hold_map && !Array.isArray(c.hold_map) ? c.hold_map : { ar: 0.75, holds: Array.isArray(c.hold_map) ? c.hold_map : [] };
      const videos = db.videos.filter((v) => v.climb_id === c.id).map((v) => ({
        id: v.id, ...who(v.user_id), userId: v.user_id, mine: v.user_id === s.meId, t: Date.parse(v.created_at), dur: this.dur(v.duration), url: this.url(v.path),
        likes: db.video_likes.filter((l) => l.video_id === v.id).length, liked: db.video_likes.some((l) => l.video_id === v.id && l.user_id === s.meId),
        comments: db.comments.filter((x) => x.video_id === v.id).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
          .map((x) => { const w = who(x.user_id); return { id: x.id, who: x.user_id === s.meId ? 'You' : w.by, initials: w.initials, color: w.color, text: x.body, time: this.ago(Date.parse(x.created_at)) }; })
      }));
      const lg = db.logs.filter((l) => l.climb_id === c.id), mine = lg.find((l) => l.user_id === s.meId), votes = db.takedown_votes.filter((v) => v.climb_id === c.id);
      return { id: c.id, name: c.name, wall: c.wall, color: c.color, gym: c.gym_grade, status: c.status, spray: c.spray, feet: c.feet, matching: c.matching,
        holds: hm.holds || [], ar: hm.ar || 0.75, photo: this.url(c.wall_photo_path), createdBy: c.created_by, owner: c.created_by === s.meId, t: Date.parse(c.created_at),
        logs: lg.filter((l) => l.user_id !== s.meId).map((l) => ({ ...who(l.user_id), userId: l.user_id, grade: l.grade, attempts: l.attempts, t: Date.parse(l.created_at) })),
        myLog: mine ? { grade: mine.grade, attempts: mine.attempts, t: Date.parse(mine.created_at) } : null,
        down: votes.length, iDown: votes.some((v) => v.user_id === s.meId), videos };
    });
    const logsOf = (r) => {
      const l = r.logs.map((x) => ({ ...x, mine: false, uploader: x.userId === r.createdBy }));
      if (r.myLog) l.push({ ...r.myLog, by: me.name, initials: myInitials, color: me.color, mine: true, uploader: r.owner });
      return l.sort((a, b) => b.t - a.t);
    };
    const summarize = (map) => { const v = Object.values(map); if (!v.length) return 'No holds marked yet'; const n = (k) => v.filter((x) => x === k).length; return v.length + ' holds · ' + n('start') + ' start · ' + n('finish') + ' finish' + (n('foot') ? ' · ' + n('foot') + (n('foot') === 1 ? ' foot' : ' feet') : ''); };
    const view = (r) => {
      const vids = r.videos.slice().sort((a, b) => b.t - a.t).map((v) => ({ ...v, byLabel: v.mine ? 'You' : v.by, initials: v.mine ? myInitials : v.initials, color: v.mine ? me.color : v.color, agoLabel: this.ago(v.t), commentCount: v.comments.length, thumb: v.url ? v.url + '#t=0.1' : '' }));
      const logs = logsOf(r);
      let w = 0, sum = 0;
      logs.forEach((l) => { const k = l.uploader ? 2 : 1; w += k; sum += k * l.grade; });
      const sugIdx = w ? Math.round(sum / w) : null, n = vids.length, updated = n ? Math.max(vids[0].t, r.t) : r.t;
      const map = {}; r.holds.forEach((h, i) => { map['k' + i] = h.role || 'hand'; });
      const hs = r.holds.map((h, i) => ({ ...h, id: 'k' + i }));
      const thumbH = 190;
      return {
        ...r, vids, gymLabel: G[r.gym], sugLabel: sugIdx == null ? '—' : G[sugIdx],
        sends: logs.length, sendsLabel: logs.length === 1 ? '1 send' : logs.length + ' sends',
        recentLogs: logs.slice(0, 5).map((l) => { const vi = vids.findIndex((x) => (l.mine ? x.mine : x.userId === l.userId)); return { name: l.mine ? 'You' : l.by, initials: l.initials, color: l.color, uploader: l.uploader, attLabel: this.att(l.attempts), gradeLabel: G[l.grade], agoLabel: this.ago(l.t),
          hasVid: vi >= 0, vidLabel: 'Watch ' + (l.mine ? 'your' : l.by + '’s') + ' beta video', openVid: () => this.setState({ vidIdx: vi, videoOpen: true, draft: '' }) }; }),
        statusColor: r.status !== 'down' ? '#34D399' : '#F87171', statusLabel: r.status !== 'down' ? 'Live' : 'Taken down',
        mine: r.owner, notMine: !r.owner, videoCount: n, videoCountLabel: n === 1 ? '1 video' : n + ' videos',
        updated, updatedLabel: 'updated ' + this.ago(updated), firstLabel: this.ago(r.t),
        likes: vids.reduce((a, v) => a + v.likes, 0), commentCount: vids.reduce((a, v) => a + v.comments.length, 0),
        stack: vids.slice(0, 3).map((v, i) => ({ initials: v.initials, color: v.color, ml: i === 0 ? '0' : '-7px' })),
        spray: !!r.spray, feet: r.feet || '', matchLabel: r.matching ? 'Matching allowed' : 'No matching',
        hasPhoto: !!r.photo, noPhoto: !r.photo, hasMap: hs.length > 0, noMap: hs.length === 0,
        mapPad: r.photo ? (r.ar * 100).toFixed(2) + '%' : '80%', thumbW: r.photo ? Math.round(thumbH / r.ar) + 'px' : '100%',
        mapHolds: this.holdItems(hs, map, { photo: !!r.photo }), mapSummary: hs.length ? summarize(map) : 'This climb has no holds marked',
        thumbHolds: this.holdItems(hs, map, { photo: !!r.photo, noTags: true, scale: 0.6 }),
        open: () => this.setState({ screen: 'route', selectedId: r.id, vidIdx: 0, draft: '', logOpen: false, videoOpen: false, confirmDelete: false })
      };
    };

    // ----- people: check-ins, plans, friends -----
    const friendIds = {}; db.friendships.forEach((f) => { if (f.user_id === s.meId) friendIds[f.friend_id] = true; });
    const vis = (p) => !s.friendsOnly || p.friend;
    const meP = { name: 'You', initials: myInitials, color: me.color, friend: false };
    const myCheck = db.checkins.find((c) => c.user_id === s.meId && Date.parse(c.ends_at) > s.now);
    const checkedIn = !!myCheck, checkedInAt = checkedIn ? Date.parse(myCheck.started_at) : 0, outAt = checkedIn ? Date.parse(myCheck.ends_at) : 0;
    const today0 = this.dayStart(s.now), nowMin = Math.floor((s.now - today0) / 60000);
    const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const days = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const dt = new Date(today0 + k * 86400000 + 3 * H); const dow = dt.getDay(); const [o, c] = this.hoursFor(dow); const last = c - 30; const min = k === 0 ? Math.max(o, Math.ceil((nowMin + 1) / 15) * 15) : o;
      return { k, dow, o, c, min, max: last, closed: min > last, start: this.dayStart(dt.getTime()), label: k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : WD[dow] + ', ' + MO[dt.getMonth()] + ' ' + dt.getDate(), wd: WD[dow], dn: dt.getDate(), mo: MO[dt.getMonth()], short: k === 0 ? '' : k === 1 ? 'Tomorrow ' : WD[dow] + ' ' + (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' }; });
    const planOf = (ms) => { const k = Math.round((this.dayStart(ms) - today0) / 86400000); return { day: k, min: Math.round((ms - this.dayStart(ms)) / 60000) }; };
    const planText = (ms) => { const p = planOf(ms), d = days[p.day]; return (d ? d.short : '') + this.fmtMin(p.min); };
    const here = db.checkins.filter((c) => c.user_id !== s.meId && Date.parse(c.ends_at) > s.now).map((c) => { const p = prof[c.user_id] || {}; return { name: p.display_name || 'Someone', initials: initials(p.display_name), color: p.avatar_color || '#A9B6CC', friend: !!friendIds[c.user_id], detail: 'Since ' + this.clock(Date.parse(c.started_at)), key: Date.parse(c.started_at) }; }).sort((a, b) => a.key - b.key);
    const hereIds = {}; db.checkins.forEach((c) => { if (Date.parse(c.ends_at) > s.now) hereIds[c.user_id] = true; });
    let going = db.plans.filter((p) => p.user_id !== s.meId && !hereIds[p.user_id] && Date.parse(p.at) > s.now - 30 * 60000).map((p) => { const pr = prof[p.user_id] || {}; return { name: pr.display_name || 'Someone', initials: initials(pr.display_name), color: pr.avatar_color || '#A9B6CC', friend: !!friendIds[p.user_id], time: planText(Date.parse(p.at)), key: Date.parse(p.at) }; });
    const myPlanRow = db.plans.find((p) => p.user_id === s.meId && Date.parse(p.at) > s.now - 30 * 60000);
    const myPlan = myPlanRow && !checkedIn ? planOf(Date.parse(myPlanRow.at)) : null;
    if (myPlan) going = going.concat([{ ...meP, time: planText(Date.parse(myPlanRow.at)), key: Date.parse(myPlanRow.at) }]);
    going.sort((a, b) => a.key - b.key);
    const allHere = checkedIn ? [{ ...meP, detail: 'Since ' + this.clock(checkedInAt) + ' · auto check-out ' + this.clock(outAt) }].concat(here) : here;
    const hereList = allHere.filter((p) => p.name === 'You' || vis(p));
    const goingList = going.filter((p) => p.name === 'You' || vis(p));
    const fh = here.filter((p) => p.friend).map((p) => p.name.split(' ')[0]);
    const friendsHereText = fh.length === 0 ? 'No friends here yet' : fh.length === 1 ? fh[0] + ' is here' : fh.slice(0, -1).join(', ') + ' and ' + fh[fh.length - 1] + ' are here';
    const leftMin = checkedIn ? Math.max(0, Math.round((outAt - s.now) / 60000)) : 0;
    const dSel = days.find((x) => x.k === s.planDay && !x.closed) || days.slice(0, 2).find((x) => !x.closed) || days[2];
    const sVal = Math.min(dSel.max, Math.max(dSel.min, s.planMin == null ? Math.max(dSel.min, Math.min(dSel.max, 1080)) : s.planMin));
    const [oNow, cNow] = this.hoursFor(new Date(s.now).getDay()); const openNow = nowMin >= oNow && nowMin < cNow;
    const planLabel = (p) => { const d = days[p.day] || days[0]; return (p.day === 0 ? 'Today at ' : d.label + ' at ') + this.fmtMin(p.min); };

    // ----- walls, sorting -----
    const all = routes.map(view).sort((a, b) => b.updated - a.updated);
    let routeList = all.filter((r) => (s.wallTab === 'Gym' || r.wall === s.wallTab) && (s.routeFilter === 'all' || r.status === s.routeFilter));
    if (s.routeSort === 'grade') routeList = routeList.slice().sort((a, b) => (s.gradeDir === 'desc' ? b.gym - a.gym : a.gym - b.gym) || b.updated - a.updated);
    if (s.routeSort === 'sent') routeList = routeList.slice().sort((a, b) => b.sends - a.sends || b.updated - a.updated);
    const wallInfo = { 'Kilter Wall': ['#E63B2E', '#2F80ED', '#F7C72B'], 'Kiddy Wall': ['#F06BA8', '#1FA34A', '#F7C72B'], 'Cooked': ['#E63B2E', '#222831', '#F4F1EA'],
      'Wannabe Overhang': ['#7B4FC9', '#2F80ED', '#F4F1EA'], 'Slab of Doom': ['#1FA34A', '#E63B2E', '#222831'], 'Slab of Despair': ['#2F80ED', '#F06BA8', '#F4F1EA'] };
    const cover = (w) => this.url((wallRow[w] || {}).cover_path);
    const liveIn = (w) => all.filter((r) => r.status === 'live' && (w === 'Gym' || r.wall === w)).length;
    const cnt = (n) => n === 0 ? 'No live climbs yet' : n === 1 ? '1 live climb' : n + ' live climbs';
    const openWall = (w) => () => this.setState({ screen: 'routes', wallTab: w, routeFilter: 'live' });
    const walls = Object.keys(wallInfo).map((w, i) => ({ hasPhoto: !!cover(w), photo: cover(w), label: w, h1: wallInfo[w][0], h2: wallInfo[w][1], h3: wallInfo[w][2], flip: i % 2 ? 'scaleX(-1)' : 'none', countLabel: cnt(liveIn(w)), pick: openWall(w) }));
    const heroC = wallInfo[s.wallTab] || ['#E63B2E', '#2F80ED', '#1FA34A'];
    const hero = { h1: heroC[0], h2: heroC[1], h3: heroC[2], flip: 'none', hasPhoto: !!cover(s.wallTab), photo: cover(s.wallTab) };
    const sortChips = [['recent', 'Recent'], ['grade', s.gradeDir === 'desc' ? 'Grade: High' : 'Grade: Low'], ['sent', 'Most sent']].map(([k, l]) => ({
      label: l, on: s.routeSort === k, ...chip(s.routeSort === k), hasArrow: k === 'grade', arrowRot: s.gradeDir === 'desc' ? 'none' : 'rotate(180deg)',
      pick: () => k === 'grade' && s.routeSort === 'grade' ? this.setState({ gradeDir: s.gradeDir === 'desc' ? 'asc' : 'desc' }) : this.setState({ routeSort: k }) }));
    const filterChips = [['live', 'Live', '#34D399'], ['all', 'Both', T.muted], ['down', 'Taken down', '#F87171']].map(([k, l, dot]) => ({ label: l, dot, on: s.routeFilter === k, segBg: s.routeFilter === k ? T.line : 'transparent', segFg: s.routeFilter === k ? T.text : T.muted, pick: () => this.setState({ routeFilter: k }) }));

    // ----- one climb -----
    const emptyRoute = { id: null, name: '', wall: '', color: '#E63B2E', gym: 0, status: 'live', holds: [], ar: 0.75, photo: '', owner: false, t: s.now, logs: [], myLog: null, down: 0, iDown: false, videos: [] };
    const raw = routes.find((r) => r.id === s.selectedId) || emptyRoute;
    const d = view(raw);
    const vi = Math.max(0, Math.min(s.vidIdx, d.vids.length - 1));
    const cur = d.vids[vi] || { id: null, url: '', by: '', byLabel: '', initials: '', color: '#A9B6CC', mine: false, likes: 0, liked: false, comments: [], commentCount: 0, dur: '', agoLabel: '' };
    const v = { ...cur, possessive: cur.mine ? 'your' : (cur.by || 'their').split(' ')[0] + "'s" };
    const ld = s.logDraft;
    const setLd = (patch) => this.setState((st) => ({ logDraft: { ...st.logDraft, ...patch } }));

    // ----- posting -----
    const up = s.up;
    const setUp = (patch) => this.setState((st) => ({ up: { ...st.up, ...patch } }));
    const swatch = (on, hex, name, pick) => ({ hex, name, on, ring: T.bg, outer: on ? T.text : 'transparent', pick });
    const live = all.filter((r) => r.status === 'live');
    const pickList = live.filter((r) => !s.pickColor || r.color === s.pickColor).map((r) => ({ ...r, addTo: () => setUp({ step: 'form', target: r.id, file: null, fileLabel: '' }) }));
    const target = up.target ? all.find((r) => r.id === up.target) : null;
    const q = up.name.trim().toLowerCase();
    const dup = !target && q.length >= 3 ? live.find((r) => r.name.toLowerCase().includes(q) || q.includes(r.name.toLowerCase())) : null;
    const wr = wallRow[up.wall] || {};
    const wallPhoto = up.localPhoto || this.url(wr.photo_path);
    const wpBy = wr.photo_by ? (wr.photo_by === s.meId ? 'Your photo' : 'Photo by ' + ((prof[wr.photo_by] || {}).display_name || 'someone')) : '';
    const scanState = !wallPhoto && up.scan !== 'scanning' && up.scan !== 'uploading' ? 'nophoto' : up.scan;
    const setHold = (id) => this.setState((st) => { const u = st.up, m = { ...u.holds }; if (m[id] === u.mode) delete m[id]; else m[id] = u.mode; return { up: { ...u, holds: m, hist: u.hist.concat([u.holds]) } }; });
    const colorCounts = this.holdColors().map(([n, h]) => ({ n, h, c: up.detected.filter((x) => x.cname === n).length })).filter((x) => x.c > 0);
    const myLogged = routes.filter((r) => r.myLog);
    const resetScan = { scan: 'confirm', aiColor: null, holds: {}, hist: [], handEdit: false, detected: [], localPhoto: null };
    const busy = !!s.busy;

    // ----- community chat -----
    const banOf = (id) => s.bans.find((b) => b.user_id === id && (!b.until || Date.parse(b.until) > s.now));
    const myBan = banOf(s.meId);
    const routeById = {}; all.forEach((r) => { routeById[r.id] = r; });
    const vidById = {}; db.videos.forEach((x) => { vidById[x.id] = x; });
    const dayKey = (ms) => this.dayStart(ms);
    const dayName = (ms) => { const k = Math.round((today0 - dayKey(ms)) / 86400000); return k === 0 ? 'Today' : k === 1 ? 'Yesterday' : new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
    const banText = (b) => !b ? '' : !b.until ? 'Banned from chat' : 'Timed out until ' + this.clock(Date.parse(b.until)) + (dayKey(Date.parse(b.until)) !== today0 ? ' ' + new Date(b.until).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
    const asc = s.chat.slice().sort((a, b) => a.id - b.id);
    const shown = asc.map((m, i) => {
      const prev = asc[i - 1], t0 = Date.parse(m.created_at), mine = m.user_id === s.meId, w = who(m.user_id);
      const same = !!prev && prev.user_id === m.user_id && t0 - Date.parse(prev.created_at) < 5 * 60000 && dayKey(Date.parse(prev.created_at)) === dayKey(t0);
      const cl = m.climb_id != null ? routeById[m.climb_id] : null, vd = m.video_id != null ? vidById[m.video_id] : null;
      const isClimb = m.kind === 'climb' && !!cl, isBeta = m.kind === 'beta' && !!vd, isPhoto = m.kind === 'photo' && !!m.media_path, isVideo = m.kind === 'video' && !!m.media_path;
      const removed = (m.kind === 'climb' && !cl) || (m.kind === 'beta' && !vd);
      const betaClimb = vd ? routeById[vd.climb_id] : null, media = !!(isPhoto || isVideo || isClimb || isBeta || removed);
      return { id: m.id, mine, name: mine ? 'You' : w.by, initials: w.initials, color: w.color, align: mine ? 'flex-end' : 'flex-start', dir: mine ? 'row-reverse' : 'row',
        showAvatar: !mine && !same, avatarSpace: !mine && same, showName: !mine && !same, gap: same ? '3px' : '12px',
        showDay: !prev || dayKey(Date.parse(prev.created_at)) !== dayKey(t0), day: dayName(t0), time: this.clock(t0),
        bg: mine ? WOOD : T.surf, fg: mine ? '#0E1A2F' : T.text, bd: mine ? '#D4B48B' : T.line, pad: media ? '4px' : '9px 13px', textPad: media ? '2px 8px 6px' : '0',
        isPhoto, isVideo, isClimb, isBeta, removed, removedText: m.kind === 'beta' ? 'This beta video was removed' : 'This climb was removed',
        media: this.url(m.media_path), hasText: !!m.body, body: m.body,
        climbName: isClimb ? cl.name : isBeta ? (betaClimb ? betaClimb.name : 'A climb') : '', climbColor: isClimb ? cl.color : '#A9B6CC',
        climbSub: isClimb ? cl.wall + ' · ' + cl.gymLabel + ' · ' + cl.statusLabel : isBeta ? who(vd.user_id).by + (vd.duration ? ' · ' + this.dur(vd.duration) : '') : '',
        betaThumb: isBeta ? this.url(vd.path) + '#t=0.1' : '',
        openPhoto: () => this.setState({ photoOpen: this.url(m.media_path) }),
        openClimb: () => this.setState({ screen: 'route', selectedId: m.climb_id, vidIdx: 0, videoOpen: false, logOpen: false, confirmDelete: false }),
        openBeta: () => { const r = vd && routeById[vd.climb_id]; if (!r) return; const idx = r.vids.findIndex((x) => x.id === vd.id); this.setState({ screen: 'route', selectedId: r.id, vidIdx: Math.max(0, idx), videoOpen: true, logOpen: false, confirmDelete: false }); },
        canManage: mine || isAdmin, openMenu: () => this.setState({ menuMsg: m.id }) };
    });
    const last = asc[asc.length - 1];
    const lastText = (m) => { const n = m.user_id === s.meId ? 'You' : who(m.user_id).by.split(' ')[0]; const k = m.kind;
      return n + ': ' + (k === 'photo' ? 'sent a photo' : k === 'video' ? 'sent a video' : k === 'climb' ? 'shared a climb' : k === 'beta' ? 'shared a beta video' : m.body); };
    const unread = s.chat.filter((m) => m.id > s.lastSeenChat && m.user_id !== s.meId).length;
    const menuM = s.chat.find((m) => m.id === s.menuMsg);
    const mmUser = menuM ? menuM.user_id : null, mmBan = mmUser ? banOf(mmUser) : null, mmW = mmUser ? who(mmUser) : { by: '', initials: '', color: '#A9B6CC' };
    const mmName = mmUser === s.meId ? 'You' : mmW.by;
    const doBan = (uid, until) => this.act('', async () => { this.check(await this.sb.from('chat_bans').upsert({ user_id: uid, until, by_user: s.meId })); });
    const lift = (uid) => this.act('', async () => { this.check(await this.sb.from('chat_bans').delete().eq('user_id', uid)); });
    const timeouts = [['10 min', 10], ['1 hour', 60], ['1 day', 1440]].map(([l, mins]) => ({ label: l, run: () => this.ask('Time out ' + mmW.by + '?', mmW.by + ' won\u2019t be able to send messages for ' + l + '. You can lift it anytime from your admin tools.', 'Time out', () => doBan(mmUser, new Date(Date.now() + mins * 60000).toISOString())) }));
    const sendShare = (row) => this.chatSend(row, 'Sending…');
    const attachItems = s.attachMode === 'climb'
      ? all.filter((r) => r.status === 'live').map((r) => ({ title: r.name, sub: r.wall + ' · ' + r.gymLabel, color: r.color, send: () => sendShare({ kind: 'climb', climb_id: r.id }) }))
      : s.attachMode === 'beta'
        ? db.videos.slice().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).filter((x) => routeById[x.climb_id]).map((x) => { const r = routeById[x.climb_id]; return { title: r.name, sub: 'Beta by ' + (x.user_id === s.meId ? 'you' : who(x.user_id).by) + ' · ' + this.ago(Date.parse(x.created_at)), color: r.color, send: () => sendShare({ kind: 'beta', video_id: x.id, climb_id: x.climb_id }) }; })
        : [];
    const chatFile = (kind) => (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
      if (kind === 'video' && f.size > 1024 * 1024 * 1024) return this.say('That video is over 1 GB. Trim it to just the climb first.');
      this.setState({ attachMode: null });
      this.act(kind === 'photo' ? 'Sending photo…' : 'Preparing video…', async () => {
        const cv = kind === 'photo' ? { blob: await this.shrink(f, 1600), ext: 'jpg' } : await this.compressVideo(f);
        if (kind === 'video') this.setState({ busy: 'Sending video…' });
        const path = await this.putFile(s.meId + '/chat', cv.blob, cv.ext);
        this.check(await this.sb.from('messages').insert({ community: 'Las Rocas', user_id: s.meId, kind, media_path: path, body: s.chatDraft.trim().slice(0, 1000) }));
        this.setState({ chatDraft: '' });
      }); };

    return {
      chatMore: s.chat.length >= s.chatLimit, loadEarlierLabel: 'Load earlier messages',
      loadEarlier: () => { this.setState({ chatLimit: s.chatLimit + 200 }); setTimeout(() => this.refreshChat(), 0); },
      reportOpen: !!s.report, reportTitle: s.report ? s.report.title : '', closeReport: () => this.setState({ report: null }),
      reasonChips: ['Spam', 'Harassment', 'Inappropriate', 'Other'].map((r) => ({ label: r, on: s.reportReason === r, ...chip(s.reportReason === r), pick: () => this.setState({ reportReason: r }) })),
      reportNote: s.reportNote, onReportNote: (e) => this.setState({ reportNote: e.target.value.slice(0, 250) }),
      sendReport: (e) => { e.preventDefault(); if (!s.reportReason) return this.say('Pick a reason first.'); const rp = s.report;
        this.act('Sending report…', async () => {
          this.check(await this.sb.from('reports').insert({ kind: rp.kind, target_id: String(rp.id), reason: (s.reportReason + (s.reportNote.trim() ? ': ' + s.reportNote.trim() : '')).slice(0, 300), reporter: s.meId }));
          this.setState({ report: null }); this.say('Report sent to the admin. Thanks for looking out.');
        }); },
      canReportVideo: !!cur.id && !cur.mine, reportVideo: () => this.setState({ report: { kind: 'video', id: cur.id, title: 'Report video' }, reportReason: null, reportNote: '' }),
      hasReports: isAdmin && db.reports.length > 0, reportCount: db.reports.length, noReports: db.reports.length === 0,
      reportsBanner: db.reports.length === 1 ? '1 new report to review' : db.reports.length + ' new reports to review',
      openReports: () => { this.setState({ screen: 'profile' }); setTimeout(() => { const el = document.getElementById('reports'); if (el) el.scrollIntoView({ block: 'start' }); }, 80); },
      reportList: db.reports.slice().sort((a, b) => b.id - a.id).map((r) => {
        const parts = r.reason.split(': '), reason = parts[0], note = parts.slice(1).join(': ');
        const dismiss = () => this.act('', async () => { this.check(await this.sb.from('reports').delete().eq('id', r.id)); });
        const base = { reason, note, hasNote: !!note, when: this.ago(Date.parse(r.created_at)), by: who(r.reporter).by, dismiss, quote: '', hasQuote: false, canView: false, canRemove: false, removeLabel: '' };
        if (r.kind === 'message') {
          const m = s.chat.find((x) => String(x.id) === r.target_id);
          if (!m) return { ...base, target: 'Chat message', what: 'already deleted or not loaded' };
          const w2 = who(m.user_id);
          return { ...base, target: w2.by, what: m.kind === 'text' ? 'chat message' : 'chat ' + (m.kind === 'beta' ? 'beta share' : m.kind), quote: m.body || (m.kind === 'photo' ? '[photo]' : m.kind === 'video' ? '[video]' : ''), hasQuote: !!(m.body || m.kind === 'photo' || m.kind === 'video'),
            canView: true, view: () => this.setState({ screen: 'chat' }), canRemove: true, removeLabel: 'Delete message',
            remove: () => this.ask('Delete this message?', w2.by + '\u2019s message will be removed for everyone and the report cleared.', 'Delete', () => this.act('', async () => { this.check(await this.sb.from('messages').delete().eq('id', m.id)); this.check(await this.sb.from('reports').delete().eq('id', r.id)); })) };
        }
        if (r.kind === 'video') {
          const vd = db.videos.find((x) => String(x.id) === r.target_id), cl = vd ? routeById[vd.climb_id] : null;
          if (!vd || !cl) return { ...base, target: 'Beta video', what: 'already deleted' };
          const w2 = who(vd.user_id);
          return { ...base, target: w2.by, what: 'beta video on ' + cl.name, canView: true,
            view: () => { const idx = cl.vids.findIndex((x) => x.id === vd.id); this.setState({ screen: 'route', selectedId: cl.id, vidIdx: Math.max(0, idx), videoOpen: true }); },
            canRemove: true, removeLabel: 'Delete video',
            remove: () => this.ask('Delete this video?', w2.by + '\u2019s beta video on ' + cl.name + ' will be removed for everyone and the report cleared.', 'Delete', () => this.act('', async () => { this.check(await this.sb.from('videos').delete().eq('id', vd.id)); this.check(await this.sb.from('reports').delete().eq('id', r.id)); })) };
        }
        return { ...base, target: r.kind, what: 'reported' };
      }),
      isChat: s.screen === 'chat', chatItems: shown.slice().reverse(), chatEmpty: shown.length === 0,
      openChat: () => { const top = s.chat.length ? Math.max.apply(null, s.chat.map((x) => x.id)) : s.lastSeenChat; this.store('ct_chat_seen', top); this.setState({ screen: 'chat', lastSeenChat: top }); this.refreshChat(); },
      chatPreview: last ? lastText(last) : 'Say hi to everyone at Las Rocas', hasUnread: unread > 0, unreadLabel: unread > 99 ? '99+' : String(unread),
      chatSub: db.profiles.length + (db.profiles.length === 1 ? ' member' : ' members') + ' · ' + allHere.length + ' here now',
      canChat: !myBan, chatBlocked: !!myBan, chatBlockedText: myBan ? (myBan.until ? 'You\u2019re timed out until ' + banText(myBan).replace('Timed out until ', '') + '.' : 'An admin removed you from this chat.') : '',
      chatDraft: s.chatDraft, hasChatDraft: !!s.chatDraft.trim(), onChatDraft: (e) => this.setState({ chatDraft: e.target.value }),
      sendChat: (e) => { e.preventDefault(); if (!s.chatDraft.trim() || busy) return; this.chatSend({ kind: 'text' }); },
      openAttach: () => this.setState({ attachMode: 'menu' }), closeAttach: () => this.setState({ attachMode: null }), attachBack: () => this.setState({ attachMode: 'menu' }),
      attachOpen: !!s.attachMode && s.screen === 'chat', attachMenu: s.attachMode === 'menu', attachList: s.attachMode === 'climb' || s.attachMode === 'beta',
      attachTitle: s.attachMode === 'climb' ? 'Share a climb' : s.attachMode === 'beta' ? 'Share beta' : 'Share', attachItems, attachEmpty: attachItems.length === 0,
      attachEmptyText: s.attachMode === 'climb' ? 'No live climbs yet.' : 'No beta videos yet.',
      pickClimbs: () => this.setState({ attachMode: 'climb' }), pickBeta: () => this.setState({ attachMode: 'beta' }),
      onChatPhoto: chatFile('photo'), onChatVideo: chatFile('video'),
      menuOpen: !!menuM && s.screen === 'chat', closeMenu: () => this.setState({ menuMsg: null }),
      mm: { name: mmName, initials: mmW.initials, color: mmW.color, status: mmBan ? banText(mmBan) : menuM ? 'Sent ' + this.clock(Date.parse(menuM.created_at)) : '',
        canDelete: mmUser === s.meId || isAdmin, canReport: mmUser !== s.meId,
        report: () => this.setState({ menuMsg: null, report: { kind: 'message', id: menuM.id, title: 'Report message' }, reportReason: null, reportNote: '' }),
        canMod: isAdmin && mmUser !== s.meId, isBlocked: !!mmBan, notBanned: !mmBan || !!mmBan.until, timeouts,
        del: () => menuM && this.ask('Delete this message?', (mmUser === s.meId ? 'Your' : mmW.by + '\u2019s') + ' message will be removed for everyone. This can\u2019t be undone.', 'Delete', () => this.act('', async () => { this.check(await this.sb.from('messages').delete().eq('id', menuM.id)); })),
        ban: () => this.ask('Ban ' + mmW.by + ' from chat?', mmW.by + ' won\u2019t be able to send messages until you lift the ban in your admin tools. They can still use the rest of the app.', 'Ban', () => doBan(mmUser, null)),
        lift: () => { this.setState({ menuMsg: null }); lift(mmUser); } },
      confirmOpen: !!s.confirm, cf: s.confirm ? { title: s.confirm.title, text: s.confirm.text, btn: s.confirm.btn, cancel: () => this.setState({ confirm: null }), ok: () => { const f = s.confirm.fn; this.setState({ confirm: null }); f(); } } : {},
      photoOpen: !!s.photoOpen, photoOpenUrl: s.photoOpen || '', closePhoto: () => this.setState({ photoOpen: null }),
      shareClimb: () => this.chatSend({ kind: 'climb', climb_id: raw.id }, 'Sharing…').then(() => this.setState({ screen: 'chat' })),
      shareVideo: () => this.chatSend({ kind: 'beta', video_id: cur.id, climb_id: raw.id }, 'Sharing…').then(() => this.setState({ screen: 'chat', videoOpen: false })),
      banList: s.bans.filter((b) => !b.until || Date.parse(b.until) > s.now).map((b) => { const w = who(b.user_id); return { name: w.by, initials: w.initials, color: w.color, status: banText(b), lift: () => lift(b.user_id) }; }),
      noBans: !s.bans.some((b) => !b.until || Date.parse(b.until) > s.now),
      t: T, busy, busyText: s.busy, hasToast: !!s.toast, toast: s.toast, isLoading: s.screen === 'loading',
      isHome: s.screen === 'home', isGym: s.screen === 'gym', isWalls: s.screen === 'walls', isRoutes: s.screen === 'routes', isRoute: s.screen === 'route' && !!raw.id,
      isUploadPick: s.screen === 'upload' && up.step === 'pick', isUploadForm: s.screen === 'upload' && up.step === 'form', isProfile: s.screen === 'profile',
      goHome: go('home'), goRoutes: go('routes'), goWalls: go('walls'), goUpload: go('upload'), goProfile: go('profile'), openGym: go('gym'),
      tabHome: ['home', 'gym'].includes(s.screen) ? T.accText : T.muted, tabRoutes: ['walls', 'routes', 'route'].includes(s.screen) ? T.accText : T.muted,
      tabUpload: s.screen === 'upload' ? T.accText : T.muted, tabProfile: s.screen === 'profile' ? T.accText : T.muted,
      myColor: me.color, myInitials, meName: me.name, meHandle: me.handle, meBio: me.bio, meStyle: me.style,

      hereCount: allHere.length, goingCount: going.length, friendsHereText,
      stack: allHere.slice(0, 4).map((p, i) => ({ initials: p.initials, color: p.color, ml: i === 0 ? '0' : '-8px' })),
      recent: live.slice(0, 2),

      allBg: s.friendsOnly ? 'transparent' : T.line, allFg: s.friendsOnly ? T.muted : T.text,
      frBg: s.friendsOnly ? T.line : 'transparent', frFg: s.friendsOnly ? T.text : T.muted,
      showAll: () => this.setState({ friendsOnly: false }), showFriends: () => this.setState({ friendsOnly: true }),
      checkedIn, notCheckedIn: !checkedIn,
      checkInTime: checkedIn ? this.clock(checkedInAt) : '', checkOutTime: checkedIn ? this.clock(outAt) : '',
      checkInLeft: Math.floor(leftMin / 60) + 'h ' + (leftMin % 60) + 'm', checkInPct: checkedIn ? Math.min(100, (s.now - checkedInAt) / Math.max(1, outAt - checkedInAt) * 100) + '%' : '0%',
      checkIn: () => this.act('Checking in…', async () => {
        const now = Date.now(), ends = Math.min(now + 5 * H, this.closeAt(now));
        this.check(await this.sb.from('checkins').upsert({ user_id: s.meId, started_at: new Date(now).toISOString(), ends_at: new Date(ends).toISOString() }));
        this.check(await this.sb.from('plans').delete().eq('user_id', s.meId));
      }),
      checkOut: () => this.act('', async () => { this.check(await this.sb.from('checkins').delete().eq('user_id', s.meId)); }),
      openNow, closedNow: !openNow, closedNote: nowMin < oNow ? 'Opens at ' + this.fmtMin(oNow) + ' today.' : 'Opens tomorrow at ' + this.fmtMin(days[1].o) + '.',
      hasPlan: !!myPlan, noPlan: !myPlan, planText: myPlan ? planLabel(myPlan) : '',
      cancelPlan: () => this.act('', async () => { this.check(await this.sb.from('plans').delete().eq('user_id', s.meId)); }),
      planPrompt: openNow ? 'Or let people know when you’re heading in' : 'Let people know when you’re heading in',
      dayChips: days.slice(0, 2).map((x) => { const on = x === dSel && !s.showLater; return { label: x.label, sub: x.closed ? 'Closed' : x.k === 0 ? 'until ' + this.fmtMin(x.c).replace(':00', '') : WD[x.dow] + ' · ' + this.fmtMin(x.o).replace(':00', ''), on, closed: x.closed, op: x.closed ? 0.45 : 1, ...chip(on), pick: () => this.setState({ planDay: x.k, planMin: null, showLater: false }) }; })
        .concat([(() => { const on = s.showLater || dSel.k >= 2; return { label: 'Later date', sub: dSel.k >= 2 ? dSel.wd + ' ' + dSel.mo + ' ' + dSel.dn : 'Up to a week', on, closed: false, op: 1, ...chip(on), pick: () => this.setState({ showLater: true, planDay: dSel.k >= 2 ? dSel.k : 2, planMin: null }) }; })()]),
      showLater: s.showLater || dSel.k >= 2,
      laterChips: days.slice(2).map((x) => { const on = x === dSel; return { wd: x.wd, dn: x.dn, mo: x.mo, on, ...chip(on), pick: () => this.setState({ planDay: x.k, planMin: null, showLater: true }) }; }),
      dayHours: this.fmtMin(dSel.o) + ' – ' + this.fmtMin(dSel.c), slideMin: dSel.min, slideMax: dSel.max, slideVal: sVal, slideLabel: this.fmtMin(sVal),
      slideMinLabel: this.fmtMin(dSel.min), slideMaxLabel: this.fmtMin(dSel.max),
      onSlide: (e) => this.setState({ planDay: dSel.k, planMin: +e.target.value }),
      planBtnText: planLabel({ day: dSel.k, min: sVal }),
      savePlan: () => this.act('Sharing your plan…', async () => {
        this.check(await this.sb.from('plans').upsert({ user_id: s.meId, at: new Date(dSel.start + sVal * 60000).toISOString() }));
        this.setState({ planDay: null, planMin: null, showLater: false });
      }),
      hereList, goingList, hereShown: hereList.length, goingShown: goingList.length, hereEmpty: hereList.length === 0, goingEmpty: goingList.length === 0,
      hereNone: s.friendsOnly ? 'None of your friends are here right now.' : 'Nobody has checked in yet.',
      goingNone: s.friendsOnly ? 'No friends have planned a session yet.' : 'Nobody has planned a session yet.',

      walls, hero, gymWall: { countLabel: cnt(liveIn('Gym')), pick: openWall('Gym') },
      wallName: s.wallTab, wallSub: s.wallTab === 'Gym' ? 'Every wall at Las Rocas' : 'Las Rocas',
      emptyText: s.routeFilter === 'live' ? 'No live climbs on this wall yet. Tap + to post one.' : s.routeFilter === 'down' ? 'Nothing has been taken down here.' : 'No climbs on this wall yet.',
      sortChips, filterChips, routeList, routesEmpty: routeList.length === 0, routeCount: all.length,
      isGradeSort: s.routeSort === 'grade', gradeDirText: s.gradeDir === 'desc' ? 'highest to lowest' : 'lowest to highest',

      d, v, noComments: cur.comments.length === 0, noVideos: d.vids.length === 0,
      vidGrid: d.vids.map((x, i) => ({ ...x, flip: 'none', aria: (x.mine ? 'Watch your video' : 'Watch ' + x.byLabel + '’s video') + (x.dur ? ', ' + x.dur : ''), open: () => this.setState({ vidIdx: i, videoOpen: true, draft: '' }) })),
      videoOpen: s.videoOpen && s.screen === 'route' && !!cur.id, closeVideo: () => this.setState({ videoOpen: false }),
      vidPos: (vi + 1) + ' of ' + d.vids.length,
      prevVid: () => this.setState({ vidIdx: (vi - 1 + d.vids.length) % d.vids.length, draft: '' }), nextVid: () => this.setState({ vidIdx: (vi + 1) % d.vids.length, draft: '' }),
      canDeleteVideo: cur.mine || isAdmin,
      deleteVideo: () => this.ask('Delete this video?', 'It will be removed from ' + (raw.name || 'this climb') + ' for everyone. This can\u2019t be undone.', 'Delete', () => this.act('Removing video…', async () => { this.check(await this.sb.from('videos').delete().eq('id', cur.id)); this.setState({ vidIdx: 0, videoOpen: false }); })),
      likeBg: cur.liked ? T.accTint : T.surf, likeFg: cur.liked ? T.accText : T.text, likeBd: cur.liked ? T.accLine : T.line, likeFill: cur.liked ? 'currentColor' : 'none',
      toggleLike: () => this.act('', async () => {
        if (cur.liked) this.check(await this.sb.from('video_likes').delete().eq('video_id', cur.id).eq('user_id', s.meId));
        else this.check(await this.sb.from('video_likes').insert({ video_id: cur.id, user_id: s.meId }));
      }),
      hasMyLog: !!raw.myLog, noMyLog: !raw.myLog,
      myLogText: raw.myLog ? this.att(raw.myLog.attempts) + ' · you suggested ' + G[raw.myLog.grade] + (d.mine ? ' (counts 2×)' : '') : '',
      ownerToggle: () => this.act('', async () => { this.check(await this.sb.rpc('set_climb_status', { climb: raw.id, new_status: raw.status === 'live' ? 'down' : 'live' })); }),
      ownerToggleLabel: raw.status === 'live' ? 'Mark taken down' : 'Mark as live', ownerDot: raw.status === 'live' ? '#F87171' : '#34D399',
      downPct: Math.min(100, raw.down / 5 * 100) + '%',
      downHelp: raw.status === 'down' ? 'This climb is marked as taken down.' : 'If 5 climbers say it has been taken down, the status changes automatically.',
      voteDown: () => this.act('', async () => {
        if (raw.iDown) this.check(await this.sb.from('takedown_votes').delete().eq('climb_id', raw.id).eq('user_id', s.meId));
        else this.check(await this.sb.from('takedown_votes').insert({ climb_id: raw.id, user_id: s.meId }));
      }),
      downBtnLabel: raw.iDown ? 'You reported it · undo' : 'This climb has been taken down',
      downBg: raw.iDown ? T.badTint : T.surf2, downFg: raw.iDown ? T.badText : T.text, downBd: raw.iDown ? T.badLine : T.line2,
      draft: s.draft, onDraft: (e) => this.setState({ draft: e.target.value }),
      postComment: (e) => { e.preventDefault(); const t = s.draft.trim(); if (!t || !cur.id) return; this.act('', async () => { this.check(await this.sb.from('comments').insert({ video_id: cur.id, user_id: s.meId, body: t.slice(0, 500) })); this.setState({ draft: '' }); }); },

      logOpen: s.logOpen && s.screen === 'route',
      openLog: () => this.setState({ logOpen: true, logDraft: raw.myLog ? { grade: raw.myLog.grade, attempts: raw.myLog.attempts, file: null, fileLabel: '' } : { grade: raw.gym, attempts: 1, file: null, fileLabel: '' } }),
      closeLog: () => this.setState({ logOpen: false }),
      logGradeChips: G.map((g, i) => ({ label: g, on: ld.grade === i, ...chip(ld.grade === i), pick: () => setLd({ grade: i }) })),
      logWeightText: d.mine ? 'You posted this climb first, so your grade counts as 2 votes.' : 'Your grade counts as 1 vote. Only the first person to post a climb gets 2.',
      logAttLabel: this.att(ld.attempts),
      logAttMinus: () => setLd({ attempts: Math.max(1, ld.attempts - 1) }), logAttPlus: () => setLd({ attempts: Math.min(30, ld.attempts + 1) }),
      onLogVideo: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 1024 * 1024 * 1024) return this.say('That video is over 1 GB. Trim it to just the climb first.'); setLd({ file: f, fileLabel: f.name }); },
      clearLogVideo: () => setLd({ file: null, fileLabel: '' }), hasLogVideo: !!ld.file,
      logVidTitle: ld.file ? 'Video ready to upload' : 'Add a video (optional)', logVidSub: ld.file ? ld.fileLabel : 'It joins the other beta videos for this climb',
      logVidBd: ld.file ? '#34D399' : T.line2, logVidIcon: ld.file ? '#34D399' : '#C98E4E',
      logSaveLabel: busy ? s.busy : raw.myLog ? 'Update log' : 'Log send',
      saveLog: () => this.act(ld.file ? 'Preparing video…' : 'Saving…', async () => {
        if (ld.file) {
          const len = await this.videoLength(ld.file), cv = await this.compressVideo(ld.file);
          this.setState({ busy: 'Uploading video…' });
          const path = await this.putFile(s.meId + '/videos', cv.blob, cv.ext);
          this.check(await this.sb.from('videos').insert({ climb_id: raw.id, user_id: s.meId, path, duration: len }));
        }
        this.check(await this.sb.from('logs').upsert({ climb_id: raw.id, user_id: s.meId, grade: ld.grade, attempts: ld.attempts }));
        this.setState({ logOpen: false, vidIdx: 0 });
      }),
      removeLog: () => this.act('', async () => { this.check(await this.sb.from('logs').delete().eq('climb_id', raw.id).eq('user_id', s.meId)); this.setState({ logOpen: false }); }),

      pickColorChips: [['All', null, T.muted]].concat(this.holdColors().map(([n, h]) => [n, h, h])).map(([l, h, dot]) => ({ label: l, dot, on: s.pickColor === h, ...chip(s.pickColor === h), pick: () => this.setState({ pickColor: h }) })),
      pickList, pickEmpty: pickList.length === 0, pickEmptyText: s.pickColor ? 'No live climbs with that hold color.' : 'No climbs posted yet. Yours will be the first!',
      wallPhotoLabel: wpBy ? wpBy + ' · ' + (wr.photo_at ? new Date(wr.photo_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '') : 'No photo yet',
      hasWallPhoto: !!wallPhoto, noWallPhoto: !wallPhoto, wallPhoto, upPad: wallPhoto ? (up.ar * 100).toFixed(2) + '%' : '60%',
      upHolds: this.holdItems(up.detected, up.holds, { photo: !!wallPhoto, editable: up.handEdit, showAll: up.handEdit || !up.aiColor, onPick: setHold }),
      scanConfirm: scanState === 'confirm', scanNoPhoto: scanState === 'nophoto', scanning: scanState === 'scanning' || scanState === 'uploading', scanDone: scanState === 'done' && !up.handEdit, handEdit: up.handEdit,
      scanningTitle: scanState === 'uploading' ? 'Uploading wall photo…' : 'Scanning the wall…', scanningSub: scanState === 'uploading' ? 'This can take a few seconds' : 'Finding holds and their colors',
      showHandLink: scanState === 'confirm' && !!wallPhoto,
      confirmWall: () => this.scanFrom(wallPhoto),
      onWallPhoto: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        this.setState((st) => ({ up: { ...st.up, ...resetScan, scan: 'uploading' } }));
        (async () => {
          try {
            const blob = await this.shrink(f, 1600), local = URL.createObjectURL(blob);
            const path = await this.putFile(s.meId + '/walls', blob, 'jpg');
            this.check(await this.sb.rpc('set_wall_photo', { wall_name: up.wall, path }));
            await this.refresh();
            this.scanFrom(local, { localPhoto: local, photoPath: path });
          } catch (err) { this.setState((st) => ({ up: { ...st.up, scan: 'confirm' } })); this.say((err && err.message) || 'Upload failed.'); }
        })(); },
      wallTap: (e) => {
        if (!up.handEdit) return;
        const box = e.currentTarget.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * 100, y = (e.clientY - box.top) / box.height * 100;
        const id = 'm' + Date.now();
        this.setState((st) => { const u = st.up; return { up: { ...u, detected: u.detected.concat([{ id, x: +x.toFixed(2), y: +y.toFixed(2), r: 2.6, cname: 'Marked', hex: '#FFFFFF' }]), holds: { ...u.holds, [id]: u.mode }, hist: u.hist.concat([u.holds]) } }; });
      },
      aiQuestion: up.aiColor ? 'Your route: ' + up.aiColor + ' holds. Look right?' : colorCounts.length ? 'Found ' + up.detected.length + ' holds in ' + colorCounts.length + ' colors. Which color is your route?' : 'No colored holds found. Pick your holds by hand.',
      aiColors: colorCounts.map((x) => ({ label: x.n + ' · ' + x.c, hex: x.h, on: up.aiColor === x.n, ...chip(up.aiColor === x.n), pick: () => setUp({ aiColor: x.n, color: x.h, holds: this.autoMap(up.detected, x.n), hist: [] }) })),
      selSummary: summarize(up.holds), handBtnLabel: up.aiColor ? 'Wrong? Edit by hand' : 'Pick by hand',
      startHandEdit: () => setUp({ handEdit: true, scan: 'done' }),
      doneHandEdit: () => setUp({ handEdit: false }),
      undoHold: () => this.setState((st) => { const u = st.up; if (!u.hist.length) return null; return { up: { ...u, holds: u.hist[u.hist.length - 1], hist: u.hist.slice(0, -1) } }; }),
      clearHolds: () => setUp({ holds: {}, hist: up.hist.concat([up.holds]) }),
      modeLabel: { hand: 'Hand', start: 'Start', finish: 'Finish', foot: 'Foot' }[up.mode],
      modeChips: [['hand', 'Hand', '#FFFFFF'], ['start', 'Start', '#22C55E'], ['finish', 'Finish', '#EF4444'], ['foot', 'Foot', '#F7C72B']].map(([k, l, dot]) => ({ label: l, dot, on: up.mode === k, ...chip(up.mode === k), pick: () => setUp({ mode: k }) })),
      upSpray: up.spray, toggleSpray: () => setUp({ spray: !up.spray }), sprayTrack: up.spray ? WOOD : T.line2, sprayKnob: up.spray ? '23px' : '3px',
      feetChips: ['Feet follow hands', 'Any feet', 'Marked feet only', 'No feet (campus)'].map((f) => ({ label: f, on: up.feet === f, ...chip(up.feet === f), pick: () => setUp({ feet: f }) })),
      toggleMatching: () => setUp({ matching: !up.matching }), matchIconBg: up.matching ? '#34D399' : '#F87171',
      matchTitle: up.matching ? 'Matching is allowed' : 'Matching is not allowed', matchSub: up.matching ? 'Hands can match on any hold' : 'Only on the start and finish holds',
      weightBadge: target ? '1×' : '2×', weightNote: target ? 'Your grade counts as 1 vote. The first person who posted this climb gets 2.' : 'You’re posting this climb first, so your grade counts as 2 votes.',
      newClimb: () => setUp({ step: 'form', target: null, ...resetScan }), backToPick: () => setUp({ step: 'pick' }),
      hasTarget: !!target, noTarget: !target, tg: target || {}, formTitle: target ? 'Add your video' : 'New climb',
      dupFound: !!dup, dupName: dup ? dup.name : '', useDup: () => dup && setUp({ target: dup.id }),
      onUpVideo: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 1024 * 1024 * 1024) return this.say('That video is over 1 GB. Trim it to just the climb first.'); setUp({ file: f, fileLabel: f.name }); },
      clearUpVideo: () => setUp({ file: null, fileLabel: '' }), hasUpVideo: !!up.file,
      vidTitle: up.file ? 'Video ready to upload' : 'Add your beta video', vidSub: up.file ? up.fileLabel : 'Show the moves. Big videos are shrunk before uploading.',
      vidBd: up.file ? '#34D399' : T.line2, vidIcon: up.file ? '#34D399' : '#C98E4E',
      upName: up.name, onUpName: (e) => setUp({ name: e.target.value }),
      wallChips: ['Kilter Wall', 'Kiddy Wall', 'Cooked', 'Wannabe Overhang', 'Slab of Doom', 'Slab of Despair'].map((w) => ({ label: w, on: up.wall === w, ...chip(up.wall === w), pick: () => setUp({ wall: w, ...resetScan }) })),
      gymChips: G.map((g, i) => ({ label: g, on: up.gym === i, ...chip(up.gym === i), pick: () => setUp({ gym: i }) })),
      sugChips: G.map((g, i) => ({ label: g, on: up.sug === i, ...chip(up.sug === i), pick: () => setUp({ sug: up.sug === i ? null : i }) })),
      upHasGrade: up.sug != null, upAttLabel: this.att(up.attempts),
      upAttMinus: () => setUp({ attempts: Math.max(1, up.attempts - 1) }), upAttPlus: () => setUp({ attempts: Math.min(30, up.attempts + 1) }),
      postDisabled: !up.file || busy, postBg: up.file && !busy ? WOOD : T.line, postFg: up.file && !busy ? '#0E1A2F' : T.muted,
      postLabel: busy ? s.busy : !up.file ? 'Add a video to post' : target ? 'Add video to ' + target.name : 'Post new climb',
      postRoute: () => {
        if (!up.file || busy) return;
        if (!target && !up.name.trim()) return this.say('Give your climb a name first.');
        this.act('Preparing video…', async () => {
          let climbId = target ? target.id : null;
          if (!target) {
            const sel = up.detected.filter((h) => up.holds[h.id]).map((h) => ({ x: h.x, y: h.y, r: h.r, hex: h.hex, role: up.holds[h.id] }));
            const photoPath = sel.length ? (up.photoPath || wr.photo_path || null) : null;
            const row = this.check(await this.sb.from('climbs').insert({ name: up.name.trim().slice(0, 40), wall: up.wall, color: up.color, gym_grade: up.gym, spray: up.spray, feet: up.spray ? up.feet : null, matching: up.matching,
              hold_map: { ar: up.ar, holds: sel }, wall_photo_path: photoPath, created_by: s.meId }).select().single());
            climbId = row.id;
          }
          const len = await this.videoLength(up.file), cv = await this.compressVideo(up.file);
          this.setState({ busy: 'Uploading video…' });
          const path = await this.putFile(s.meId + '/videos', cv.blob, cv.ext);
          this.check(await this.sb.from('videos').insert({ climb_id: climbId, user_id: s.meId, path, duration: len }));
          if (up.sug != null) this.check(await this.sb.from('logs').upsert({ climb_id: climbId, user_id: s.meId, grade: up.sug, attempts: up.attempts }));
          this.setState({ screen: 'route', selectedId: climbId, vidIdx: 0, up: this.blankUp() });
        });
      },

      hasPhoto: !!me.photo, noPhoto: !me.photo, photoUrl: me.photo, photoBtnLabel: me.photo ? 'Change photo' : 'Upload photo',
      onPhoto: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        this.act('Uploading photo…', async () => { const blob = await this.shrink(f, 600); const path = await this.putFile(s.meId + '/avatar', blob, 'jpg'); this.check(await this.sb.from('profiles').update({ photo_path: path }).eq('id', s.meId)); }); },
      removePhoto: () => this.act('', async () => { this.check(await this.sb.from('profiles').update({ photo_path: null }).eq('id', s.meId)); }),
      friendChips: db.profiles.filter((p) => friendIds[p.id]).map((p) => ({ name: p.display_name, initials: initials(p.display_name), color: p.avatar_color })),
      friendCount: Object.keys(friendIds).length,
      friendDraft: s.friendDraft, onFriendDraft: (e) => this.setState({ friendDraft: e.target.value, friendMsg: '' }),
      hasFriendMsg: !!s.friendMsg, friendMsg: s.friendMsg, friendMsgColor: s.friendOk ? T.ok : T.badText,
      addFriend: (e) => { e.preventDefault(); let q2 = s.friendDraft.trim().toLowerCase(); if (!q2) return; const m = q2.match(/#add-([a-z0-9_]+)/); if (m) q2 = m[1]; this.addFriendByName(q2); },
      inviteLink: location.origin + location.pathname + '#add-' + meP0.username, copyLabel: s.copied ? 'Copied' : 'Copy',
      copyInvite: () => { try { navigator.clipboard && navigator.clipboard.writeText(location.origin + location.pathname + '#add-' + meP0.username); } catch (err) {} this.setState({ copied: true }); clearTimeout(this.copyT); this.copyT = setTimeout(() => this.setState({ copied: false }), 2000); },
      themeChips: [['blue', 'Baby blue', '#A9CDEB'], ['light', 'Light', '#FBF4E8'], ['dark', 'Dark', '#0E1A2E']].map(([k, l, dot]) => ({ label: l, dot, on: s.themeName === k, ...sw(s.themeName === k), pick: () => { try { localStorage.setItem('ct_theme', k); } catch (e) {} this.setState({ themeName: k }); } })),

      isWelcome: s.screen === 'welcome', isAuthForm: s.screen === 'signup' || s.screen === 'login', isSignup: s.screen === 'signup',
      showNav: ['welcome', 'signup', 'login', 'loading', 'chat'].indexOf(s.screen) < 0,
      goSignup: () => this.setState({ screen: 'signup', authErr: '', fPass: '' }), goLogin: () => this.setState({ screen: 'login', authErr: '', fPass: '' }), goWelcome: () => this.setState({ screen: 'welcome', authErr: '' }),
      switchAuth: () => this.setState({ screen: s.screen === 'signup' ? 'login' : 'signup', authErr: '' }),
      switchText: s.screen === 'signup' ? 'Already have an account? Log in' : 'New here? Create an account',
      authTitle: s.screen === 'signup' ? 'Create your account' : 'Welcome back', authSub: s.screen === 'signup' ? 'Takes 30 seconds. Then you’re on the wall.' : 'Log in with your username and password.',
      authBtn: busy ? s.busy : s.screen === 'signup' ? 'Create account' : 'Log in',
      fUser: s.fUser, fName: s.fName, fPass: s.fPass, onFUser: (e) => this.setState({ fUser: e.target.value, authErr: '' }), onFName: (e) => this.setState({ fName: e.target.value, authErr: '' }), onFPass: (e) => this.setState({ fPass: e.target.value, authErr: '' }),
      passType: s.showPass ? 'text' : 'password', passBtn: s.showPass ? 'Hide' : 'Show', togglePass: () => this.setState({ showPass: !s.showPass }), passAuto: s.screen === 'signup' ? 'new-password' : 'current-password',
      keep: s.keep, toggleKeep: () => this.setState({ keep: !s.keep }), keepTrack: s.keep ? '#E6CCAA' : T.line2, keepKnob: s.keep ? '23px' : '3px',
      hasAuthErr: !!s.authErr, authErr: s.authErr,
      submitAuth: (e) => {
        e.preventDefault(); if (busy) return;
        const u = s.fUser.trim().replace(/^@/, '').toLowerCase(), pw = s.fPass, err = (m) => this.setState({ authErr: m, busy: '' }), email = u + '@users.climbtime.app';
        const remember = () => { this.store('ct_nokeep', s.keep ? null : 1); try { sessionStorage.setItem('ct_alive', '1'); } catch (x) {} };
        (async () => {
          this.setState({ busy: s.screen === 'signup' ? 'Creating account…' : 'Logging in…' });
          try {
            if (s.screen === 'signup') {
              if (!/^[a-z0-9_]{3,24}$/.test(u)) return err('Usernames are 3 to 24 letters, numbers or underscores.');
              const dn = s.fName.trim(); if (!dn) return err('Add a display name so people know who you are.'); if (dn.length > 30) return err('Keep your display name under 30 characters.');
              if (pw.length < 8) return err('Your password needs at least 8 characters.');
              const ok = await this.sb.rpc('username_available', { u });
              if (ok.error) return err(ok.error.message);
              if (ok.data === false) return err('That username is taken. Try another.');
              const res = await this.sb.auth.signUp({ email, password: pw, options: { data: { username: u, display_name: dn } } });
              if (res.error) return err(res.error.message);
              if (!res.data.session) return err('Account made, but Supabase wants an email confirmation. Turn off “Confirm email” in Supabase, then log in.');
              remember(); this.setState({ busy: '' }); await this.afterLogin(res.data.user.id);
            } else {
              const res = await this.sb.auth.signInWithPassword({ email, password: pw });
              if (res.error) return err(/invalid/i.test(res.error.message) ? 'That username or password isn’t right.' : res.error.message);
              remember(); this.setState({ busy: '' }); await this.afterLogin(res.data.user.id);
            }
          } catch (x) { err('Couldn’t reach Climb Time. Check your connection.'); }
        })();
      },
      keepText: this.load('ct_nokeep') ? 'You’ll need to log in next time you open the app' : 'You stay logged in on this device',
      logOut: async () => { await this.sb.auth.signOut(); this.store('ct_nokeep', null); this.setState({ meId: null, db: null, screen: 'welcome', fPass: '' }); },
      isAdmin,
      hasNews: !!((db.announcement[0] || {}).body), newsText: (db.announcement[0] || {}).body || '', newsDraft: s.newsDraft, onNewsDraft: (e) => this.setState({ newsDraft: e.target.value }),
      newsBtn: (db.announcement[0] || {}).body ? 'Update announcement' : 'Post announcement',
      postNews: (e) => { e.preventDefault(); const t = s.newsDraft.trim(); if (!t) return; this.act('', async () => { this.check(await this.sb.rpc('set_announcement', { msg: t.slice(0, 300) })); this.setState({ newsDraft: '' }); }); },
      clearNews: () => this.act('', async () => { this.check(await this.sb.rpc('set_announcement', { msg: '' })); }),
      hasGymPhoto: !!cover('Gym'), gymPhoto: cover('Gym'),
      adminPhotos: ['Gym'].concat(Object.keys(wallInfo)).map((k) => ({ label: k === 'Gym' ? 'Gym cover' : k, aria: 'Upload a photo for ' + k, resetAria: 'Remove the photo for ' + k,
        hasPhoto: !!cover(k), photo: cover(k), status: cover(k) ? 'Your photo' : k === 'Gym' ? 'Home screen and Walls page' : 'Drawing (no photo yet)', btn: cover(k) ? 'Change' : 'Upload',
        upload: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
          this.act('Uploading cover…', async () => { const blob = await this.shrink(f, 1600); const path = await this.putFile('covers', blob, 'jpg'); this.check(await this.sb.rpc('set_wall_cover', { wall_name: k, path })); }); },
        reset: () => this.act('', async () => { this.check(await this.sb.rpc('set_wall_cover', { wall_name: k, path: null })); }) })),
      confirmDelete: s.confirmDelete, askDelete: () => this.setState({ confirmDelete: true }), cancelDelete: () => this.setState({ confirmDelete: false }),
      doDelete: () => this.act('Removing climb…', async () => { this.check(await this.sb.from('climbs').delete().eq('id', raw.id)); this.setState({ screen: 'routes', confirmDelete: false, videoOpen: false, selectedId: null }); }),
      statSends: myLogged.length,
      statPosted: db.videos.filter((x) => x.user_id === s.meId).length,
      statHardest: myLogged.length ? G[Math.max.apply(null, myLogged.map((r) => r.gym))] : '—',
      avatarChips: [['Wood', '#D9A465'], ['Blue', '#60A5FA'], ['Green', '#34D399'], ['Purple', '#A78BFA'], ['Pink', '#F472B6'], ['Yellow', '#FACC15']].map(([n, h]) => swatch(me.color === h, h, n + ' avatar', () => this.saveProfile({ avatar_color: h }))),
      onName: (e) => this.saveProfile({ display_name: e.target.value.slice(0, 30) }),
      onBio: (e) => this.saveProfile({ bio: e.target.value.slice(0, 200) }),
      styleChips: ['Slab', 'Overhang', 'Crimps', 'Dynos', 'Compression'].map((t) => ({ label: t, on: me.style === t, ...chip(me.style === t), pick: () => this.saveProfile({ style: t }) }))
    };
  }
}
