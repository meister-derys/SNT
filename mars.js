// Rendu de la mission Mars : vue isométrique, animation simple case par case.
const Mars = (() => {
  let toile, ctx, dpr = 1, scene = null, etat = null, jeu = null, a = 30, b = 15, ox = 0, oy = 0;
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const cle = (x, y) => x + "," + y;
  function bruit(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function init(c) {
    toile = c; ctx = c.getContext("2d");
    addEventListener("resize", () => { taille(); });
    requestAnimationFrame(boucle);
  }
  function taille() {
    if (!toile || !toile.clientWidth) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = toile.clientWidth, H = Math.round(W * 0.68);
    if (toile.width !== Math.round(W * dpr)) { toile.width = Math.round(W * dpr); toile.height = Math.round(H * dpr); toile.style.height = H + "px"; }
    if (scene) cadrer();
  }

  // ---------- Scène ----------
  function montrer(monde) {
    const sol = new Set(monde.sol.map(c => cle(...c)));
    const crev = new Set((monde.crevasses || []).map(c => cle(...c)));
    const cases = [...monde.sol, ...(monde.crevasses || [])], poussiere = new Set();
    (monde.devils || []).forEach(p => p.forEach(c => { cases.push(c); poussiere.add(cle(...c)); }));
    const xs = cases.map(c => c[0]), ys = cases.map(c => c[1]);
    scene = {
      monde, sol, crev, poussiere,
      x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, y0: Math.min(...ys) - 1, y1: Math.max(...ys) + 1,
      pads: new Set((monde.pads || []).map(c => cle(...c))),
      leviers: (monde.leviers || []), balises: monde.balises || [], devils: monde.devils || [],
    };
    etat = {
      x: 0, y: 0, ang: 0, cristaux: new Set(monde.cristaux.map(c => cle(...c))), portes: new Set(monde.portes.map(c => cle(...c))),
      ponts: new Set(), actifs: new Set(), energie: monde.energie, temps: 0, tempsVisu: null, bulle: "", lueur: null, choc: false,
    };
    scene.total = etat.cristaux.size;
    jeu = null;
    taille();
  }
  function cadrer() {
    const W = toile.width, H = toile.height, haut = 46 * dpr;
    const { x0, x1, y0, y1 } = scene;
    const sx = (x1 - x0) + (y1 - y0) + 2, sy = (x1 - x0) + (y1 - y0) + 2;
    a = Math.min((W - 20 * dpr) / sx, (H - haut - 30 * dpr) / (sy / 2 + 1.2), 70 * dpr);
    b = a / 2;
    const cx = ((x0 - y1) + (x1 - y0)) / 2, cy = ((x0 + y0) + (x1 + y1)) / 2;
    ox = W / 2 - cx * a; oy = haut + (H - haut) / 2 - cy * b + a * 0.3;
  }
  const P = (gx, gy, z = 0) => [ox + (gx - gy) * a, oy + (gx + gy) * b - z * a];

  // ---------- Dessin de base ----------
  function poly(pts, fond, trait) {
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    if (fond) { ctx.fillStyle = fond; ctx.fill(); }
    if (trait) { ctx.strokeStyle = trait; ctx.lineWidth = Math.max(1, a / 40); ctx.stroke(); }
  }
  const losange = (x, y, z = 0, r = 0.5) => [P(x - r, y - r, z), P(x + r, y - r, z), P(x + r, y + r, z), P(x - r, y + r, z)];
  function bloc(x, y, h, haut, gauche, droite, r = 0.5) {
    poly([P(x - r, y + r, 0), P(x + r, y + r, 0), P(x + r, y + r, h), P(x - r, y + r, h)], gauche);
    poly([P(x + r, y - r, 0), P(x + r, y + r, 0), P(x + r, y + r, h), P(x + r, y - r, h)], droite);
    poly(losange(x, y, h, r), haut);
  }
  const rgb = (r, g, bb, k = 0) => `rgb(${Math.round(r + k)},${Math.round(g + k * 0.6)},${Math.round(bb + k * 0.4)})`;

  function ciel(W, H, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#1b0f12"); g.addColorStop(0.45, "#4a2318"); g.addColorStop(1, "#8a4426");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,240,220,.7)";
    for (let i = 0; i < 40; i++) { const x = bruit(i, 7) * W, y = bruit(i, 9) * H * 0.35; ctx.fillRect(x, y, dpr, dpr); }
    ctx.fillStyle = "rgba(240,210,190,.85)"; ctx.beginPath(); ctx.arc(W * 0.86, H * 0.11, 7 * dpr, 0, 7); ctx.fill();
    ctx.fillStyle = "#3a1c14";
    ctx.beginPath(); ctx.moveTo(0, H * 0.3);
    for (let i = 0; i <= 12; i++) ctx.lineTo(W * i / 12, H * (0.24 + 0.07 * bruit(i, 3)));
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  }

  // ---------- Objets ----------
  // rocher : bloc irrégulier (sommet à 6 côtés), taille et hauteur variables
  function rocher(x, y) {
    const r = 0.3 + 0.17 * bruit(x, y), h = 0.25 + 0.45 * bruit(y + 5, x), k = bruit(y, x) * 20 - 10;
    const dx = (bruit(x, y + 9) - 0.5) * 0.15, dy = (bruit(x + 9, y) - 0.5) * 0.15, cx = x + dx, cy = y + dy;
    const pts = [0, 1, 2, 3, 4, 5].map(i => { const t = i * Math.PI / 3 + bruit(x + i, y) * 0.5, rr = r * (0.8 + 0.3 * bruit(x, y + i)); return [cx + Math.cos(t) * rr, cy + Math.sin(t) * rr]; });
    const o = P(cx + 0.08, cy + 0.08); ctx.fillStyle = "rgba(40,15,8,.35)"; ctx.beginPath(); ctx.ellipse(o[0], o[1], a * r * 1.1, b * r * 1.1, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const p = pts[i], q = pts[(i + 1) % 6];
      if ((p[0] + p[1] + q[0] + q[1]) / 2 < cx + cy - 0.05) continue;
      const clair = (q[0] - p[0]) - (q[1] - p[1]) > 0 ? 0 : 1;
      poly([P(p[0], p[1], 0), P(q[0], q[1], 0), P(q[0], q[1], h * 0.85), P(p[0], p[1], h)], clair ? rgb(112, 52, 32, k) : rgb(86, 38, 24, k));
    }
    poly(pts.map((p, i) => P(p[0], p[1], i % 2 ? h * 0.85 : h)), rgb(160, 82, 52, k), "rgba(60,25,15,.4)");
  }
  function solCase(x, y) {
    const k = bruit(x, y) * 10 - 5;
    poly(losange(x, y), rgb(226, 160, 110, k), "rgba(150,80,45,.35)");
    if (bruit(x * 3, y) > 0.6) { const p = P(x + 0.3 * bruit(x, 1) - 0.15, y + 0.3 * bruit(1, y) - 0.15); ctx.fillStyle = "rgba(170,95,55,.5)"; ctx.beginPath(); ctx.ellipse(p[0], p[1], a * 0.05, b * 0.05, 0, 0, 7); ctx.fill(); }
  }
  function terrain(x, y) {
    const k = bruit(x + 1, y) * 14 - 7;
    poly(losange(x, y), rgb(150, 72, 44, k));
    for (let i = 0; i < 2; i++) if (bruit(x + i * 7, y) > 0.45) { const p = P(x + bruit(x, i) * 0.7 - 0.35, y + bruit(i, y) * 0.7 - 0.35); ctx.fillStyle = "rgba(95,40,22,.6)"; ctx.beginPath(); ctx.ellipse(p[0], p[1], a * 0.05, b * 0.05, 0, 0, 7); ctx.fill(); }
  }
  function crevasse(x, y, pont) {
    poly(losange(x, y, 0, 0.5), "#7a3a22");
    poly(losange(x, y, 0, 0.42), "#140806");
    if (pont) {
      poly(losange(x, y, 0.03, 0.46), "#8d949c", "#4b5157");
      ctx.strokeStyle = "#5c6369"; ctx.lineWidth = Math.max(1, a / 30);
      for (let i = -2; i <= 2; i++) { const p1 = P(x - 0.45, y + i * 0.18, 0.03), p2 = P(x + 0.45, y + i * 0.18, 0.03); ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke(); }
    }
  }
  function panneau(x, y, brille) {
    poly(losange(x, y, 0.02, 0.38), brille ? "#4f86d9" : "#24467e", "#c9d6ee");
    ctx.strokeStyle = "rgba(200,220,255,.5)"; ctx.lineWidth = 1;
    for (const f of [-0.13, 0.13]) { ctx.beginPath(); ctx.moveTo(...P(x + f, y - 0.38, 0.02)); ctx.lineTo(...P(x + f, y + 0.38, 0.02)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(...P(x - 0.38, y + f, 0.02)); ctx.lineTo(...P(x + 0.38, y + f, 0.02)); ctx.stroke(); }
  }
  function base(x, y, t) {
    poly(losange(x, y, 0.01, 0.48), "#7d8a83");
    poly(losange(x, y, 0.02, 0.4), "#3e9b6b");
    const c = P(x, y, 0.02);
    ctx.fillStyle = "#eef0ee"; ctx.beginPath(); ctx.ellipse(c[0], c[1], a * 0.42, b * 0.42, 0, Math.PI, 0); ctx.lineTo(c[0] + a * 0.42, c[1]);
    ctx.ellipse(c[0], c[1] - a * 0.02, a * 0.42, a * 0.4, 0, 0, Math.PI, true); ctx.fill();
    ctx.fillStyle = "#b9c3c8"; ctx.beginPath(); ctx.ellipse(c[0] - a * 0.12, c[1] - a * 0.18, a * 0.08, a * 0.06, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "#9aa3a7"; ctx.lineWidth = a / 30; ctx.beginPath(); ctx.moveTo(c[0] + a * 0.15, c[1] - a * 0.33); ctx.lineTo(c[0] + a * 0.2, c[1] - a * 0.62); ctx.stroke();
    ctx.fillStyle = Math.sin(t / 300) > 0 ? "#6dff9c" : "#2f7a4e"; ctx.beginPath(); ctx.arc(c[0] + a * 0.2, c[1] - a * 0.64, a * 0.05, 0, 7); ctx.fill();
  }
  function cristal(x, y, t) {
    const z = 0.32 + 0.05 * Math.sin(t / 400 + x + y), c = P(x, y, z), s = a * 0.16;
    const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], s * 2.4); g.addColorStop(0, "rgba(140,240,255,.55)"); g.addColorStop(1, "rgba(140,240,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c[0], c[1], s * 2.4, 0, 7); ctx.fill();
    const o = P(x, y, 0); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(o[0], o[1], s * 0.8, s * 0.4, 0, 0, 7); ctx.fill();
    poly([[c[0], c[1] - s * 1.5], [c[0] + s, c[1]], [c[0], c[1] + s * 1.1], [c[0] - s, c[1]]], "#7fe6ff", "#d9fbff");
    poly([[c[0], c[1] - s * 1.5], [c[0] + s, c[1]], [c[0], c[1]]], "#b8f4ff");
  }
  function balise(x, y, v, t) {
    const pied = P(x - 0.25, y - 0.25, 0), haut = P(x - 0.25, y - 0.25, 0.55);
    ctx.strokeStyle = "#555b60"; ctx.lineWidth = a / 22; ctx.beginPath(); ctx.moveTo(...pied); ctx.lineTo(...haut); ctx.stroke();
    ctx.fillStyle = "#f4cf3d"; ctx.strokeStyle = "#7a5b00"; ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath(); ctx.arc(haut[0], haut[1], a * 0.2, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2b1d00"; ctx.font = "bold " + Math.round(a * 0.22) + "px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(v, haut[0], haut[1] + 1);
  }
  function porte(x, y, ouverte, t) {
    const p1 = [x - 0.42, y + 0.42], p2 = [x + 0.42, y - 0.42];
    const h = 0.75;
    if (!ouverte) {
      const al = 0.45 + 0.15 * Math.sin(t / 150);
      poly([P(...p1, 0), P(...p2, 0), P(...p2, h), P(...p1, h)], `rgba(255,70,60,${al})`, "rgba(255,150,140,.8)");
      poly([P(x - 0.42, y - 0.42, 0), P(x + 0.42, y + 0.42, 0), P(x + 0.42, y + 0.42, h), P(x - 0.42, y - 0.42, h)], `rgba(255,70,60,${al * 0.6})`);
    }
    for (const c of [[x - 0.42, y - 0.42], [x + 0.42, y + 0.42], p1, p2]) {
      const q = P(...c, 0), r = P(...c, h + 0.1);
      ctx.strokeStyle = "#3c4045"; ctx.lineWidth = a / 9; ctx.beginPath(); ctx.moveTo(...q); ctx.lineTo(...r); ctx.stroke();
      ctx.fillStyle = ouverte ? "#57e389" : "#ff5a4f"; ctx.beginPath(); ctx.arc(r[0], r[1], a / 16, 0, 7); ctx.fill();
    }
  }
  function levier(x, y, actif) {
    poly(losange(x, y, 0.02, 0.22), "#4c5156");
    const p = P(x, y, 0.05), q = P(x + (actif ? 0.25 : -0.25), y, 0.45);
    ctx.strokeStyle = "#2e3236"; ctx.lineWidth = a / 14; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
    ctx.fillStyle = actif ? "#57e389" : "#ff5a4f"; ctx.beginPath(); ctx.arc(q[0], q[1], a / 10, 0, 7); ctx.fill();
  }
  function tourbillon(x, y, t) {
    for (let i = 0; i < 5; i++) {
      const c = P(x, y, 0.1 + i * 0.16), r = a * (0.16 + i * 0.07), ph = t / 120 + i;
      ctx.strokeStyle = `rgba(232,180,130,${0.75 - i * 0.1})`; ctx.lineWidth = a / 12;
      ctx.beginPath(); ctx.ellipse(c[0] + Math.cos(ph) * a * 0.05, c[1], r, r * 0.35, 0, ph % 6.28, (ph % 6.28) + 4.4); ctx.stroke();
    }
  }
  function rover(fx, fy, ang, t, bouge) {
    const co = Math.cos(ang) * 1.3, si = Math.sin(ang) * 1.3;
    const L = (f, s, z) => P(fx + f * co - s * si, fy + f * si + s * co, z * 1.3);
    const ombre = P(fx, fy, 0); ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(ombre[0], ombre[1], a * 0.38, b * 0.38, 0, 0, 7); ctx.fill();
    const rebond = bouge ? 0.015 * Math.sin(t / 40) : 0;
    // roues
    for (const f of [-0.22, 0, 0.22]) for (const s of [-0.24, 0.24]) {
      const c = L(f, s, 0.07); ctx.fillStyle = "#24262a"; ctx.beginPath(); ctx.ellipse(c[0], c[1], a * 0.085, a * 0.075, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#6b7076"; ctx.beginPath(); ctx.arc(c[0], c[1], a * 0.03, 0, 7); ctx.fill();
    }
    // caisse
    const z0 = 0.11 + rebond, z1 = 0.27 + rebond, F = 0.3, S = 0.2;
    const coins = (z) => [L(-F, -S, z), L(F, -S, z), L(F, S, z), L(-F, S, z)];
    const bas = coins(z0), hautC = coins(z1);
    const faces = [0, 1, 2, 3].map(i => {
      const j = (i + 1) % 4, pts = [bas[i], bas[j], hautC[j], hautC[i]];
      return { pts, prof: (pts[0][1] + pts[1][1]) / 2, i };
    }).sort((u, v) => u.prof - v.prof);
    faces.forEach(f => poly(f.pts, f.i === 1 ? "#c9ccd1" : "#a9adb3", "#5d6166"));
    poly(hautC, "#e9ebee", "#5d6166");
    // panneau solaire
    poly([L(-0.26, -0.26, z1 + 0.04), L(0.12, -0.26, z1 + 0.04), L(0.12, 0.26, z1 + 0.04), L(-0.26, 0.26, z1 + 0.04)], "#2d4f8f", "#a9bde6");
    // mât et caméra
    const m0 = L(0.2, 0, z1), m1 = L(0.2, 0, z1 + 0.32);
    ctx.strokeStyle = "#4a4e53"; ctx.lineWidth = a / 18; ctx.beginPath(); ctx.moveTo(...m0); ctx.lineTo(...m1); ctx.stroke();
    poly([L(0.14, -0.08, z1 + 0.3), L(0.3, -0.08, z1 + 0.3), L(0.3, 0.08, z1 + 0.3), L(0.3, 0.08, z1 + 0.42), L(0.14, 0.08, z1 + 0.42), L(0.14, -0.08, z1 + 0.42)], "#dfe2e6", "#4a4e53");
    const oeil = L(0.31, 0, z1 + 0.36); ctx.fillStyle = "#ff9a3d"; ctx.beginPath(); ctx.arc(oeil[0], oeil[1], a * 0.04, 0, 7); ctx.fill();
    return m1;
  }
  function bulle(p, texte) {
    ctx.font = "bold " + Math.round(13 * dpr) + "px system-ui"; const w = ctx.measureText(texte).width + 16 * dpr, h = 24 * dpr;
    const x = Math.max(4, Math.min(toile.width - w - 4, p[0] - w / 2)), y = p[1] - h - 14 * dpr;
    ctx.fillStyle = "#fffbe8"; ctx.strokeStyle = "#7a5b00"; ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 6 * dpr) : ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2b1d00"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(texte, x + 8 * dpr, y + h / 2);
  }
  function tableau() {
    const s = 13 * dpr;
    const lignes = (scene.total ? 1 : 0) + (etat.energie != null ? 1 : 0);
    if (!lignes) return;
    ctx.fillStyle = "rgba(20,12,10,.72)"; ctx.fillRect(8 * dpr, 8 * dpr, 160 * dpr, (6 + 20 * lignes) * dpr);
    ctx.fillStyle = "#f2e6dc"; ctx.font = "600 " + s + "px system-ui"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    if (scene.total) ctx.fillText("Cristaux " + (scene.total - etat.cristaux.size) + " / " + scene.total, 16 * dpr, 21 * dpr);
    if (etat.energie != null) {
      const y = scene.total ? 41 : 21;
      const max = scene.monde.energie, l = 70 * dpr;
      ctx.fillText("Batterie", 16 * dpr, y * dpr);
      ctx.strokeStyle = "#f2e6dc"; ctx.strokeRect(76 * dpr, (y - 6) * dpr, l, 12 * dpr);
      ctx.fillStyle = etat.energie <= 1 ? "#ff5a4f" : "#57e389"; ctx.fillRect(77 * dpr, (y - 5) * dpr, (l - 2 * dpr) * Math.max(0, etat.energie) / max, 10 * dpr);
    }
  }

  // ---------- Image complète ----------
  function image(t) {
    const W = toile.width, H = toile.height;
    ciel(W, H, t);
    if (!scene) return;
    const { x0, x1, y0, y1, sol, crev, pads } = scene;
    // ombre du plateau
    poly([P(x0 - 0.5, y0 - 0.5, -0.15), P(x1 + 0.5, y0 - 0.5, -0.15), P(x1 + 0.5, y1 + 0.5, -0.15), P(x0 - 0.5, y1 + 0.5, -0.15)], "rgba(30,12,8,.5)");
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = cle(x, y);
      if (crev.has(k)) crevasse(x, y, etat.ponts.has(k));
      else if (sol.has(k)) { solCase(x, y); if (pads.has(k)) panneau(x, y, etat.lueur === k); }
      else terrain(x, y);
    }
    const objets = [];
    const pos = jeu ? jeu.pos : { x: etat.x, y: etat.y, ang: etat.ang, bouge: false };
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = cle(x, y);
      if (!sol.has(k) && !crev.has(k) && !scene.poussiere.has(k) && bruit(x * 7, y * 3) < 0.72) objets.push([x + y, () => rocher(x, y)]);
    }
    const [bx, by] = scene.monde.base; objets.push([bx + by - 0.01, () => base(bx, by, t)]);
    scene.leviers.forEach(([x, y]) => objets.push([x + y - 0.02, () => levier(x, y, etat.actifs.has(cle(x, y)))]));
    scene.balises.forEach(([x, y, v]) => objets.push([x + y - 0.3, () => balise(x, y, v, t)]));
    scene.monde.portes.forEach(([x, y]) => objets.push([x + y, () => porte(x, y, !etat.portes.has(cle(x, y)), t)]));
    etat.cristaux.forEach(k => { const [x, y] = k.split(",").map(Number); objets.push([x + y + 0.01, () => cristal(x, y, t)]); });
    const tv = etat.tempsVisu != null ? etat.tempsVisu : t / 600;
    scene.devils.forEach(p => {
      const i = Math.floor(tv), f = tv - i, c0 = p[((i % p.length) + p.length) % p.length], c1 = p[((i + 1) % p.length + p.length) % p.length];
      const x = c0[0] + (c1[0] - c0[0]) * f, y = c0[1] + (c1[1] - c0[1]) * f;
      objets.push([x + y + 0.05, () => tourbillon(x, y, t)]);
    });
    let tete = null;
    objets.push([pos.x + pos.y + 0.02, () => { tete = rover(pos.x, pos.y, pos.ang, t, pos.bouge); }]);
    objets.sort((u, v) => u[0] - v[0]).forEach(o => o[1]());
    if (etat.choc) { ctx.fillStyle = "rgba(255,60,40,.18)"; ctx.fillRect(0, 0, W, H); }
    if (etat.bulle && tete) bulle(tete, etat.bulle);
    tableau();
  }

  let derniere = 0;
  function boucle(t) {
    requestAnimationFrame(boucle);
    if (!toile || !toile.offsetParent || !scene) return;
    if (toile.width !== Math.round(toile.clientWidth * Math.min(2, window.devicePixelRatio || 1))) taille();
    if (t - derniere < 30) return;
    derniere = t;
    if (jeu) avancerJeu(t);
    image(t);
  }

  // ---------- Animation des étapes ----------
  const DUREES = { va: 260, tourne: 200, prend: 320, ouvre: 450, dit: 650, attend: 260, recharge: 420, active: 420, choc: 500 };
  function jouer(etapes, actuel) {
    const liste = etapes.filter(e => e.t !== "regarde");
    return new Promise(fin => {
      jeu = { liste, i: -1, debut: 0, actuel, fin, de: null, vers: null, pos: { x: etat.x, y: etat.y, ang: etat.ang, bouge: false } };
      etat.tempsVisu = 0;
    });
  }
  function angle(d) { return d * Math.PI / 2; }
  function avancerJeu(t) {
    const j = jeu;
    if (!j.actuel()) { jeu = null; j.fin(false); return; }
    if (j.i >= 0) {
      const e = j.liste[j.i], dur = DUREES[e.t] || 250, k = Math.min(1, (t - j.debut) / dur);
      const lisse = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      let da = j.vers.ang - j.de.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      j.pos = { x: j.de.x + (j.vers.x - j.de.x) * lisse, y: j.de.y + (j.vers.y - j.de.y) * lisse, ang: j.de.ang + da * lisse, bouge: e.t === "va" && k < 1 };
      etat.tempsVisu = j.de.temps + (j.vers.temps - j.de.temps) * k;
      if (k < 1) return;
      etat.x = j.vers.x; etat.y = j.vers.y; etat.ang = j.vers.ang;
    }
    j.i++;
    if (j.i >= j.liste.length) { jeu = null; etat.bulle = ""; etat.lueur = null; j.fin(true); return; }
    const e = j.liste[j.i];
    j.de = { x: etat.x, y: etat.y, ang: etat.ang, temps: etat.tempsVisu };
    const tic = ["va", "tourne", "attend", "prend", "recharge", "active", "ouvre"].includes(e.t) ? 1 : 0;
    j.vers = { x: e.x, y: e.y, ang: angle(e.d), temps: e.temps != null ? e.temps + tic : etat.tempsVisu };
    j.debut = t;
    etat.bulle = e.t === "dit" ? e.msg : e.t === "ouvre" ? "code accepté" : e.t === "recharge" ? "batterie pleine" : e.t === "active" ? "pont déployé" : "";
    etat.lueur = e.t === "recharge" ? cle(e.x, e.y) : null;
    if (e.e != null) etat.energie = e.e;
    if (e.t === "prend") etat.cristaux.delete(cle(e.x, e.y));
    if (e.t === "ouvre") etat.portes.delete(cle(...e.porte));
    if (e.t === "active") { etat.actifs.add(cle(e.x, e.y)); (e.ponts || []).forEach(c => etat.ponts.add(cle(...c))); }
    if (e.t === "choc") etat.choc = true;
  }

  return { init, montrer, jouer, taille };
})();
