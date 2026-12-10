// Python (Pyodide) tourne dans un worker, partagé par les deux pages
const OUVRIER = `const BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
let py;
onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      importScripts(BASE + "pyodide.js");
      py = await loadPyodide({ indexURL: BASE });
      py.runPython(m.moteur);
      postMessage({ id: m.id, ok: true });
    } else {
      const f = py.globals.get(m.type);
      const r = f(...m.args);
      f.destroy();
      postMessage({ id: m.id, ok: true, r: JSON.parse(r) });
    }
  } catch (err) {
    postMessage({ id: m.id, ok: false, r: String(err) });
  }
};
`;
let ouvrier, attentes = new Map(), num = 0;
function demander(type, args = [], delai = 0, extra = {}) {
  return new Promise((ok, ko) => {
    const id = ++num;
    const t = delai && setTimeout(() => { attentes.delete(id); ko(new Error("delai")); }, delai);
    attentes.set(id, (d) => { clearTimeout(t); d.ok ? ok(d.r) : ko(new Error(d.r)); });
    ouvrier.postMessage({ id, type, args, ...extra });
  });
}
async function lancerPython() {
  if (ouvrier) ouvrier.terminate();
  attentes.clear();
  const moteur = (await Promise.all(["erreurs.py", "moteur.py", "entrainement.py"].map(async (nom) => {
    const rep = await fetch(nom, { cache: "no-cache" });
    if (!rep.ok) throw new Error(nom + " introuvable");
    return rep.text();
  }))).join("\n");
  ouvrier = new Worker(URL.createObjectURL(new Blob([OUVRIER], { type: "text/javascript" })));
  ouvrier.onmessage = (e) => { const f = attentes.get(e.data.id); attentes.delete(e.data.id); f && f(e.data); };
  await demander("init", [], 90000, { moteur });
}
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const memoire = {};
const garder = (k, v) => { memoire[k] = v; ecrire(k, v); };
const relire = (k, d) => (k in memoire ? memoire[k] : lire(k, d));
async function api(action, donnees = {}) {
  if (!API_URL) throw new Error("Le serveur des TD n'est pas encore branché.");
  let r;
  try {
    const rep = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, ...donnees }), signal: AbortSignal.timeout?.(40000) });
    r = await rep.json();
  } catch { const e = new Error("Pas de connexion au serveur."); e.reseau = true; throw e; }
  if (!r.ok) throw new Error(r.erreur === "Action inconnue." ? "Pas encore disponible : le professeur doit mettre à jour le serveur." : r.erreur);
  return r;
}
const $ = (s) => document.querySelector(s);
function el(nom, attributs = {}, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attributs)) k.startsWith("on") ? (e[k] = v) : k === "texte" ? (e.textContent = v) : k === "html" ? (e.innerHTML = v) : e.setAttribute(k, v);
  e.append(...enfants.filter(Boolean));
  return e;
}
const quandFr = (t) => new Date(t).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
