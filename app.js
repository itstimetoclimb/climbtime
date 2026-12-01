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
      videoOpen: false, themeName: theme, chat: [], bans: [], chatLimit: 200, room: 'Las Rocas', dms: [], reqs: [], blocks: [], settingsOpen: false, pushState: 'off', friendMenu: null, dmSeen: {}, report: null, reportReason: null, reportNote: '', chatDraft: '', attachMode: null, menuMsg: null, replyTo: null, reacts: [], notifs: [], notifTop: null, notifHi: {}, flashMsg: null, fStyle: null, confirm: null, photoOpen: null, lastSeenChat: this.load('ct_chat_seen') || 0, friendDraft: '', friendMsg: '', friendOk: true, copied: false,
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
  blankUp() { return { step: 'pick', target: null, name: '', wall: 'Kilter Wall', color: '#E63B2E', gym: 3, sug: null, attempts: 1, file: null, fileLabel: '', fileDur: null, scan: 'confirm', detected: [], ar: 0.75, aiColor: null, holds: {}, hist: [], handEdit: false, mode: 'hand', spray: false, feet: 'Feet follow hands', matching: true, photoPath: null, localPhoto: null, editId: null }; }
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
  arOf(url, fallback) {
    if (!url) return fallback;
    this.arCache = this.arCache || {};
    const c = this.arCache[url];
    if (typeof c === 'number') return c;
    if (!c) { this.arCache[url] = 'loading'; const im = new Image(); im.onload = () => { if (im.naturalWidth) { this.arCache[url] = im.naturalHeight / im.naturalWidth; this.setState({ arTick: (this.state.arTick || 0) + 1 }); } }; im.onerror = () => { this.arCache[url] = fallback; }; im.src = url; }
    return fallback;
  }
  vidUrl(f) { try { return f ? URL.createObjectURL(f) + '#t=0.1' : ''; } catch (e) { return ''; } }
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
  // Finds holds on a wall photo and traces each hold's real outline.
  // 1) sort every pixel into plywood, grey panel, or a hold color; 2) group touching same-color pixels;
  // 3) fold chalky white patches into the hold they sit on; 4) trace and smooth each group's edge.
  detectHolds(img) {
    const W = 320, H = Math.max(40, Math.round(W * img.naturalHeight / img.naturalWidth)), N = W * H;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data, cols = this.holdColors();
    const hh = new Float32Array(N), ss = new Float32Array(N), vv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
      hh[i] = h; ss[i] = mx ? d / mx : 0; vv[i] = mx;
    }
    const wh = [], ws = [];
    for (let i = 0; i < N; i += 3) if (hh[i] >= 15 && hh[i] < 50 && ss[i] > 0.12 && ss[i] < 0.65 && vv[i] > 0.4) { wh.push(hh[i]); ws.push(ss[i]); }
    const med = (a, d) => { if (!a.length) return d; a.sort((x, y) => x - y); return a[a.length >> 1]; };
    const woodH = med(wh, 33), woodS = med(ws, 0.3);
    const lab = new Int8Array(N).fill(-1), soft = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const h = hh[i], s = ss[i], v = vv[i];
      if (v < 0.3 && (s < 0.45 || v < 0.14)) { lab[i] = 8; continue; }
      if (s < 0.14 && v > 0.72) { lab[i] = 7; continue; }
      if (s < 0.2) continue;                                            // grey panels
      if (Math.abs(h - woodH) < 14 && s < woodS + 0.22 && v > 0.35) continue; // plywood
      let k = -1;
      if ((h < 14 || h >= 345) && s > 0.45) k = 0;
      else if (h >= 14 && h < 38 && s > 0.6 && v > 0.5) k = 1;
      else if (h >= 38 && h < 70 && s > 0.45 && v > 0.45) k = 2;
      else if (h >= 70 && h < 170 && s > 0.32 && v > 0.14) k = 3;
      else if (h >= 170 && h < 236 && s > 0.45 && v > 0.25) k = 4;
      else if (h >= 236 && h < 295 && s > 0.3) k = 5;
      else if (h >= 295 && h < 345 && s > 0.3) k = 6;
      lab[i] = k;
    }
    const neutral = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (lab[i] >= 0 && lab[i] !== 7) continue;
      const h = hh[i], s = ss[i], v = vv[i];
      if (Math.abs(h - woodH) < 14 && s >= 0.2 && v > 0.35) continue;
      if ((s < 0.2 && v > 0.4) || (h >= 180 && h < 245 && s < 0.45 && v > 0.28)) neutral[i] = 1;
    }
    { const seen = new Uint8Array(N), st2 = [];
      for (let i = 0; i < N; i++) {
        if (!neutral[i] || seen[i]) continue;
        const list = []; st2.length = 0; st2.push(i); seen[i] = 1;
        while (st2.length) { const j = st2.pop(), x = j % W; list.push(j); [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W].forEach((n) => { if (n >= 0 && n < N && neutral[n] && !seen[n]) { seen[n] = 1; st2.push(n); } }); }
        if (list.length < N * 0.012) list.forEach((j) => { soft[j] = 1; });
      } }
    const morph = (m, grow) => { const o = new Uint8Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let any = !grow; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; const on = xx >= 0 && yy >= 0 && xx < W && yy < H && m[yy * W + xx]; if (grow && on) any = true; if (!grow && !on) any = false; } o[y * W + x] = any ? 1 : 0; } return o; };
    const cid = new Int32Array(N), info = [null], stack = [];
    const minA = 25, maxA = N * 0.05;
    [[0, 1], [2], [3], [4], [5], [6], [8], [7]].forEach((ks) => {
      const k = ks[0];
      let m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = ks.indexOf(lab[i]) >= 0 ? 1 : 0;
      m = morph(morph(m, true), false);
      if (k >= 7) m = morph(morph(m, false), true);
      for (let i = 0; i < N; i++) {
        if (!m[i] || cid[i]) continue;
        const id = info.length, list = []; stack.length = 0; stack.push(i); cid[i] = id;
        while (stack.length) {
          const j = stack.pop(), x = j % W; list.push(j);
          const nb = [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W];
          for (let q = 0; q < 4; q++) { const n = nb[q]; if (n >= 0 && n < N && m[n] && !cid[n]) { cid[n] = id; stack.push(n); } }
        }
        if (list.length < minA || list.length > maxA) { list.forEach((j) => { cid[j] = list.length > maxA ? -1 : 0; }); info.push(null); continue; }
        let kk = k; if (ks.length > 1) { let o = 0; list.forEach((j) => { if (lab[j] === 1) o++; }); if (o > list.length * 0.6) kk = 1; }
        info.push({ k: kk, list });
      }
    });
    // chalk: a white patch touching a colored hold becomes part of that hold
    info.forEach((it, id) => {
      if (!it || it.k !== 7) return;
      const votes = {};
      it.list.forEach((j) => { const x = j % W; [j - 1, j + 1, j - W, j + W, j - 2, j + 2, j - 2 * W, j + 2 * W].forEach((n) => { if (n >= 0 && n < N && Math.abs((n % W) - x) <= 2) { const o = cid[n]; if (o > 0 && o !== id && info[o] && info[o].k !== 7) votes[o] = (votes[o] || 0) + 1; } }); });
      let best = 0, bv = 0; Object.keys(votes).forEach((o) => { if (votes[o] > bv) { bv = votes[o]; best = +o; } });
      if (best && it.list.length < info[best].list.length * 1.5) {
        it.list.forEach((j) => { cid[j] = best; }); info[best].list = info[best].list.concat(it.list); info[id] = null;
        Object.keys(votes).forEach((o) => { o = +o; if (o !== best && info[o] && info[o].k === info[best].k) { info[o].list.forEach((j) => { cid[j] = best; }); info[best].list = info[best].list.concat(info[o].list); info[o] = null; } });
      }
    });
    // grow each hold a few pixels into touching chalk / grey so chalked parts stay inside its outline
    info.forEach((it, id) => { if (it && it.k === 7 && it.list.length < 120) { const near = {}; it.list.forEach((j) => { [j - 3, j + 3, j - 3 * W, j + 3 * W].forEach((n) => { const o = n >= 0 && n < N ? cid[n] : 0; if (o > 0 && o !== id && info[o] && info[o].k !== 7) near[o] = 1; }); }); if (Object.keys(near).length) { it.list.forEach((j) => { cid[j] = 0; }); info[id] = null; } } });
    for (let pass = 0; pass < 9; pass++) {
      const add = [];
      info.forEach((it, id) => { if (!it || it.k === 7) return; it.list.forEach((j) => { const x = j % W; [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W].forEach((n) => { if (n >= 0 && n < N && !cid[n] && soft[n]) { cid[n] = id; add.push([id, n]); } }); }); });
      if (!add.length) break;
      add.forEach(([id, n]) => { info[id].list.push(n); });
    }
    const out = [];
    info.forEach((it, id) => {
      if (!it) return;
      let x0 = W, y0 = H, x1 = 0, y1 = 0, sx = 0, sy = 0;
      it.list.forEach((j) => { const x = j % W, y = (j - x) / W; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; });
      const pad = 3, bw = x1 - x0 + 1 + pad * 2, bh = y1 - y0 + 1 + pad * 2;
      let m = new Uint8Array(bw * bh);
      it.list.forEach((j) => { const x = j % W, y = (j - x) / W; m[(y - y0 + pad) * bw + (x - x0 + pad)] = 1; });
      const mo = (a, grow) => { const o = new Uint8Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { let any = !grow; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; const on = xx >= 0 && yy >= 0 && xx < bw && yy < bh && a[yy * bw + xx]; if (grow && on) any = true; if (!grow && !on) any = false; } o[y * bw + x] = any ? 1 : 0; } return o; };
      m = mo(mo(mo(mo(m, true), true), false), false);
      // fill holes: anything not reachable from the border is inside the hold
      const outside = new Uint8Array(bw * bh), st = [];
      for (let x = 0; x < bw; x++) { st.push(x, (bh - 1) * bw + x); } for (let y = 0; y < bh; y++) { st.push(y * bw, y * bw + bw - 1); }
      while (st.length) { const j = st.pop(); if (j < 0 || j >= bw * bh || outside[j] || m[j]) continue; outside[j] = 1; const x = j % bw; if (x > 0) st.push(j - 1); if (x < bw - 1) st.push(j + 1); st.push(j - bw, j + bw); }
      for (let j = 0; j < bw * bh; j++) if (!outside[j]) m[j] = 1;
      const pts = this.traceOutline(m, bw, bh);
      if (pts.length < 3) return;
      const poly = this.smoothPoly(this.simplify(pts, 1.0)).map(([x, y]) => [+((x + x0 - pad + 0.5) / W * 100).toFixed(2), +((y + y0 - pad + 0.5) / H * 100).toFixed(2)]);
      const n = it.list.length;
      out.push({ id: 'h' + out.length, x: +(sx / n / W * 100).toFixed(2), y: +(sy / n / H * 100).toFixed(2), r: +(Math.sqrt(n / Math.PI) / W * 100).toFixed(2), cname: cols[it.k][0], hex: cols[it.k][1], pts: poly });
    });
    return { holds: out.slice(0, 250), ar: img.naturalHeight / img.naturalWidth };
  }
  traceOutline(m, w, h) {
    let start = -1; for (let i = 0; i < m.length; i++) if (m[i]) { start = i; break; }
    if (start < 0) return [];
    const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
    let x = start % w, y = (start - x) / w, d = 7; const sx = x, sy = y, pts = [];
    for (let guard = 0; guard < 20000; guard++) {
      pts.push([x, y]);
      let moved = false;
      for (let i = 0; i < 8; i++) { const nd = (d + 6 + i) % 8; if (on(x + DX[nd], y + DY[nd])) { x += DX[nd]; y += DY[nd]; d = nd; moved = true; break; } }
      if (!moved || (x === sx && y === sy)) break;
    }
    return pts;
  }
  simplify(pts, eps) {
    if (pts.length < 4) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
      const [a, b] = st.pop(); let best = -1, bd = 0;
      const [ax, ay] = pts[a], [bx, by] = pts[b], L = Math.hypot(bx - ax, by - ay) || 1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L; if (d > bd) { bd = d; best = i; } }
      if (bd > eps && best > 0) { keep[best] = 1; st.push([a, best], [best, b]); }
    }
    return pts.filter((p, i) => keep[i]);
  }
  smoothPoly(p) {
    if (p.length < 4) return p;
    const o = [];
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    return o;
  }
  insidePoly(pts, x, y) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; }
    return inside;
  }
  circlePts(h, ar) { const o = []; for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; o.push([+(h.x + Math.cos(t) * h.r).toFixed(2), +(h.y + Math.sin(t) * h.r / (ar || 0.75)).toFixed(2)]); } return o; }
  autoMap(holds, cname) {
    const pick = holds.filter((x) => x.cname === cname).sort((a, b) => b.y - a.y), map = {};
    pick.forEach((x) => { map[x.id] = 'hand'; });
    if (pick.length) { map[pick[0].id] = 'start'; if (pick.length > 1) map[pick[pick.length - 1].id] = 'finish'; }
    return map;
  }
  // Outlines of the selected holds drawn over a wall photo, with everything else dimmed.
  holdOverlay(holds, map, opts) {
    const col = { hand: '#FFFFFF', start: '#22C55E', finish: '#EF4444', foot: '#F7C72B' };
    const tag = { start: ['Start', '#15803D'], finish: ['Finish', '#DC2626'], foot: ['Foot', '#A16207'] };
    const sel = holds.filter((h) => map[h.id]).map((h) => {
      const pts = h.pts && h.pts.length > 2 ? h.pts : this.circlePts(h, opts.ar), role = map[h.id];
      let top = 100; pts.forEach((p) => { if (p[1] < top) top = p[1]; });
      return { d: 'M' + pts.map((p) => p[0] + ' ' + p[1]).join('L') + 'Z', stroke: col[role], fill: opts.photo ? 'none' : h.hex, sw: opts.thin ? 1.1 : 1.7, ow: opts.thin ? 2 : 3,
        hasTag: !!tag[role] && !opts.noTags, tag: tag[role] ? tag[role][0] : '', tagBg: tag[role] ? tag[role][1] : '', left: Math.min(90, Math.max(10, h.x)) + '%', top: Math.max(4, top) + '%' };
    });
    return { sel, tags: sel.filter((x) => x.hasTag), dim: !!opts.photo && !opts.noDim && sel.length > 0, maskId: 'ctm-' + (opts.key || 'x') };
  }
  // ---------- loading data ----------
  async componentDidMount() {
    try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'open-notifs' && this.state.meId) this.openNotifsNow(); }); } catch (e) {}
    this.timer = setInterval(() => this.setState({ now: Date.now() }), 30000);
    this.poll = setInterval(() => { if (this.state.meId && !document.hidden && !this.state.busy) this.refresh(); }, 20000);
    this.chatPoll = setInterval(() => { if (this.state.screen === 'chat' && !document.hidden) this.refreshChat(); }, 4000);
    this.onVis = () => { if (!document.hidden) { this.checkUpdate(); if (this.state.meId) this.refresh(); } };
    try { if (/[?&]u=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    this.checkUpdate(); this.updPoll = setInterval(() => { if (!document.hidden) this.checkUpdate(); }, 5 * 60000);
    document.addEventListener('visibilitychange', this.onVis);
    try {
      let alive = false; try { alive = !!sessionStorage.getItem('ct_alive'); } catch (e) {}
      if (this.load('ct_nokeep') && !alive) { this.store('ct_nokeep', null); await this.sb.auth.signOut(); }
      const { data } = await this.sb.auth.getSession();
      if (data && data.session) await this.afterLogin(data.session.user.id);
      else this.setState({ screen: 'welcome' });
    } catch (e) { this.setState({ screen: 'welcome' }); this.say('Couldn’t reach Climb Time. Check your connection.'); }
  }
  componentWillUnmount() { clearInterval(this.updPoll); clearInterval(this.timer); clearInterval(this.poll); clearInterval(this.chatPoll); clearTimeout(this.toastT); clearTimeout(this.copyT); clearTimeout(this.saveT); document.removeEventListener('visibilitychange', this.onVis); }
  async afterLogin(uid) {
    this.setState({ meId: uid, dmSeen: this.load('ct_dm_seen_' + uid) || {}, notifTop: null, notifs: [], replyTo: null, reacts: [], menuMsg: null });
    await this.refresh();
    const me = this.state.db && this.state.db.profiles.find((p) => p.id === uid);
    if (!me) { this.setState({ screen: 'welcome' }); this.say('Your profile is missing. Try creating your account again.'); return; }
    this.setState({ screen: 'home', fUser: '', fName: '', fPass: '', authErr: '' });
    if (location.hash === '#notifs') { try { history.replaceState(null, '', location.pathname); } catch (e) {} this.openNotifsNow(); }
    this.checkPush();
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
    await this.refreshNotifs();
    await this.refreshSocial();
    await this.refreshChat();
  }
  notifText(n, prof, climbName) {
    const who = (prof[n.actor_id] || {}).display_name || 'Someone';
    if (n.kind === 'like') return who + ' liked your beta' + (climbName ? ' on ' + climbName : '');
    if (n.kind === 'comment') return who + ' commented on your beta' + (climbName ? ' on ' + climbName : '') + ': “' + n.body + '”';
    if (n.kind === 'reply') return who + ' replied to you: “' + n.body + '”';
    if (n.kind === 'react') return who + ' reacted ' + n.body + ' to your message';
    if (n.kind === 'dm') return who + ' sent you a message: “' + n.body + '”';
    if (n.kind === 'checkin') return who + ' just got to Las Rocas';
    if (n.kind === 'plan') return who + ' is heading in today' + (n.body ? ' at ' + n.body : '');
    if (n.kind === 'request') return who + ' sent you a friend request';
    if (n.kind === 'accept') return who + ' accepted your friend request';
    return who + ' did something';
  }
  async checkUpdate() {
    try {
      if (!window.CT_VER || /localhost|127\.0\.0\.1/.test(location.hostname) && !window.CT_TEST_UPDATE) return;
      const res = await fetch(location.pathname + '?check=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const m = (await res.text()).match(/CT_VER = '(\d+)'/);
      if (!m || m[1] <= window.CT_VER) return;
      const st = this.state, idle = !st.busy && !st.chatDraft && !st.draft && !(st.up && st.up.file) && !st.logOpen && st.screen !== 'upload';
      if (idle && this.resumedFresh !== false) return this.applyUpdate(m[1]);
      this.setState({ updateReady: m[1] });
    } catch (e) {}
  }
  applyUpdate(v) { location.replace(location.pathname + '?u=' + (v || Date.now()) + location.hash); }
  openNotifsNow() {
    const s = this.state, hi = {}; s.notifs.forEach((n) => { if (!n.read) hi[n.id] = true; });
    this.setState({ screen: 'notifs', notifHi: hi, notifBack: s.screen === 'notifs' ? s.notifBack : s.screen, notifs: s.notifs.map((n) => ({ ...n, read: true })), room: 'Las Rocas' });
    if (Object.keys(hi).length) this.sb.from('notifications').update({ read: true }).eq('user_id', s.meId).eq('read', false).then(() => {});
  }
  async refreshNotifs() {
    if (!this.state.meId) return;
    const n = await this.sb.from('notifications').select('*').eq('user_id', this.state.meId).order('created_at', { ascending: false }).limit(60);
    if (n.error) return;
    const list = n.data || [], top = list.length ? Math.max.apply(null, list.map((x) => x.id)) : 0, prev = this.state.notifTop;
    if (prev != null && top > prev && this.state.screen !== 'notifs') {
      const fresh = list.find((x) => x.id === top), db = this.state.db || { profiles: [], climbs: [] };
      const prof = {}; db.profiles.forEach((p) => { prof[p.id] = p; });
      const cl = fresh && fresh.climb_id ? db.climbs.find((c) => c.id === fresh.climb_id) : null;
      if (fresh && !fresh.read) this.say('🔔 ' + this.notifText(fresh, prof, cl && cl.name));
    }
    this.setState({ notifs: list, notifTop: top });
  }
  async refreshChat() {
    const [m, b] = await Promise.all([
      this.sb.from('messages').select('*').eq('community', this.state.room || 'Las Rocas').order('created_at', { ascending: false }).limit(this.state.chatLimit),
      this.sb.from('chat_bans').select('*')
    ]);
    if (m.error) return;
    if ((m.data || []).some((x) => x.community !== (this.state.room || 'Las Rocas'))) return;
    const ids = (m.data || []).map((x) => x.id);
    const rx = ids.length ? await this.sb.from('message_reactions').select('*').in('message_id', ids) : { data: [] };
    const patch = { chat: m.data || [], bans: (b && b.data) || [], reacts: (rx && !rx.error && rx.data) || [] };
    if (this.state.screen === 'chat' && patch.chat.length) { const top = Math.max.apply(null, patch.chat.map((x) => x.id)), room = this.state.room || 'Las Rocas';
      if (room === 'Las Rocas') { if (top > this.state.lastSeenChat) { patch.lastSeenChat = top; this.store('ct_chat_seen', top); } }
      else if (top > (this.state.dmSeen[room] || 0)) { patch.dmSeen = { ...this.state.dmSeen, [room]: top }; this.store('ct_dm_seen_' + this.state.meId, patch.dmSeen); } }
    this.setState(patch);
  }
  ask(title, text, btn, fn) { this.setState({ confirm: { title, text, btn, fn }, menuMsg: null }); }
  async chatSend(row, label) {
    await this.act(label || '', async () => {
      const rt = this.state.replyTo ? { reply_to: this.state.replyTo } : {};
      this.check(await this.sb.from('messages').insert({ community: this.state.room || 'Las Rocas', user_id: this.state.meId, body: this.state.chatDraft.trim().slice(0, 1000), ...rt, ...row }));
      this.setState({ chatDraft: '', attachMode: null, replyTo: null });
    });
  }
  dmRoom(a, b) { return 'dm:' + [a, b].sort().join(':'); }
  async refreshSocial() {
    if (!this.state.meId) return;
    const [r, b, d] = await Promise.all([
      this.sb.from('friend_requests').select('*'),
      this.sb.from('blocks').select('*'),
      this.sb.from('messages').select('*').like('community', 'dm:%').order('created_at', { ascending: false }).limit(400)
    ]);
    const me = this.state.meId;
    this.setState({ reqs: (!r.error && r.data) || [], blocks: (!b.error && (b.data || []).filter((x) => x.user_id === me)) || [], dms: (!d.error && (d.data || []).filter((x) => x.community.indexOf(me) >= 0)) || [] });
  }
  openDM(uid) {
    const room = this.dmRoom(this.state.meId, uid);
    const seen = { ...this.state.dmSeen }; const top = this.state.dms.filter((m) => m.community === room).reduce((a, m) => Math.max(a, m.id), 0); seen[room] = Math.max(seen[room] || 0, top);
    this.store('ct_dm_seen_' + this.state.meId, seen);
    this.setState({ room, chat: [], reacts: [], replyTo: null, menuMsg: null, screen: 'chat', chatBack: this.state.screen, dmSeen: seen, friendMenu: null });
    setTimeout(() => this.refreshChat(), 0);
  }
  leaveChat() {
    const back = this.state.room === 'Las Rocas' ? 'gym' : (this.state.chatBack || 'friends');
    this.setState({ room: 'Las Rocas', chat: [], reacts: [], replyTo: null, menuMsg: null, screen: back });
    setTimeout(() => this.refreshChat(), 0);
  }
  pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  async swReg() { const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; return reg; }
  async checkPush() {
    try {
      if (!this.pushSupported()) return this.setState({ pushState: 'unsupported' });
      if (Notification.permission === 'denied') return this.setState({ pushState: 'denied' });
      const reg = await this.swReg(); const sub = await reg.pushManager.getSubscription();
      if (sub && this.state.meId) { const j = sub.toJSON(); await this.sb.from('push_subs').upsert({ endpoint: j.endpoint, user_id: this.state.meId, p256dh: j.keys.p256dh, auth: j.keys.auth }); }
      this.setState({ pushState: sub ? 'on' : 'off' });
    } catch (e) { this.setState({ pushState: 'off' }); }
  }
  enablePush() {
    if (!this.pushSupported()) return this.say('On iPhone, first add Climb Time to your Home Screen (Share → Add to Home Screen), then open it from there and turn this on.');
    const perm = Notification.requestPermission();
    this.act('Turning on alerts…', async () => {
      if ((await perm) !== 'granted') { this.setState({ pushState: Notification.permission === 'denied' ? 'denied' : 'off' }); return this.say('Alerts are blocked. Allow notifications for Climb Time in your phone’s Settings.'); }
      const reg = await this.swReg();
      const key = 'BOQUpnbjMaIUodNq0MtMvUU6wFguTc8L1TcmNKI0kzLxxBfC9_R3As7zoVmZl4N9x7x760Mktg-shUM4TPSj0kE'.replace(/-/g, '+').replace(/_/g, '/'); const raw = atob(key + '==='.slice((key.length + 3) % 4)); const u8 = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8 });
      const j = sub.toJSON();
      this.check(await this.sb.from('push_subs').upsert({ endpoint: j.endpoint, user_id: this.state.meId, p256dh: j.keys.p256dh, auth: j.keys.auth }));
      this.setState({ pushState: 'on' }); this.say('Phone alerts are on.');
    });
  }
  disablePush() {
    this.act('', async () => {
      const reg = await this.swReg(); const sub = await reg.pushManager.getSubscription();
      if (sub) { await this.sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
      this.setState({ pushState: 'off' });
    });
  }
  async addFriendByName(name) {
    const db = this.state.db, q = name.trim().toLowerCase().replace(/^@/, '');
    const p = db.profiles.find((x) => x.username === q);
    if (!p) return this.setState({ friendMsg: 'No climber found with @' + q + '.', friendOk: false });
    if (p.id === this.state.meId) return this.setState({ friendMsg: 'That’s you!', friendOk: false });
    const me = this.state.meId;
    if (db.friendships.some((f) => f.user_id === me && f.friend_id === p.id)) return this.setState({ friendMsg: p.display_name + ' is already your friend.', friendOk: true, friendDraft: '' });
    if (this.state.blocks.some((b) => b.blocked_id === p.id)) return this.setState({ friendMsg: 'You blocked ' + p.display_name + '. Unblock them first.', friendOk: false });
    if (this.state.reqs.some((r) => r.from_id === me && r.to_id === p.id)) return this.setState({ friendMsg: 'Request already sent to ' + p.display_name + '.', friendOk: true, friendDraft: '' });
    await this.act('', async () => {
      if (this.state.reqs.some((r) => r.from_id === p.id && r.to_id === me)) {
        this.check(await this.sb.rpc('accept_friend', { other: p.id }));
        this.setState({ friendMsg: 'You and ' + p.display_name + ' are now friends.', friendOk: true, friendDraft: '' });
      } else {
        const res = await this.sb.from('friend_requests').insert({ from_id: me, to_id: p.id });
        if (res.error) return this.setState({ friendMsg: /security|policy/i.test(res.error.message) ? 'Can’t send a request to ' + p.display_name + '.' : res.error.message, friendOk: false });
        this.setState({ friendMsg: 'Friend request sent to ' + p.display_name + '.', friendOk: true, friendDraft: '' });
      }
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
    const STYLES = ['Slab', 'Overhang', 'Crimps', 'Dynos', 'Compression'];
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
    const avc = (p) => { const c = (p && p.avatar_color) || '#A9B6CC', u = p && p.photo_path ? this.url(p.photo_path) : ''; return u ? 'url("' + u + '") center/cover no-repeat, ' + c : c; };
    const lum = (h) => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''); if (!m) return 1; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
    const avf = (p) => (lum((p && p.avatar_color) || '#A9B6CC') < 0.5 ? '#FFFFFF' : '#0E1A2F');
    const avi = (p) => (p && p.photo_path ? '' : initials(p && p.display_name));
    const openP = (id) => () => { if (!id) return; if (id === s.meId) return this.setState({ screen: 'profile', videoOpen: false, logOpen: false }); this.setState({ screen: 'person', personId: id, personBack: s.screen === 'person' ? s.personBack : s.screen, videoOpen: false, logOpen: false }); };
    const who = (id) => { const p = prof[id] || { display_name: 'Someone', avatar_color: '#A9B6CC' }; return { by: p.display_name, initials: avi(p), color: avc(p), fg: avf(p), fg: avf(p), ring: (p.avatar_color || '#C98E4E'), openP: openP(id) }; };
    const meAv = avc(meP0), meIni = avi(meP0), meFg = avf(meP0);
    const wallRow = {}; db.walls.forEach((w) => { wallRow[w.name] = w; });
    const sw = (k) => ({ segBg: k ? T.line : 'transparent', segFg: k ? T.text : T.muted });

    // ----- climbs from the database -----
    const routes = db.climbs.map((c) => {
      const hm = c.hold_map && !Array.isArray(c.hold_map) ? c.hold_map : { ar: 0.75, holds: Array.isArray(c.hold_map) ? c.hold_map : [] };
      const videos = db.videos.filter((v) => v.climb_id === c.id).map((v) => ({
        id: v.id, ...who(v.user_id), userId: v.user_id, mine: v.user_id === s.meId, t: Date.parse(v.created_at), dur: this.dur(v.duration), url: this.url(v.path),
        likes: db.video_likes.filter((l) => l.video_id === v.id).length, liked: db.video_likes.some((l) => l.video_id === v.id && l.user_id === s.meId),
        comments: db.comments.filter((x) => x.video_id === v.id).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
          .map((x) => { const w = who(x.user_id); return { id: x.id, who: x.user_id === s.meId ? 'You' : w.by, openP: w.openP, initials: w.initials, color: w.color, fg: w.fg, text: x.body, time: this.ago(Date.parse(x.created_at)) }; })
      }));
      const lg = db.logs.filter((l) => l.climb_id === c.id), mine = lg.find((l) => l.user_id === s.meId), votes = db.takedown_votes.filter((v) => v.climb_id === c.id);
      return { id: c.id, name: c.name, wall: c.wall, color: c.color, gym: c.gym_grade, status: c.status, spray: c.spray, feet: c.feet, matching: c.matching,
        holds: hm.holds || [], ar: this.arOf(this.url(c.wall_photo_path), hm.ar || 0.75), photo: this.url(c.wall_photo_path), photoPath: c.wall_photo_path, createdBy: c.created_by, owner: c.created_by === s.meId, t: Date.parse(c.created_at),
        logs: lg.filter((l) => l.user_id !== s.meId).map((l) => ({ ...who(l.user_id), userId: l.user_id, grade: l.grade, attempts: l.attempts, t: Date.parse(l.created_at) })),
        myLog: mine ? { grade: mine.grade, attempts: mine.attempts, t: Date.parse(mine.created_at) } : null,
        down: votes.length, iDown: votes.some((v) => v.user_id === s.meId), videos };
    });
    const logsOf = (r) => {
      const l = r.logs.map((x) => ({ ...x, mine: false, uploader: x.userId === r.createdBy }));
      if (r.myLog) l.push({ ...r.myLog, by: me.name, initials: meIni, color: meAv, fg: meFg, mine: true, uploader: r.owner, userId: s.meId });
      return l.sort((a, b) => b.t - a.t);
    };
    const summarize = (map) => { const v = Object.values(map); if (!v.length) return 'No holds marked yet'; const n = (k) => v.filter((x) => x === k).length; return v.length + ' holds · ' + n('start') + ' start · ' + n('finish') + ' finish' + (n('foot') ? ' · ' + n('foot') + (n('foot') === 1 ? ' foot' : ' feet') : ''); };
    const view = (r) => {
      const vids = r.videos.slice().sort((a, b) => b.t - a.t).map((v) => ({ ...v, byLabel: v.mine ? 'You' : v.by, initials: v.mine ? meIni : v.initials, color: v.mine ? meAv : v.color, fg: v.mine ? meFg : v.fg, agoLabel: this.ago(v.t), commentCount: v.comments.length, thumb: v.url ? v.url + '#t=0.1' : '' }));
      const logs = logsOf(r);
      let w = 0, sum = 0;
      logs.forEach((l) => { const k = l.uploader ? 2 : 1; w += k; sum += k * l.grade; });
      const sugIdx = w ? Math.round(sum / w) : null, n = vids.length, updated = n ? Math.max(vids[0].t, r.t) : r.t;
      const map = {}; r.holds.forEach((h, i) => { map['k' + i] = h.role || 'hand'; });
      const hs = r.holds.map((h, i) => ({ ...h, id: 'k' + i }));
      const thumbH = 190;
      return {
        ...r, vids, gymLabel: r.gym == null ? 'Spray' : G[r.gym], badge: r.spray ? 'Spray' + (sugIdx != null ? ' · ' + G[sugIdx] : '') : G[r.gym], badgeBg: r.spray ? '#E6CCAA' : T.text, badgeFg: r.spray ? '#0E1A2F' : T.bg, gymSub: r.gym == null ? 'Custom climb, no tag' : 'Set by the gym', sugLabel: sugIdx == null ? '—' : G[sugIdx],
        sends: logs.length, sendsLabel: logs.length === 1 ? '1 send' : logs.length + ' sends',
        recentLogs: logs.slice(0, 5).map((l) => { const vi = vids.findIndex((x) => (l.mine ? x.mine : x.userId === l.userId)); return { name: l.mine ? 'You' : l.by, openP: openP(l.userId), initials: l.initials, color: l.color, fg: l.fg, uploader: l.uploader, attLabel: this.att(l.attempts), gradeLabel: G[l.grade], agoLabel: this.ago(l.t),
          hasVid: vi >= 0, vidLabel: 'Watch ' + (l.mine ? 'your' : l.by + '’s') + ' beta video', openVid: () => this.setState({ vidIdx: vi, videoOpen: true, draft: '' }) }; }),
        statusColor: r.status !== 'down' ? '#34D399' : '#F87171', statusLabel: r.status !== 'down' ? 'Live' : 'Taken down',
        mine: r.owner, notMine: !r.owner, videoCount: n, videoCountLabel: n === 1 ? '1 video' : n + ' videos',
        updated, updatedLabel: 'updated ' + this.ago(updated), firstLabel: this.ago(r.t),
        likes: vids.reduce((a, v) => a + v.likes, 0), commentCount: vids.reduce((a, v) => a + v.comments.length, 0),
        stack: vids.slice(0, 3).map((v, i) => ({ initials: v.initials, color: v.color, fg: v.fg, ml: i === 0 ? '0' : '-7px' })),
        spray: !!r.spray, feet: r.feet || '', matchLabel: r.matching ? 'Matching allowed' : 'No matching',
        hasPhoto: !!r.photo, noPhoto: !r.photo, hasMap: hs.length > 0, noMap: hs.length === 0,
        mapW: r.photo ? 'min(100%, calc(66vh / ' + r.ar.toFixed(3) + '))' : '100%', mapPad: r.photo ? (r.ar * 100).toFixed(2) + '%' : '80%', thumbW: r.photo ? Math.round(thumbH / r.ar) + 'px' : '100%',
        mapOv: this.holdOverlay(hs, map, { photo: !!r.photo, ar: r.ar, key: 'd' + r.id }), mapSummary: hs.length ? summarize(map) : 'This climb has no holds marked',
        thumbOv: this.holdOverlay(hs, map, { photo: !!r.photo, ar: r.ar, noTags: true, noDim: true, thin: true, key: 't' + r.id }),
        open: () => this.setState({ screen: 'route', selectedId: r.id, vidIdx: 0, draft: '', logOpen: false, videoOpen: false, confirmDelete: false })
      };
    };

    // ----- people: check-ins, plans, friends -----
    const friendIds = {}; db.friendships.forEach((f) => { if (f.user_id === s.meId) friendIds[f.friend_id] = true; });
    const vis = (p) => !s.friendsOnly || p.friend;
    const meP = { name: 'You', initials: meIni, color: meAv, fg: meFg, friend: false, openP: openP(s.meId) };
    const myCheck = db.checkins.find((c) => c.user_id === s.meId && Date.parse(c.ends_at) > s.now);
    const checkedIn = !!myCheck, checkedInAt = checkedIn ? Date.parse(myCheck.started_at) : 0, outAt = checkedIn ? Date.parse(myCheck.ends_at) : 0;
    const today0 = this.dayStart(s.now), nowMin = Math.floor((s.now - today0) / 60000);
    const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const days = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const dt = new Date(today0 + k * 86400000 + 3 * H); const dow = dt.getDay(); const [o, c] = this.hoursFor(dow); const last = c - 30; const min = k === 0 ? Math.max(o, Math.ceil((nowMin + 1) / 15) * 15) : o;
      return { k, dow, o, c, min, max: last, closed: min > last, start: this.dayStart(dt.getTime()), label: k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : WD[dow] + ', ' + MO[dt.getMonth()] + ' ' + dt.getDate(), wd: WD[dow], dn: dt.getDate(), mo: MO[dt.getMonth()], short: k === 0 ? '' : k === 1 ? 'Tomorrow ' : WD[dow] + ' ' + (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' }; });
    const planOf = (ms) => { const k = Math.round((this.dayStart(ms) - today0) / 86400000); return { day: k, min: Math.round((ms - this.dayStart(ms)) / 60000) }; };
    const planText = (ms) => { const p = planOf(ms), d = days[p.day]; return (d ? d.short : '') + this.fmtMin(p.min); };
    const here = db.checkins.filter((c) => c.user_id !== s.meId && Date.parse(c.ends_at) > s.now).map((c) => { const p = prof[c.user_id] || {}; return { name: p.display_name || 'Someone', initials: avi(p), color: avc(p), fg: avf(p), openP: openP(c.user_id), friend: !!friendIds[c.user_id], detail: 'Since ' + this.clock(Date.parse(c.started_at)), key: Date.parse(c.started_at) }; }).sort((a, b) => a.key - b.key);
    const hereIds = {}; db.checkins.forEach((c) => { if (Date.parse(c.ends_at) > s.now) hereIds[c.user_id] = true; });
    let going = db.plans.filter((p) => p.user_id !== s.meId && !hereIds[p.user_id] && Date.parse(p.at) > s.now - 30 * 60000).map((p) => { const pr = prof[p.user_id] || {}; return { name: pr.display_name || 'Someone', initials: avi(pr), color: avc(pr), fg: avf(pr), openP: openP(p.user_id), friend: !!friendIds[p.user_id], time: planText(Date.parse(p.at)), key: Date.parse(p.at) }; });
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
    if (s.routeSort === 'grade') routeList = routeList.slice().sort((a, b) => (s.gradeDir === 'desc' ? (b.gym ?? -1) - (a.gym ?? -1) : (a.gym ?? 99) - (b.gym ?? 99)) || b.updated - a.updated);
    if (s.routeSort === 'sent') routeList = routeList.slice().sort((a, b) => b.sends - a.sends || b.updated - a.updated);
    const wallInfo = { 'Kilter Wall': ['#E63B2E', '#2F80ED', '#F7C72B'], 'Kiddy Wall': ['#F06BA8', '#1FA34A', '#F7C72B'], 'Cooked': ['#E63B2E', '#222831', '#F4F1EA'],
      'Wannabe Overhang': ['#7B4FC9', '#2F80ED', '#F4F1EA'], 'Slab of Doom': ['#1FA34A', '#E63B2E', '#222831'], 'Slab of Despair': ['#2F80ED', '#F06BA8', '#F4F1EA'] };
    const cover = (w) => this.url((wallRow[w] || {}).cover_path);
    const liveIn = (w) => all.filter((r) => r.status === 'live' && (w === 'Gym' || r.wall === w)).length;
    const cnt = (n) => n === 0 ? 'No live climbs yet' : n === 1 ? '1 live climb' : n + ' live climbs';
    const openWall = (w) => () => this.setState({ screen: 'routes', wallTab: w, routeFilter: 'live' });
    const coverUp = (k) => (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
      this.act('Uploading cover…', async () => { const blob = await this.shrink(f, 1600); const path = await this.putFile('covers', blob, 'jpg'); this.check(await this.sb.rpc('set_wall_cover', { wall_name: k, path })); }); };
    const walls = Object.keys(wallInfo).map((w, i) => ({ coverUp: coverUp(w), coverAria: 'Change the cover photo for ' + w, hasPhoto: !!cover(w), photo: cover(w), label: w, h1: wallInfo[w][0], h2: wallInfo[w][1], h3: wallInfo[w][2], flip: i % 2 ? 'scaleX(-1)' : 'none', countLabel: cnt(liveIn(w)), pick: openWall(w) }));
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
    const cur = d.vids[vi] || { id: null, url: '', by: '', byLabel: '', initials: '', color: '#A9B6CC', fg: '#0E1A2F', mine: false, likes: 0, liked: false, comments: [], commentCount: 0, dur: '', agoLabel: '' };
    const v = { ...cur, possessive: cur.mine ? 'your' : (cur.by || 'their').split(' ')[0] + "'s" };
    const ld = s.logDraft;
    const setLd = (patch) => this.setState((st) => ({ logDraft: { ...st.logDraft, ...patch } }));

    // ----- posting -----
    const up = s.up;
    const setUp = (patch) => this.setState((st) => ({ up: { ...st.up, ...patch } }));
    const swatch = (on, hex, name, pick) => ({ hex, name, on, ring: T.bg, outer: on ? T.text : 'transparent', pick });
    const live = all.filter((r) => r.status === 'live');
    const pickList = live.filter((r) => !s.pickColor || r.color === s.pickColor).map((r) => ({ ...r, addTo: () => setUp({ step: 'form', target: r.id, file: null, fileLabel: '' }) }));
    const editing = !!up.editId;
    const target = !editing && up.target ? all.find((r) => r.id === up.target) : null;
    const q = up.name.trim().toLowerCase();
    const dup = !target && !editing && q.length >= 3 ? live.find((r) => r.name.toLowerCase().includes(q) || q.includes(r.name.toLowerCase())) : null;
    const wr = wallRow[up.wall] || {};
    const wallPhoto = up.localPhoto || this.url(wr.photo_path);
    const wpBy = wr.photo_by ? (wr.photo_by === s.meId ? 'Your photo' : 'Photo by ' + ((prof[wr.photo_by] || {}).display_name || 'someone')) : '';
    const upAr = up.scan === 'done' && up.detected.length ? up.ar : this.arOf(wallPhoto, up.ar);
    const scanState = !wallPhoto && up.scan !== 'scanning' && up.scan !== 'uploading' ? 'nophoto' : up.scan;
    const setHold = (id) => this.setState((st) => { const u = st.up, m = { ...u.holds }, order = ['hand', 'start', 'finish', 'foot'];
      if (!m[id]) m[id] = u.mode; else { const i = order.indexOf(m[id]); if (i < order.length - 1) m[id] = order[i + 1]; else delete m[id]; }
      return { up: { ...u, holds: m, hist: u.hist.concat([u.holds]) } }; });
    const colorCounts = this.holdColors().map(([n, h]) => ({ n, h, c: up.detected.filter((x) => x.cname === n).length })).filter((x) => x.c > 0);
    const myLogged = routes.filter((r) => r.myLog);
    const resetScan = { scan: 'confirm', aiColor: null, holds: {}, hist: [], handEdit: false, detected: [], localPhoto: null, photoPath: null };
    const busy = !!s.busy;

    // ----- community chat -----
    const banOf = (id) => s.bans.find((b) => b.user_id === id && (!b.until || Date.parse(b.until) > s.now));
    const myBan = banOf(s.meId);
    const routeById = {}; all.forEach((r) => { routeById[r.id] = r; });
    const vidById = {}; db.videos.forEach((x) => { vidById[x.id] = x; });
    const dayKey = (ms) => this.dayStart(ms);
    const dayName = (ms) => { const k = Math.round((today0 - dayKey(ms)) / 86400000); return k === 0 ? 'Today' : k === 1 ? 'Yesterday' : new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
    const banText = (b) => !b ? '' : !b.until ? 'Banned from chat' : 'Timed out until ' + this.clock(Date.parse(b.until)) + (dayKey(Date.parse(b.until)) !== today0 ? ' ' + new Date(b.until).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
    const isDM = (s.room || 'Las Rocas') !== 'Las Rocas';
    const blockedIds = {}; (s.blocks || []).forEach((b) => { blockedIds[b.blocked_id] = true; });
    const dmOther = isDM ? s.room.split(':').slice(1).find((x) => x !== s.meId) : null, dmP = dmOther ? prof[dmOther] : null;
    const asc = s.chat.slice().filter((m) => isDM || !blockedIds[m.user_id]).sort((a, b) => a.id - b.id);
    const rxBy = {}; (s.reacts || []).forEach((r) => { (rxBy[r.message_id] = rxBy[r.message_id] || []).push(r); });
    const msgById = {}; asc.forEach((m) => { msgById[m.id] = m; });
    const snip = (m) => !m ? 'Original message was deleted' : m.body ? m.body : m.kind === 'photo' ? '📷 Photo' : m.kind === 'video' ? '🎥 Video' : m.kind === 'climb' ? '🧗 Shared a climb' : '🎬 Beta video';
    const recent = () => Date.now() - (this.justHeld || 0) < 700;
    const jump = (id) => { const el = document.getElementById('ct-msg-' + id); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); this.setState({ flashMsg: id }); clearTimeout(this.flashT); this.flashT = setTimeout(() => this.setState({ flashMsg: null }), 1600); };
    this.jumpMsg = jump;
    const hold = (id) => ({
      start: () => { clearTimeout(this.holdT); this.holdT = setTimeout(() => { this.justHeld = Date.now(); try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} this.setState({ menuMsg: id }); }, 420); },
      end: () => clearTimeout(this.holdT),
      ctx: (e) => { e.preventDefault(); clearTimeout(this.holdT); this.justHeld = Date.now(); this.setState({ menuMsg: id }); } });
    const groupRx = (list) => { const c = {}; list.forEach((r) => { c[r.emoji] = (c[r.emoji] || 0) + 1; }); const ks = Object.keys(c).sort((a, b) => c[b] - c[a]); return ks.slice(0, 3).join('') + (list.length > 1 ? ' ' + list.length : ''); };
    const shown = asc.map((m, i) => {
      const prev = asc[i - 1], t0 = Date.parse(m.created_at), mine = m.user_id === s.meId, w = who(m.user_id);
      const same = !!prev && prev.user_id === m.user_id && t0 - Date.parse(prev.created_at) < 5 * 60000 && dayKey(Date.parse(prev.created_at)) === dayKey(t0);
      const cl = m.climb_id != null ? routeById[m.climb_id] : null, vd = m.video_id != null ? vidById[m.video_id] : null;
      const isClimb = m.kind === 'climb' && !!cl, isBeta = m.kind === 'beta' && !!vd, isPhoto = m.kind === 'photo' && !!m.media_path, isVideo = m.kind === 'video' && !!m.media_path;
      const removed = (m.kind === 'climb' && !cl) || (m.kind === 'beta' && !vd);
      const betaClimb = vd ? routeById[vd.climb_id] : null, media = !!(isPhoto || isVideo || isClimb || isBeta || removed);
      return { id: m.id, mine, name: mine ? 'You' : w.by, openP: w.openP, initials: w.initials, color: w.color, fg: w.fg, align: mine ? 'flex-end' : 'flex-start', dir: mine ? 'row-reverse' : 'row',
        showAvatar: !mine && !same, avatarSpace: !mine && same, showName: !mine && !same, gap: same ? '3px' : '12px',
        showDay: !prev || dayKey(Date.parse(prev.created_at)) !== dayKey(t0), day: dayName(t0), time: this.clock(t0),
        bg: mine ? WOOD : T.surf, fg: mine ? '#0E1A2F' : T.text, bd: mine ? '#D4B48B' : T.line, pad: media ? '4px' : '9px 13px', textPad: media ? '2px 8px 6px' : '0',
        isPhoto, isVideo, isClimb, isBeta, removed, removedText: m.kind === 'beta' ? 'This beta video was removed' : 'This climb was removed',
        media: this.url(m.media_path), hasText: !!m.body, body: m.body,
        climbName: isClimb ? cl.name : isBeta ? (betaClimb ? betaClimb.name : 'A climb') : '', climbColor: isClimb ? cl.color : '#A9B6CC',
        climbSub: isClimb ? cl.wall + ' · ' + cl.gymLabel + ' · ' + cl.statusLabel : isBeta ? who(vd.user_id).by + (vd.duration ? ' · ' + this.dur(vd.duration) : '') : '',
        betaThumb: isBeta ? this.url(vd.path) + '#t=0.1' : '',
        openPhoto: () => { if (!recent()) this.setState({ photoOpen: this.url(m.media_path) }); },
        openClimb: () => { if (!recent()) this.setState({ screen: 'route', selectedId: m.climb_id, vidIdx: 0, videoOpen: false, logOpen: false, confirmDelete: false }); },
        openBeta: () => { const r = vd && routeById[vd.climb_id]; if (!r || recent()) return; const idx = r.vids.findIndex((x) => x.id === vd.id); this.setState({ screen: 'route', selectedId: r.id, vidIdx: Math.max(0, idx), videoOpen: true, logOpen: false, confirmDelete: false }); },
        canManage: mine || isAdmin, openMenu: () => this.setState({ menuMsg: m.id }),
        domId: 'ct-msg-' + m.id, holdStart: hold(m.id).start, holdEnd: hold(m.id).end, holdCtx: hold(m.id).ctx,
        ring: s.flashMsg === m.id ? '0 0 0 3px #C98E4E' : 'none',
        hasRx: !!(rxBy[m.id] && rxBy[m.id].length), rxText: rxBy[m.id] ? groupRx(rxBy[m.id]) : '', rxSide: mine ? 'left:-10px' : 'right:-10px', rxTop: rxBy[m.id] && rxBy[m.id].length ? '14px' : '0',
        rxMine: !!(rxBy[m.id] || []).find((r) => r.user_id === s.meId), openRx: () => this.setState({ menuMsg: m.id }),
        hasReply: m.reply_to != null, replyHead: (() => { if (m.reply_to == null) return ''; const o = msgById[m.reply_to]; const on = !o ? 'a message' : o.user_id === s.meId ? (mine ? 'yourself' : 'you') : who(o.user_id).by.split(' ')[0]; return (mine ? 'You' : w.by.split(' ')[0]) + ' replied to ' + on; })(),
        replySnip: m.reply_to != null ? snip(msgById[m.reply_to]) : '', jumpReply: () => { if (msgById[m.reply_to]) jump(m.reply_to); } };
    });
    const last = asc[asc.length - 1];
    const lastText = (m) => { const n = m.user_id === s.meId ? 'You' : who(m.user_id).by.split(' ')[0]; const k = m.kind;
      return n + ': ' + (k === 'photo' ? 'sent a photo' : k === 'video' ? 'sent a video' : k === 'climb' ? 'shared a climb' : k === 'beta' ? 'shared a beta video' : m.body); };
    const unread = s.chat.filter((m) => m.id > s.lastSeenChat && m.user_id !== s.meId).length;
    const menuM = s.chat.find((m) => m.id === s.menuMsg);
    const mmUser = menuM ? menuM.user_id : null, mmBan = mmUser ? banOf(mmUser) : null, mmW = mmUser ? who(mmUser) : { by: '', initials: '', color: '#A9B6CC', fg: '#0E1A2F' };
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
        this.check(await this.sb.from('messages').insert({ community: s.room || 'Las Rocas', user_id: s.meId, kind, media_path: path, body: s.chatDraft.trim().slice(0, 1000), ...(s.replyTo ? { reply_to: s.replyTo } : {}) }));
        this.setState({ chatDraft: '', replyTo: null });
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
      isChat: s.screen === 'chat', chatItems: shown.slice().reverse(), chatEmpty: shown.length === 0, chatHasMsgs: shown.length > 0 && !(s.chat.length >= s.chatLimit),
      openChat: () => { const top = s.chat.length ? Math.max.apply(null, s.chat.map((x) => x.id)) : s.lastSeenChat; this.store('ct_chat_seen', top); this.setState({ screen: 'chat', lastSeenChat: top }); this.refreshChat(); },
      chatPreview: last ? lastText(last) : 'Say hi to everyone at Las Rocas', hasUnread: unread > 0, unreadLabel: unread > 99 ? '99+' : String(unread),
      chatSub: isDM ? (dmP ? '@' + dmP.username : '') : db.profiles.length + (db.profiles.length === 1 ? ' member' : ' members') + ' · ' + allHere.length + ' here now',
      chatTitle: isDM ? (dmP ? dmP.display_name : 'Message') : 'Las Rocas', isDM, notDM: !isDM, dmAv: dmP ? avc(dmP) : '#A9B6CC', dmIni: dmP ? avi(dmP) : '', dmFg: avf(dmP), openDmP: openP(dmOther),
      leaveChat: () => this.leaveChat(), chatBackLabel: isDM ? 'Back to friends' : 'Back to Las Rocas',
      canChat: isDM ? !!(dmOther && friendIds[dmOther] && !blockedIds[dmOther]) : !myBan, chatBlocked: isDM ? !(dmOther && friendIds[dmOther] && !blockedIds[dmOther]) : !!myBan, chatBlockedText: isDM ? 'You can only message friends.' : myBan ? (myBan.until ? 'You\u2019re timed out until ' + banText(myBan).replace('Timed out until ', '') + '.' : 'An admin removed you from this chat.') : '',
      chatDraft: s.chatDraft, hasChatDraft: !!s.chatDraft.trim(), onChatDraft: (e) => this.setState({ chatDraft: e.target.value }),
      sendChat: (e) => { e.preventDefault(); if (!s.chatDraft.trim() || busy) return; this.chatSend({ kind: 'text' }); },
      openAttach: () => this.setState({ attachMode: 'menu' }), closeAttach: () => this.setState({ attachMode: null }), attachBack: () => this.setState({ attachMode: 'menu' }),
      attachOpen: !!s.attachMode && s.screen === 'chat', attachMenu: s.attachMode === 'menu', attachList: s.attachMode === 'climb' || s.attachMode === 'beta',
      attachTitle: s.attachMode === 'climb' ? 'Share a climb' : s.attachMode === 'beta' ? 'Share beta' : 'Share', attachItems, attachEmpty: attachItems.length === 0,
      attachEmptyText: s.attachMode === 'climb' ? 'No live climbs yet.' : 'No beta videos yet.',
      pickClimbs: () => this.setState({ attachMode: 'climb' }), pickBeta: () => this.setState({ attachMode: 'beta' }),
      onChatPhoto: chatFile('photo'), onChatVideo: chatFile('video'),
      menuOpen: !!menuM && s.screen === 'chat', closeMenu: () => this.setState({ menuMsg: null }),
      closeMenuBg: (e) => { if (e.target === e.currentTarget && !recent()) this.setState({ menuMsg: null }); },
      ...(() => {
        if (!menuM) return { mx: { emojis: [], reactors: [] } };
        const mine = menuM.user_id === s.meId, list = rxBy[menuM.id] || [], myRx = list.find((r) => r.user_id === s.meId);
        const react = (e) => () => {
          const had = myRx && myRx.emoji === e;
          this.setState((st) => ({ menuMsg: null, reacts: st.reacts.filter((r) => !(r.message_id === menuM.id && r.user_id === s.meId)).concat(had ? [] : [{ message_id: menuM.id, user_id: s.meId, emoji: e, created_at: new Date().toISOString() }]) }));
          (async () => {
            const res = had ? await this.sb.from('message_reactions').delete().eq('message_id', menuM.id).eq('user_id', s.meId)
              : await this.sb.from('message_reactions').upsert({ message_id: menuM.id, user_id: s.meId, emoji: e });
            if (res.error) this.say(/relation|does not exist|schema cache/i.test(res.error.message) ? 'Reactions need the latest database update (update-5.sql).' : res.error.message);
            this.refreshChat();
          })();
        };
        return { mx: {
          align: mine ? 'flex-end' : 'flex-start', bg: mine ? WOOD : T.surf, fg: mine ? '#0E1A2F' : T.text, bd: mine ? '#D4B48B' : T.line,
          name: mine ? 'You' : who(menuM.user_id).by, text: snip(menuM),
          emojis: ['❤️', '👍', '👎', '😂', '‼️', '❓', '🔥', '😮', '😍', '🙌', '💪', '🧗'].map((e) => ({ e, label: 'React ' + e, on: !!myRx && myRx.emoji === e, bg: myRx && myRx.emoji === e ? '#C98E4E' : 'transparent', pick: react(e) })),
          reactors: list.map((r) => ({ emoji: r.emoji, name: r.user_id === s.meId ? 'You' : who(r.user_id).by })), hasReactors: list.length > 0,
          canChat: isDM ? !!(dmOther && friendIds[dmOther]) : !myBan,
          reply: () => { const el = document.getElementById('ct-chat'); if (el) el.focus(); this.setState({ replyTo: menuM.id, menuMsg: null }); },
          canCopy: !!menuM.body, copy: () => { try { navigator.clipboard.writeText(menuM.body); this.say('Copied'); } catch (e) {} this.setState({ menuMsg: null }); } } };
      })(),
      ...(() => {
        const unreadN = s.notifs.filter((n) => !n.read).length;
        const icon = { like: '❤️', comment: '💬', reply: '↩️', dm: '✉️', checkin: '📍', plan: '🕒', request: '👋', accept: '🤝' };
        const items = s.notifs.map((n) => {
          const w = who(n.actor_id), cl = n.climb_id ? routeById[n.climb_id] : null;
          const open = () => {
            if (n.kind === 'checkin' || n.kind === 'plan') return this.setState({ screen: 'gym' });
            if (n.kind === 'request') return this.setState({ screen: 'friends' });
            if (n.kind === 'accept') return openP(n.actor_id)();
            if (n.kind === 'dm') { if (!friendIds[n.actor_id]) return this.say('You’re no longer friends with them.'); this.openDM(n.actor_id); return setTimeout(() => this.jumpMsg && this.jumpMsg(n.message_id), 700); }
            if (n.kind === 'like' || n.kind === 'comment') {
              if (!cl) return this.say('That climb was removed.');
              const idx = cl.vids.findIndex((x) => x.id === n.video_id);
              return this.setState({ screen: 'route', selectedId: cl.id, vidIdx: Math.max(0, idx), videoOpen: idx >= 0, logOpen: false });
            }
            this.setState({ screen: 'chat' }); this.refreshChat().then(() => setTimeout(() => this.jumpMsg && this.jumpMsg(n.message_id), 150));
          };
          return { id: n.id, text: this.notifText(n, prof, cl && cl.name), badge: icon[n.kind] || n.body, when: this.ago(Date.parse(n.created_at)),
            initials: w.initials, color: w.color, fg: w.fg, openP: w.openP, open, hi: !!s.notifHi[n.id], bg: s.notifHi[n.id] ? T.surf2 : T.surf };
        });
        return {
          isNotifs: s.screen === 'notifs', notifItems: items, noNotifs: items.length === 0, hasNotifItems: items.length > 0, hasNotifBadge: unreadN > 0, notifBadge: unreadN > 9 ? '9+' : String(unreadN),
          bellLabel: unreadN ? 'Notifications, ' + unreadN + ' new' : 'Notifications',
          openNotifs: () => this.openNotifsNow(),
          notifsBack: () => this.setState({ screen: s.notifBack || 'home' }),
          clearNotifs: () => this.ask('Clear all notifications?', 'This empties your notifications list.', 'Clear', () => this.act('', async () => { this.check(await this.sb.from('notifications').delete().eq('user_id', s.meId)); this.setState({ notifs: [] }); })) };
      })(),
      replyOpen: !!s.replyTo && s.screen === 'chat', cancelReply: () => this.setState({ replyTo: null }),
      replyBarName: (() => { const o = s.replyTo && msgById[s.replyTo]; return !o ? '' : 'Replying to ' + (o.user_id === s.meId ? 'yourself' : who(o.user_id).by); })(),
      replyBarText: s.replyTo ? snip(msgById[s.replyTo]) : '', chatPlaceholder: s.replyTo ? 'Reply…' : isDM ? 'Message ' + (dmP ? dmP.display_name.split(' ')[0] : '') + '…' : 'Message Las Rocas…',
      mm: { name: mmName, initials: mmW.initials, color: mmW.color, fg: mmW.fg, status: mmBan ? banText(mmBan) : menuM ? 'Sent ' + this.clock(Date.parse(menuM.created_at)) : '',
        canDelete: mmUser === s.meId || isAdmin, canReport: mmUser !== s.meId,
        report: () => this.setState({ menuMsg: null, report: { kind: 'message', id: menuM.id, title: 'Report message' }, reportReason: null, reportNote: '' }),
        canMod: isAdmin && mmUser !== s.meId && !isDM, isBlocked: !!mmBan, notBanned: !mmBan || !!mmBan.until, timeouts,
        del: () => menuM && this.ask('Delete this message?', (mmUser === s.meId ? 'Your' : mmW.by + '\u2019s') + ' message will be removed for everyone. This can\u2019t be undone.', 'Delete', () => this.act('', async () => { this.check(await this.sb.from('messages').delete().eq('id', menuM.id)); })),
        ban: () => this.ask('Ban ' + mmW.by + ' from chat?', mmW.by + ' won\u2019t be able to send messages until you lift the ban in your admin tools. They can still use the rest of the app.', 'Ban', () => doBan(mmUser, null)),
        lift: () => { this.setState({ menuMsg: null }); lift(mmUser); } },
      confirmOpen: !!s.confirm, cf: s.confirm ? { title: s.confirm.title, text: s.confirm.text, btn: s.confirm.btn, cancel: () => this.setState({ confirm: null }), ok: () => { const f = s.confirm.fn; this.setState({ confirm: null }); f(); } } : {},
      photoOpen: !!s.photoOpen, photoOpenUrl: s.photoOpen || '', closePhoto: () => this.setState({ photoOpen: null }),
      shareClimb: () => this.chatSend({ kind: 'climb', climb_id: raw.id }, 'Sharing…').then(() => this.setState({ screen: 'chat' })),
      shareVideo: () => this.chatSend({ kind: 'beta', video_id: cur.id, climb_id: raw.id }, 'Sharing…').then(() => this.setState({ screen: 'chat', videoOpen: false })),
      banList: s.bans.filter((b) => !b.until || Date.parse(b.until) > s.now).map((b) => { const w = who(b.user_id); return { name: w.by, initials: w.initials, color: w.color, fg: w.fg, status: banText(b), lift: () => lift(b.user_id) }; }),
      noBans: !s.bans.some((b) => !b.until || Date.parse(b.until) > s.now),
      t: T, hasUpdate: !!s.updateReady, applyUpdate: () => this.applyUpdate(s.updateReady),
      busy, busyText: s.busy, hasToast: !!s.toast, toast: s.toast, isLoading: s.screen === 'loading',
      isHome: s.screen === 'home', isGym: s.screen === 'gym', isWalls: s.screen === 'walls', isRoutes: s.screen === 'routes', isRoute: s.screen === 'route' && !!raw.id,
      isUploadPick: s.screen === 'upload' && up.step === 'pick', isUploadForm: s.screen === 'upload' && up.step === 'form', isProfile: s.screen === 'profile',
      goHome: go('home'), goRoutes: go('routes'), goWalls: go('walls'), goUpload: go('upload'), goProfile: go('profile'), openGym: go('gym'),
      tabHome: ['home', 'gym', 'profile', 'notifs'].includes(s.screen) ? T.accText : T.muted, tabRoutes: ['walls', 'routes', 'route'].includes(s.screen) ? T.accText : T.muted,
      tabUpload: s.screen === 'upload' ? T.accText : T.muted, tabProfile: s.screen === 'profile' ? T.accText : T.muted,
      myColor: me.color, myRing: me.color || '#C98E4E', myFg: avf(meP0), myInitials, meName: me.name, meHandle: me.handle, meBio: me.bio, meStyle: me.style,

      hereCount: allHere.length, goingCount: going.length, friendsHereText,
      stack: allHere.slice(0, 4).map((p, i) => ({ initials: p.initials, color: p.color, fg: p.fg, ml: i === 0 ? '0' : '-8px' })),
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

      walls, hero, gymWall: { countLabel: cnt(liveIn('Gym')), pick: openWall('Gym'), coverUp: coverUp('Gym') },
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
      openLog: () => this.setState({ logOpen: true, logDraft: raw.myLog ? { grade: raw.myLog.grade, attempts: raw.myLog.attempts, file: null, fileLabel: '' } : { grade: raw.gym ?? 4, attempts: 1, file: null, fileLabel: '' } }),
      closeLog: () => this.setState({ logOpen: false }),
      logGradeChips: G.map((g, i) => ({ label: g, on: ld.grade === i, ...chip(ld.grade === i), pick: () => setLd({ grade: i }) })),
      logWeightText: d.mine ? 'You posted this climb first, so your grade counts as 2 votes.' : 'Your grade counts as 1 vote. Only the first person to post a climb gets 2.',
      logAttLabel: this.att(ld.attempts),
      logAttMinus: () => setLd({ attempts: Math.max(1, ld.attempts - 1) }), logAttPlus: () => setLd({ attempts: Math.min(30, ld.attempts + 1) }),
      onLogVideo: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 1024 * 1024 * 1024) return this.say('That video is over 1 GB. Trim it to just the climb first.'); setLd({ file: f, fileLabel: f.name, fileUrl: this.vidUrl(f) }); },
      clearLogVideo: () => setLd({ file: null, fileLabel: '', fileUrl: '' }), logVidUrl: ld.file ? ld.fileUrl || '' : '', hasLogVideo: !!ld.file,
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
      wallPhotoLabel: editing && up.localPhoto ? 'This climb’s photo' : wpBy ? wpBy + ' · ' + (wr.photo_at ? new Date(wr.photo_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '') : 'No photo yet',
      hasWallPhoto: !!wallPhoto, noWallPhoto: !wallPhoto, wallPhoto, upW: wallPhoto ? 'min(100%, calc(62vh / ' + upAr.toFixed(3) + '))' : '100%', upPad: wallPhoto ? (upAr * 100).toFixed(2) + '%' : '60%',
      upOv: this.holdOverlay(up.detected, up.holds, { photo: !!wallPhoto, ar: up.ar, key: 'up' }),
      tapHint: up.handEdit ? 'Tap a hold to add it. Tap it again to switch: Hand → Start → Finish → Foot → off.' : '',
      scanConfirm: scanState === 'confirm', scanNoPhoto: scanState === 'nophoto', scanning: scanState === 'scanning' || scanState === 'uploading', scanDone: scanState === 'done' && !up.handEdit, handEdit: up.handEdit,
      scanningTitle: scanState === 'uploading' ? 'Uploading wall photo…' : 'Scanning the wall…', scanningSub: scanState === 'uploading' ? 'This can take a few seconds' : 'Finding holds and their colors',
      showHandLink: scanState === 'confirm' && !!wallPhoto,
      confirmWall: () => this.scanFrom(wallPhoto),
      rescanEdit: () => this.ask('Rescan this photo?', 'Your marked holds will be cleared so you can pick them again from the scan.', 'Rescan', () => this.scanFrom(wallPhoto)),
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
        let hit = up.detected.filter((h) => h.pts && h.pts.length > 2 && this.insidePoly(h.pts, x, y)).sort((a, b) => a.r - b.r)[0];
        if (!hit) { const near = up.detected.map((h) => ({ h, d: Math.hypot(h.x - x, (h.y - y) * up.ar) })).sort((a, b) => a.d - b.d)[0]; if (near && near.d < Math.max(2.5, near.h.r * 1.3)) hit = near.h; }
        if (hit) return setHold(hit.id);
        const id = 'm' + Date.now(), nh = { id, x: +x.toFixed(2), y: +y.toFixed(2), r: 2.4, cname: 'Marked', hex: '#FFFFFF' };
        nh.pts = this.circlePts(nh, up.ar);
        this.setState((st) => { const u = st.up; return { up: { ...u, detected: u.detected.concat([nh]), holds: { ...u.holds, [id]: u.mode }, hist: u.hist.concat([u.holds]) } }; });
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
      noSpray: !up.spray, upSpray: up.spray, toggleSpray: () => setUp({ spray: !up.spray }), sprayTrack: up.spray ? WOOD : T.line2, sprayKnob: up.spray ? '23px' : '3px',
      feetChips: ['Feet follow hands', 'Any feet', 'Marked feet only', 'No feet (campus)'].map((f) => ({ label: f, on: up.feet === f, ...chip(up.feet === f), pick: () => setUp({ feet: f }) })),
      toggleMatching: () => setUp({ matching: !up.matching }), matchIconBg: up.matching ? '#34D399' : '#F87171',
      matchTitle: up.matching ? 'Matching is allowed' : 'Matching is not allowed', matchSub: up.matching ? 'Hands can match on any hold' : 'Only on the start and finish holds',
      weightBadge: target ? '1×' : '2×', weightNote: target ? 'Your grade counts as 1 vote. The first person who posted this climb gets 2.' : 'You’re posting this climb first, so your grade counts as 2 votes.',
      newClimb: () => setUp({ step: 'form', target: null, ...resetScan }), backToPick: () => editing ? this.setState({ screen: 'route', selectedId: up.editId, up: this.blankUp() }) : setUp({ step: 'pick' }),
      hasTarget: !!target, noTarget: !target, tg: target || {}, formTitle: editing ? 'Edit climb' : target ? 'Add your video' : 'New climb', formStep: editing ? 'Editing' : 'Step 2 of 2', notEditing: !editing, isEditing: editing,
      dupFound: !!dup, dupName: dup ? dup.name : '', useDup: () => dup && setUp({ target: dup.id }),
      onUpVideo: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 1024 * 1024 * 1024) return this.say('That video is over 1 GB. Trim it to just the climb first.'); setUp({ file: f, fileLabel: f.name, fileUrl: this.vidUrl(f) }); },
      clearUpVideo: () => setUp({ file: null, fileLabel: '', fileUrl: '' }), upVidUrl: up.file ? up.fileUrl || '' : '', noUpVideo: !up.file, hasUpVideo: !!up.file,
      vidTitle: up.file ? 'Video ready to upload' : 'Add your beta video', vidSub: up.file ? up.fileLabel : 'Show the moves. Big videos are shrunk before uploading.',
      vidBd: up.file ? '#34D399' : T.line2, vidIcon: up.file ? '#34D399' : '#C98E4E',
      upName: up.name, onUpName: (e) => setUp({ name: e.target.value }),
      wallChips: ['Kilter Wall', 'Kiddy Wall', 'Cooked', 'Wannabe Overhang', 'Slab of Doom', 'Slab of Despair'].map((w) => ({ label: w, on: up.wall === w, ...chip(up.wall === w), pick: () => setUp({ wall: w, ...resetScan }) })),
      gymChips: G.map((g, i) => ({ label: g, on: up.gym === i, ...chip(up.gym === i), pick: () => setUp({ gym: i }) })),
      sugChips: G.map((g, i) => ({ label: g, on: up.sug === i, ...chip(up.sug === i), pick: () => setUp({ sug: up.sug === i ? null : i }) })),
      upHasGrade: up.sug != null, upAttLabel: this.att(up.attempts),
      upAttMinus: () => setUp({ attempts: Math.max(1, up.attempts - 1) }), upAttPlus: () => setUp({ attempts: Math.min(30, up.attempts + 1) }),
      postDisabled: (!up.file && !editing) || busy, postBg: (up.file || editing) && !busy ? WOOD : T.line, postFg: (up.file || editing) && !busy ? '#0E1A2F' : T.muted,
      postLabel: busy ? s.busy : editing ? 'Save changes' : !up.file ? 'Add a video to post' : target ? 'Add video to ' + target.name : 'Post new climb',
      postRoute: () => {
        if (editing && !busy) {
          if (!up.name.trim()) return this.say('Give your climb a name first.');
          return this.act('Saving changes…', async () => {
            const sel = up.detected.filter((h) => up.holds[h.id]).map((h) => ({ x: h.x, y: h.y, r: h.r, hex: h.hex, role: up.holds[h.id], pts: h.pts }));
            const photoPath = sel.length ? (up.photoPath || wr.photo_path || null) : null;
            this.check(await this.sb.from('climbs').update({ name: up.name.trim().slice(0, 40), wall: up.wall, color: up.color, gym_grade: up.spray ? null : up.gym, spray: up.spray, feet: up.spray ? up.feet : null, matching: up.matching,
              hold_map: { ar: up.ar, holds: sel }, wall_photo_path: photoPath }).eq('id', up.editId));
            this.setState({ screen: 'route', selectedId: up.editId, up: this.blankUp() });
            this.say('Climb updated.');
          });
        }
        if (!up.file || busy) return;
        if (!target && !up.name.trim()) return this.say('Give your climb a name first.');
        this.act('Preparing video…', async () => {
          let climbId = target ? target.id : null;
          if (!target) {
            const sel = up.detected.filter((h) => up.holds[h.id]).map((h) => ({ x: h.x, y: h.y, r: h.r, hex: h.hex, role: up.holds[h.id], pts: h.pts }));
            const photoPath = sel.length ? (up.photoPath || wr.photo_path || null) : null;
            const row = this.check(await this.sb.from('climbs').insert({ name: up.name.trim().slice(0, 40), wall: up.wall, color: up.color, gym_grade: up.spray ? null : up.gym, spray: up.spray, feet: up.spray ? up.feet : null, matching: up.matching,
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
      friendChips: db.profiles.filter((p) => friendIds[p.id]).map((p) => ({ name: p.display_name, initials: avi(p), color: avc(p), fg: avf(p), openP: openP(p.id) })),
      friendCount: Object.keys(friendIds).length,
      friendDraft: s.friendDraft, onFriendDraft: (e) => this.setState({ friendDraft: e.target.value, friendMsg: '' }),
      hasFriendMsg: !!s.friendMsg, friendMsg: s.friendMsg, friendMsgColor: s.friendOk ? T.ok : T.badText,
      addFriend: (e) => { e.preventDefault(); let q2 = s.friendDraft.trim().toLowerCase(); if (!q2) return; const m = q2.match(/#add-([a-z0-9_]+)/); if (m) q2 = m[1]; this.addFriendByName(q2); },
      inviteLink: location.origin + location.pathname + '#add-' + meP0.username, copyLabel: s.copied ? 'Copied' : 'Copy',
      copyInvite: () => { try { navigator.clipboard && navigator.clipboard.writeText(location.origin + location.pathname + '#add-' + meP0.username); } catch (err) {} this.setState({ copied: true }); clearTimeout(this.copyT); this.copyT = setTimeout(() => this.setState({ copied: false }), 2000); },
      themeChips: [['blue', 'Baby blue', '#A9CDEB'], ['light', 'Light', '#FBF4E8'], ['dark', 'Dark', '#0E1A2E']].map(([k, l, dot]) => ({ label: l, dot, on: s.themeName === k, ...sw(s.themeName === k), pick: () => { try { localStorage.setItem('ct_theme', k); } catch (e) {} this.setState({ themeName: k }); } })),

      isWelcome: s.screen === 'welcome', isAuthForm: s.screen === 'signup' || s.screen === 'login', isSignup: s.screen === 'signup', signupStyles: STYLES.map((t) => ({ label: t, on: s.fStyle === t, ...chip(s.fStyle === t), pick: () => this.setState({ fStyle: t, authErr: '' }) })),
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
              if (!s.fStyle) return err('Pick your climbing style so people know what you love.');
              const ok = await this.sb.rpc('username_available', { u });
              if (ok.error) return err(ok.error.message);
              if (ok.data === false) return err('That username is taken. Try another.');
              const res = await this.sb.auth.signUp({ email, password: pw, options: { data: { username: u, display_name: dn } } });
              if (res.error) return err(res.error.message);
              if (!res.data.session) return err('Account made, but Supabase wants an email confirmation. Turn off “Confirm email” in Supabase, then log in.');
              remember(); await this.sb.from('profiles').update({ style: s.fStyle }).eq('id', res.data.user.id); this.setState({ busy: '', fStyle: null }); await this.afterLogin(res.data.user.id);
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
      editClimb: () => {
        const names = {}; this.holdColors().forEach(([n, h]) => { names[h.toLowerCase()] = n; });
        const det = raw.holds.map((h, i) => ({ ...h, id: 'k' + i, cname: names[(h.hex || '').toLowerCase()] || 'Marked', pts: h.pts && h.pts.length > 2 ? h.pts : this.circlePts({ ...h, id: 'k' + i }, raw.ar) }));
        const map = {}; det.forEach((h) => { map[h.id] = h.role || 'hand'; });
        this.setState({ screen: 'upload', logOpen: false, up: { ...this.blankUp(), step: 'form', editId: raw.id, name: raw.name, wall: raw.wall, color: raw.color, gym: raw.gym == null ? 3 : raw.gym,
          spray: !!raw.spray, feet: raw.feet || 'Feet follow hands', matching: raw.matching !== false, ar: raw.ar, detected: det, holds: map,
          scan: raw.photo ? 'done' : 'confirm', handEdit: !!raw.photo, localPhoto: raw.photo || null, photoPath: raw.photoPath || null } });
      },
      ownerDelete: () => this.ask('Delete ' + raw.name + '?', 'This removes the climb and all its beta videos and sends for everyone. It can’t be undone.', 'Delete', () => this.act('Deleting climb…', async () => { this.check(await this.sb.from('climbs').delete().eq('id', raw.id)); this.setState({ screen: 'routes', videoOpen: false, selectedId: null }); })),
      confirmDelete: s.confirmDelete, askDelete: () => this.setState({ confirmDelete: true }), cancelDelete: () => this.setState({ confirmDelete: false }),
      doDelete: () => this.act('Removing climb…', async () => { this.check(await this.sb.from('climbs').delete().eq('id', raw.id)); this.setState({ screen: 'routes', confirmDelete: false, videoOpen: false, selectedId: null }); }),
      myClimbs: all.filter((r) => r.owner).map((r) => ({ ...r, sub: r.wall + ' · ' + r.videoCountLabel + ' · ' + r.firstLabel })), hasMyClimbs: all.some((r) => r.owner), noMyClimbs: !all.some((r) => r.owner),
      ...(() => {
        const pid = s.personId, pp = prof[pid];
        if (s.screen !== 'person' || !pp) return { isPerson: false, ps: {} };
        const theirLogs = db.logs.filter((l) => l.user_id === pid).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
        const theirVids = db.videos.filter((v) => v.user_id === pid);
        const graded = theirLogs.map((l) => l.grade).filter((g) => g != null);
        const isFriend = !!friendIds[pid], ck = db.checkins.find((c) => c.user_id === pid && Date.parse(c.ends_at) > s.now), pl = db.plans.find((x) => x.user_id === pid && Date.parse(x.at) > s.now - 30 * 60000);
        const sends = theirLogs.map((l) => { const r = routeById[l.climb_id]; return r ? { ...r, sub: r.wall + ' · ' + this.att(l.attempts) + ' · ' + this.ago(Date.parse(l.created_at)), badge: G[l.grade] || r.badge, badgeBg: T.text, badgeFg: T.bg } : null; }).filter(Boolean).slice(0, 15);
        const posted = all.filter((r) => r.createdBy === pid).map((r) => ({ ...r, sub: r.wall + ' · ' + r.videoCountLabel + ' · ' + r.firstLabel }));
        return { isPerson: true, ps: {
          name: pp.display_name, handle: '@' + pp.username, style: pp.style || 'All-round', bio: pp.bio || '', hasBio: !!pp.bio,
          av: avc(pp), initials: avi(pp), fg: avf(pp), ring: pp.avatar_color || '#C98E4E', isFriend, notFriend: !isFriend && !(s.reqs || []).some((r) => (r.from_id === s.meId && r.to_id === pid) || (r.from_id === pid && r.to_id === s.meId)) && !(s.blocks || []).some((b) => b.blocked_id === pid), notBlocked: !(s.blocks || []).some((b) => b.blocked_id === pid),
          addFriend: () => this.addFriendByName(pp.username).then(() => this.say(this.state.friendMsg)),
          reqOut: (s.reqs || []).some((r) => r.from_id === s.meId && r.to_id === pid), reqIn: (s.reqs || []).some((r) => r.from_id === pid && r.to_id === s.meId),
          blocked: (s.blocks || []).some((b) => b.blocked_id === pid),
          message: () => this.openDM(pid), block: () => this.blockF && this.blockF(pp),
          unblock: () => this.act('', async () => { this.check(await this.sb.from('blocks').delete().eq('user_id', s.meId).eq('blocked_id', pid)); }),
          removeFriend: () => this.removeF && this.removeF(pp),
          hasStatus: !!(ck || pl), status: ck ? 'At Las Rocas now' : pl ? 'Heading in ' + planText(Date.parse(pl.at)) : '', statusColor: ck ? '#34D399' : '#C98E4E',
          sendsN: theirLogs.length, vidsN: theirVids.length, hardest: graded.length ? G[Math.max.apply(null, graded)] : '—',
          posted, hasPosted: posted.length > 0, sends, hasSends: sends.length > 0, noActivity: !posted.length && !sends.length,
          back: () => this.setState({ screen: s.personBack || 'home' }) } };
      })(),
      ...(() => {
        const me = s.meId, blockedIds = {}; (s.blocks || []).forEach((b) => { blockedIds[b.blocked_id] = true; });
        const lastBy = {}, unreadBy = {};
        (s.dms || []).forEach((m) => { const o = m.community.split(':').slice(1).find((x) => x !== me); if (!o) return;
          if (!lastBy[o] || m.id > lastBy[o].id) lastBy[o] = m;
          if (m.user_id !== me && m.id > (s.dmSeen[m.community] || 0)) unreadBy[o] = (unreadBy[o] || 0) + 1; });
        const statusOf = (uid) => { const ck = db.checkins.find((c) => c.user_id === uid && Date.parse(c.ends_at) > s.now); if (ck) return { t: 'At Las Rocas now', c: '#34D399' };
          const pl = db.plans.find((x) => x.user_id === uid && Date.parse(x.at) > s.now - 30 * 60000); return pl ? { t: 'Heading in ' + planText(Date.parse(pl.at)), c: '#C98E4E' } : null; };
        const preview = (m) => (m.user_id === me ? 'You: ' : '') + (m.body || (m.kind === 'photo' ? 'Sent a photo' : m.kind === 'video' ? 'Sent a video' : m.kind === 'climb' ? 'Shared a climb' : 'Shared beta'));
        const fr = Object.keys(friendIds).map((id) => prof[id]).filter(Boolean).sort((a, b) => ((lastBy[b.id] || {}).id || 0) - ((lastBy[a.id] || {}).id || 0) || a.display_name.localeCompare(b.display_name)).map((p) => {
          const st = statusOf(p.id), lm = lastBy[p.id], un = unreadBy[p.id] || 0;
          return { id: p.id, name: p.display_name, initials: avi(p), color: avc(p), fg: avf(p), openP: openP(p.id),
            sub: lm ? preview(lm) : st ? st.t : '@' + p.username, subWeight: un ? '700' : '400', subColor: un ? T.text : T.muted,
            hasDot: !!st, dot: st ? st.c : 'transparent', hasUnread: un > 0, unread: un > 9 ? '9+' : String(un), when: lm ? this.ago(Date.parse(lm.created_at)) : '',
            message: () => this.openDM(p.id), more: () => this.setState({ friendMenu: p.id }), moreLabel: 'More options for ' + p.display_name };
        });
        const inc = (s.reqs || []).filter((r) => r.to_id === me && prof[r.from_id]).map((r) => { const p = prof[r.from_id];
          return { name: p.display_name, handle: '@' + p.username, initials: avi(p), color: avc(p), fg: avf(p), openP: openP(p.id), when: this.ago(Date.parse(r.created_at)),
            accept: () => this.act('', async () => { this.check(await this.sb.rpc('accept_friend', { other: p.id })); this.say('You and ' + p.display_name + ' are now friends.'); }),
            decline: () => this.act('', async () => { this.check(await this.sb.from('friend_requests').delete().eq('from_id', p.id).eq('to_id', me)); }) }; });
        const out = (s.reqs || []).filter((r) => r.from_id === me && prof[r.to_id]).map((r) => { const p = prof[r.to_id];
          return { name: p.display_name, handle: '@' + p.username, initials: avi(p), color: avc(p), fg: avf(p), openP: openP(p.id),
            cancel: () => this.act('', async () => { this.check(await this.sb.from('friend_requests').delete().eq('from_id', me).eq('to_id', p.id)); }) }; });
        const bl = (s.blocks || []).map((b) => prof[b.blocked_id]).filter(Boolean).map((p) => ({ name: p.display_name, handle: '@' + p.username, initials: avi(p), color: avc(p), fg: avf(p),
          unblock: () => this.act('', async () => { this.check(await this.sb.from('blocks').delete().eq('user_id', me).eq('blocked_id', p.id)); this.say('Unblocked ' + p.display_name + '.'); }) }));
        const fmP = s.friendMenu ? prof[s.friendMenu] : null;
        const removeF = (p) => this.ask('Remove ' + p.display_name + '?', 'You won’t be friends anymore and can’t message each other. You can send a new request later.', 'Remove', () => this.act('', async () => { this.check(await this.sb.rpc('remove_friend', { other: p.id })); this.setState({ friendMenu: null }); }));
        const blockF = (p) => this.ask('Block ' + p.display_name + '?', 'They’ll be removed as a friend, can’t message you or send you requests, and you won’t see their messages in the Las Rocas chat.', 'Block', () => this.act('', async () => { this.check(await this.sb.rpc('block_user', { other: p.id })); this.setState({ friendMenu: null, screen: s.screen === 'person' ? 'friends' : s.screen }); this.say('Blocked ' + p.display_name + '.'); }));
        this.removeF = removeF; this.blockF = blockF;
        const totalUnread = Object.keys(unreadBy).filter((k) => friendIds[k]).reduce((a, k) => a + unreadBy[k], 0);
        const badge = totalUnread + inc.length;
        return {
          isFriends: s.screen === 'friends', goFriends: () => this.setState({ screen: 'friends', logOpen: false, friendMsg: '' }), tabFriends: s.screen === 'friends' ? T.accText : T.muted,
          hasFriendsBadge: badge > 0, friendsBadge: badge > 9 ? '9+' : String(badge), friendsBadgeLabel: badge + ' new',
          friendRows: fr, hasFriendRows: fr.length > 0, noFriendRows: fr.length === 0,
          incoming: inc, hasIncoming: inc.length > 0, outgoing: out, hasOutgoing: out.length > 0, blockedRows: bl, hasBlocked: bl.length > 0,
          fmOpen: !!fmP && s.screen === 'friends', fmName: fmP ? fmP.display_name : '', fmIni: fmP ? avi(fmP) : '', fmColor: fmP ? avc(fmP) : '#A9B6CC', fmFg: avf(fmP),
          fmProfile: () => { const id = s.friendMenu; this.setState({ friendMenu: null }); openP(id)(); }, fmMessage: () => fmP && this.openDM(fmP.id),
          fmRemove: () => fmP && removeF(fmP), fmBlock: () => fmP && blockF(fmP), fmClose: () => this.setState({ friendMenu: null }),
          shareInvite: () => { const url = location.origin + location.pathname + '#add-' + meP0.username;
            if (navigator.share) navigator.share({ title: 'Climb Time', text: 'Add me on Climb Time', url }).catch(() => {}); else { try { navigator.clipboard.writeText(url); this.say('Invite link copied.'); } catch (e) {} } },
          canShare: !!navigator.share,
          // settings sheet
          openSettings: () => this.setState({ settingsOpen: true }), closeSettings: () => this.setState({ settingsOpen: false }), closeSettingsBg: (e) => { if (e.target === e.currentTarget) this.setState({ settingsOpen: false }); },
          settingsOpen: !!s.settingsOpen && s.screen === 'profile',
          pushOn: s.pushState === 'on', pushOff: s.pushState === 'off', pushDenied: s.pushState === 'denied', pushUnsupported: s.pushState === 'unsupported',
          enablePush: () => this.enablePush(), disablePush: () => this.disablePush(),
          notifToggles: [['checkin', 'A friend gets to the gym', 'When they tap I\u2019m at Las Rocas'], ['plan', 'A friend is heading in later today', 'When they plan a time for today'],
            ['dm', 'A friend messages you', 'Direct messages from friends'], ['reply', 'Chat replies and reactions', 'When someone replies or reacts to your message'],
            ['comment', 'Comments on your beta', 'When someone comments on your videos'], ['like', 'Likes on your beta', 'When someone likes your videos'],
            ['request', 'Friend requests', 'New requests and accepted ones']].map(([k, label, sub]) => {
            const prefs = { ...(meRow.notif_prefs || {}), ...((s.meDraft || {}).notif_prefs || {}) }, on = prefs[k] !== false;
            return { label, sub, on, track: on ? '#34D399' : T.line2, knob: on ? '23px' : '3px', toggle: () => this.saveProfile({ notif_prefs: { ...prefs, [k]: !on } }) };
          }) };
      })(),
      statSends: myLogged.length,
      statPosted: db.videos.filter((x) => x.user_id === s.meId).length,
      statHardest: myLogged.some((r) => r.gym != null) ? G[Math.max.apply(null, myLogged.filter((r) => r.gym != null).map((r) => r.gym))] : '—',
      avatarChips: [['Wood', '#D9A465'], ['Black', '#111111'], ['White', '#FFFFFF'], ['Red', '#EF4444'], ['Orange', '#F97316'], ['Yellow', '#FACC15'], ['Green', '#34D399'], ['Teal', '#14B8A6'], ['Blue', '#60A5FA'], ['Navy', '#1E3A8A'], ['Purple', '#A78BFA'], ['Pink', '#F472B6']].map(([n, h]) => swatch(me.color === h, h, n + ' avatar', () => this.saveProfile({ avatar_color: h }))),
      onName: (e) => this.saveProfile({ display_name: e.target.value.slice(0, 30) }),
      onBio: (e) => this.saveProfile({ bio: e.target.value.slice(0, 200) }),
      styleChips: STYLES.map((t) => ({ label: t, on: me.style === t, ...chip(me.style === t), pick: () => this.saveProfile({ style: t }) }))
    };
  }
}
