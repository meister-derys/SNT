let python, cat, classe = null, equipe = null, serie = null, courant = null, infos = null;
let pret = false, occupe = false, anim = 0, decalage = 0, essais = 0, jeton = 0, choisis = [];
const zone = $("#code"), msg = $("#message");
const dire = (t, c = "") => { msg.textContent = t; msg.className = "message " + c; };
const annonce = (id) => (t, c = "") => { $(id).hidden = !t; $(id).textContent = t; $(id).className = "message " + c; };
const informer = annonce("#info"), informerEspace = annonce("#info-espace");
const montrer = (id) => { for (const v of ["accueil", "espace", "liste", "jeu"]) $("#" + v).hidden = v !== id; scrollTo(0, 0); };
const maintenant = () => Date.now() + decalage;
const heure = (t) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function preparer() {
  if (!python) python = lancerPython().then(async () => { cat = await demander("catalogue", [], 10000); pret = true; if (equipe && !$("#espace").hidden) dessinerTd(); })
    .catch(() => { python = null; throw new Error("Impossible de charger Python. Vérifie la connexion puis réessaie."); });
  return python;
}
async function relancer() { pret = false; python = null; await preparer(); }
preparer().catch(() => {});

// « DE LA FONTAINE Jean-Paul » → nom DE LA FONTAINE, prénom Jean-Paul
function decouper(texte) {
  const m = texte.trim().split(/\s+/);
  let k = 0;
  while (k < m.length - 1 && /\p{Lu}/u.test(m[k]) && m[k] === m[k].toUpperCase()) k++;
  return k ? { nom: m.slice(0, k).join(" "), prenom: m.slice(k).join(" ") } : { nom: "", prenom: texte.trim() };
}
const prenom = (e) => e.prenom || e.nom;

// ---------- Connexion : classe, groupe, noms ----------
const etape = (id) => { for (const e of ["etape-classe", "etape-groupe", "etape-noms"]) $("#" + e).hidden = e !== id; };
$("#form-classe").onsubmit = (ev) => { ev.preventDefault(); entrerClasse($("#classe").value); };
$("#autre-classe").onclick = () => { classe = null; etape("etape-classe"); $("#classe").focus(); };
$("#autre-groupe").onclick = () => { informer(""); etape("etape-groupe"); };

async function entrerClasse(code, auto = false) {
  code = code.trim().toUpperCase();
  if (!code) return;
  if (!auto) informer("Connexion…");
  try {
    const r = await api("classe", { classe: code });
    classe = { code, groupes: r.groupes, eleves: r.eleves.map(e => ({ ...e, ...decouper(e.eleve) })) };
    ecrire("snt-classe", code); informer("");
    const z = $("#groupes"); z.textContent = "";
    classe.groupes.forEach(g => z.append(el("button", { class: "principal gros", type: "button", texte: g, onclick: () => etapeNoms(g) })));
    const g = lire("snt-groupe", "");
    if (classe.groupes.includes(g)) etapeNoms(g); else etape("etape-groupe");
  } catch (e) { if (!auto || !e.reseau) informer(e.message, "ko"); etape("etape-classe"); }
}
function etapeNoms(g) {
  ecrire("snt-groupe", g); classe.groupe = g; informer("");
  $("#titre-noms").textContent = g;
  const recent = lire("snt-equipe", null);
  choisis = recent && Date.now() - recent.t < 3 * 3600e3 ? recent.codes.filter(c => classe.eleves.some(e => e.code === c && (!e.groupe || e.groupe === g))) : [];
  dessinerNoms(); etape("etape-noms");
}
function dessinerNoms() {
  const z = $("#noms"); z.textContent = "";
  classe.eleves.filter(e => !e.groupe || e.groupe === classe.groupe).sort((a, b) => a.eleve.localeCompare(b.eleve, "fr")).forEach(e => {
    const pris = choisis.includes(e.code);
    z.append(el("button", { type: "button", class: "nom" + (pris ? " choisi" : ""), "aria-pressed": String(pris), onclick: () => basculer(e.code) },
      el("b", { texte: (pris ? "✓ " : "") + prenom(e) }), el("span", { texte: e.nom })));
  });
  const b = $("#valider-noms");
  b.disabled = !choisis.length;
  b.textContent = choisis.length < 2 ? "C'est moi" : "C'est nous : " + choisis.map(c => prenom(classe.eleves.find(e => e.code === c))).join(", ");
}
function basculer(code) {
  if (choisis.includes(code)) choisis = choisis.filter(c => c !== code);
  else if (choisis.length >= 3) return informer("Trois élèves au maximum par équipe.", "ko");
  else choisis.push(code);
  informer(""); dessinerNoms();
}
$("#valider-noms").onclick = async () => {
  informer("Connexion…");
  try { await seConnecter(choisis); informer(""); ouvrirEspace(); }
  catch (e) { informer(e.message, "ko"); }
};
async function seConnecter(codes) {
  const r = await api("connexion", { classe: classe.code, groupe: classe.groupe, codes });
  decalage = r.maintenant - Date.now();
  ecrire("snt-equipe", { codes, t: Date.now() });
  equipe = { codes, cle: r.cle, groupe: r.groupe, seance: r.seance, rendus: r.rendus, eleves: r.eleves.map(x => ({ ...x, ...decouper(x.eleve) })) };
}
async function actualiserEquipe() {
  if (!equipe) return;
  const avant = equipe.seance && equipe.seance.id;
  await seConnecter(equipe.codes);
  if (equipe && !$("#espace").hidden && (equipe.seance && equipe.seance.id) !== avant) dessinerTd();
}
if (lire("snt-classe", "")) { $("#classe").value = lire("snt-classe", ""); entrerClasse(lire("snt-classe", ""), true); }

// ---------- Espace de l'équipe ----------
function ouvrirEspace() {
  const p = equipe.eleves.map(prenom);
  $("#bonjour").textContent = "Bonjour " + (p.length > 1 ? p.slice(0, -1).join(", ") + " et " + p[p.length - 1] : p[0]) + " !";
  $("#espace-groupe").textContent = equipe.groupe;
  informerEspace(""); dessinerPyrates(); dessinerTd(); montrer("espace");
  actualiserEquipe().then(dessinerTd).catch(() => {});
  preparer().catch(() => {});
}
$("#changer").onclick = () => { equipe = null; serie = null; ecrire("snt-equipe", null); montrer("accueil"); if (classe) etapeNoms(classe.groupe); };
function dessinerTd() {
  const z = $("#td-etat"), s = equipe.seance && equipe.seance.fin > maintenant() ? equipe.seance : null; z.textContent = "";
  if (!s) {
    z.append(el("p", { texte: "Aucun TD n'est ouvert pour le " + equipe.groupe + " pour le moment. Au signal du professeur, le bouton pour commencer apparaîtra ici." }),
      el("button", { type: "button", texte: "Vérifier maintenant", onclick: () => actualiserEquipe().then(() => !equipe.seance && informerEspace("Toujours pas de TD ouvert.")).catch(e => informerEspace(e.message, "ko")) }));
    return;
  }
  const td = cat && cat.tds.find(t => t.num === s.td);
  z.append(el("p", {}, el("b", { texte: "TD " + s.td + (td ? " : " + td.titre : "") }), el("span", { texte: " · jusqu'à " + heure(s.fin) })));
  if (td) z.append(el("p", { class: "doux", texte: td.but + " " + td.exos.length + " exercices, environ " + td.exos.reduce((a, e) => a + e.minutes, 0) + " minutes. Changez de clavier à chaque exercice." }));
  z.append(el("button", { type: "button", class: "principal large", id: "commencer", texte: "Commencer le TD ▶", onclick: commencerTd }));
}
setInterval(() => { if (equipe && !$("#espace").hidden && !document.hidden) actualiserEquipe().catch(() => {}); }, 20000);

async function commencerTd() {
  informerEspace(pret ? "" : "Chargement de Python, quelques secondes…");
  try { await preparer(); } catch (e) { return informerEspace(e.message, "ko"); }
  informerEspace("");
  const td = cat.tds.find(t => t.num === equipe.seance.td);
  serie = { mode: "td", prefixe: "snt-" + equipe.seance.id + "-" + equipe.cle, titre: "TD " + td.num + " : " + td.titre, exos: td.exos };
  const faits = relire(serie.prefixe + "-faits", {});
  for (const x of equipe.rendus) { faits[x.exo] = Math.max(faits[x.exo] || 0, x.statut); if (relire(serie.prefixe + "-" + x.exo, null) === null) garder(serie.prefixe + "-" + x.exo, x.programme); }
  garder(serie.prefixe + "-faits", faits);
  ouvrir(td.exos.find(e => faits[e.id] !== 2)?.id || td.exos[0].id);
  envoyerFile();
}

// Identifiants Py-Rates : lus dans le tableur du professeur, modifiables par l'élève
function dessinerPyrates() {
  const z = $("#pyrates"); z.textContent = "";
  for (const e of equipe.eleves) {
    const ligne = el("div", { class: "pyrates" });
    const afficher = () => {
      ligne.textContent = "";
      ligne.append(el("div", { class: "qui" }, el("b", { texte: prenom(e) }), el("span", { class: "doux", texte: " " + e.nom })));
      if (e.identifiant) {
        const b = el("button", { type: "button", texte: "Copier" });
        b.onclick = () => copier(e.identifiant).then(() => { b.textContent = "Copié ✓"; setTimeout(() => b.textContent = "Copier", 2000); });
        ligne.append(el("code", { class: "ident", texte: e.identifiant }), el("div", { class: "rangee" }, b, el("button", { type: "button", texte: "Modifier", onclick: editer })));
      } else ligne.append(el("p", { class: "doux", texte: "Pas encore d'identifiant enregistré." }), el("div", { class: "rangee" }, el("button", { type: "button", texte: "Ajouter mon identifiant", onclick: editer })));
    };
    const editer = () => {
      ligne.textContent = "";
      const champ = el("input", { class: "ident-champ", maxlength: "20", autocapitalize: "off", autocorrect: "off", autocomplete: "off", spellcheck: "false", placeholder: "Identifiant Py-Rates", "aria-label": "Identifiant Py-Rates de " + prenom(e) });
      champ.value = e.identifiant;
      const note = el("p", { class: "doux", texte: "Recopie l'identifiant de ta partie Py-Rates, lettre par lettre : une majuscule à la place d'une minuscule, et c'est une autre partie." });
      const valider = async () => {
        const id = champ.value.replace(/\s+/g, "");
        if (!/^[A-Za-z0-9]{4,20}$/.test(id)) return void (note.textContent = "Un identifiant ne contient que des lettres et des chiffres, sans espace.", note.className = "message ko");
        if (id === e.identifiant) return afficher();
        if (e.identifiant && !confirm("Remplacer " + e.identifiant + " par " + id + " ?")) return;
        note.textContent = "Enregistrement…"; note.className = "doux";
        try { await api("identifiant", { classe: classe.code, code: e.code, identifiant: id }); e.identifiant = id; afficher(); informerEspace("Identifiant enregistré : le professeur le voit aussi.", "ok"); }
        catch (err) { note.textContent = err.message; note.className = "message ko"; }
      };
      champ.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); valider(); } });
      ligne.append(el("div", { class: "qui" }, el("b", { texte: prenom(e) })), champ, note,
        el("div", { class: "rangee" }, el("button", { type: "button", class: "principal", texte: "Enregistrer", onclick: valider }), el("button", { type: "button", texte: "Annuler", onclick: afficher })));
      champ.focus();
    };
    afficher(); z.append(ligne);
  }
}
async function copier(t) {
  try { await navigator.clipboard.writeText(t); }
  catch { const c = el("textarea", { readonly: "" }); c.value = t; document.body.append(c); c.select(); document.execCommand("copy"); c.remove(); }
}

// ---------- File d'envoi : rien n'est perdu si le Wi-Fi coupe ----------
let envoiEnCours = false;
async function envoyerFile() {
  if (envoiEnCours) return;
  envoiEnCours = true;
  let file = relire("snt-file", []);
  while (file.length) {
    const x = file[0];
    try { await api("rendre", x); $("#envoi").textContent = "✓ Travail envoyé au professeur."; }
    catch (e) {
      if (e.reseau) { $("#envoi").textContent = "Pas de réseau : ton travail sera renvoyé automatiquement. Garde cette page ouverte."; break; }
      $("#envoi").textContent = e.message;
    }
    file = relire("snt-file", []).filter(y => y.n !== x.n); garder("snt-file", file);
  }
  envoiEnCours = false;
}
setInterval(() => relire("snt-file", []).length && envoyerFile(), 15000);
addEventListener("online", envoyerFile);

setInterval(() => {
  if (!serie || serie.mode !== "td" || $("#jeu").hidden) return void ($("#chrono").textContent = "");
  const s = Math.max(0, Math.round((equipe.seance.fin - maintenant()) / 1000));
  $("#chrono").textContent = s ? "⏱ " + Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") : "TD terminé · corrigé " + quandFr(equipe.seance.fin + 86400000);
}, 1000);
// le professeur peut terminer le TD avant l'heure
setInterval(async () => {
  if (!serie || serie.mode !== "td" || $("#jeu").hidden) return;
  const id = equipe.seance.id;
  try {
    const r = await api("connexion", { classe: classe.code, groupe: equipe.groupe, codes: equipe.codes });
    decalage = r.maintenant - Date.now();
    equipe.seance = r.seance && r.seance.id === id ? r.seance : { ...equipe.seance, fin: Math.min(equipe.seance.fin, r.maintenant) };
  } catch {}
}, 60000);

// ---------- Entraînement et corrigés ----------
let retourListe = "accueil";
$("#aller-entrainement").onclick = async () => {
  informer(pret ? "" : "Chargement de Python…");
  try { await preparer(); } catch (e) { return informer(e.message, "ko"); }
  informer(""); listeEntrainement();
};
function listeEntrainement() {
  serie = { mode: "libre", prefixe: "snt-libre", titre: "Entraînement", exos: cat.entrainement };
  const faits = relire("snt-libre-faits", {}), z = $("#liste-contenu");
  $("#liste-titre").textContent = "Entraînement"; z.textContent = ""; retourListe = "accueil";
  z.append(el("p", { class: "doux", texte: "Robot : un niveau à réussir, comme dans Py-Rates. Problème : un programme qui lit des données et affiche une réponse ; il est testé sur plusieurs cas." }));
  for (const c of cat.chapitres) {
    const n = c.exos.filter(e => faits[e.id] === 2).length;
    const bloc = el("details", { class: "chapitre" }, el("summary", {}, el("b", { texte: c.titre }), el("span", { class: "doux", texte: "  " + n + " / " + c.exos.length })),
      el("p", { class: "doux", texte: c.but }));
    const grille = el("ol", { class: "liste-exos" });
    c.exos.forEach(e => grille.append(el("li", {}, el("button", { class: "exo" + (faits[e.id] === 2 ? " fait" : ""), onclick: () => { serie.exos = c.exos; serie.titre = "Entraînement · " + c.titre; ouvrir(e.id); } },
      el("span", { class: "titre-exo", texte: e.titre }),
      el("span", { class: "genre " + e.type, texte: e.type === "robot" ? "Robot" : e.type === "probleme" ? "Problème" : "Fonction" }),
      el("span", { class: "etat", texte: faits[e.id] === 2 ? "✓" : "" })))));
    bloc.append(grille);
    if (n < c.exos.length && !z.querySelector("details[open]")) bloc.open = true;
    z.append(bloc);
  }
  montrer("liste");
}
$("#aller-corriges").onclick = async () => {
  const z = $("#liste-contenu"); $("#liste-titre").textContent = "Les corrigés"; z.textContent = "Chargement…"; retourListe = "espace";
  montrer("liste");
  try {
    await preparer();
    const r = await api("corriges", { classe: classe.code, code: equipe.codes[0] }); z.textContent = "";
    if (!r.liste.length) z.textContent = "Aucun TD pour le moment.";
    for (const c of r.liste) {
      const td = cat.tds.find(t => t.num === c.td), bloc = el("div", { class: "carte" }, el("h2", { texte: "TD " + c.td + " : " + td.titre }));
      if (!c.disponible) bloc.append(el("p", { texte: "Corrigé disponible " + quandFr(c.quand) + "." }));
      else for (const x of c.corrige) {
        const mien = c.miens.find(m => m.exo === x.id), ex = td.exos.find(e => e.id === x.id);
        bloc.append(el("details", {}, el("summary", { texte: ex ? ex.titre : x.id }), el("p", { texte: x.explication }), el("pre", { texte: x.code }),
          mien && el("p", { class: "doux", texte: "Ce que ton équipe avait écrit :" }), mien && el("pre", { texte: mien.programme })));
      }
      z.append(bloc);
    }
  } catch (e) { z.textContent = e.message; }
};
$("#liste [data-retour]").onclick = () => montrer(retourListe === "espace" && equipe ? "espace" : "accueil");
$("#jeu [data-retour]").onclick = () => {
  anim++; jeton++; clearTimeout(minuteur);
  if (serie.mode === "td" && equipe) ouvrirEspace(); else listeEntrainement();
};

const toile = $("#carte"), ctx = toile.getContext("2d");
// ---------- Dessin ----------
function dessiner(monde, robot, bulle) {
  const W = toile.width, H = toile.height;
  ctx.clearRect(0, 0, W, H);
  const xs = monde.sol.map(c => c[0]), ys = monde.sol.map(c => c[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const nx = Math.max(...xs) - x0 + 1, ny = Math.max(...ys) - y0 + 1;
  const t = Math.min(80, (W - 40) / nx, (H - 80) / ny);
  const ox = (W - nx * t) / 2, oy = (H - ny * t) / 2;
  const P = (x, y) => [ox + (x - x0) * t, oy + (y - y0) * t];
  const texte = (s, x, y, taille, coul) => { ctx.fillStyle = coul; ctx.font = "bold " + taille + "px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s, x, y); };
  for (const [x, y] of monde.sol) { const [a, b] = P(x, y); ctx.fillStyle = "#8a4b34"; ctx.fillRect(a + 1, b + 1, t - 2, t - 2); }
  { const [a, b] = P(...monde.base); ctx.fillStyle = "#2f9e6e"; ctx.fillRect(a + 4, b + 4, t - 8, t - 8); }
  for (const [x, y, v] of monde.balises) { const [a, b] = P(x, y); ctx.fillStyle = "#f6d365"; ctx.beginPath(); ctx.arc(a + t / 2, b + t / 2, t * .3, 0, 7); ctx.fill(); texte(v, a + t / 2, b + t / 2, t * .36, "#241000"); }
  for (const [x, y] of monde.cristaux) { const [a, b] = P(x, y); ctx.fillStyle = "#6fe3ff"; ctx.beginPath(); ctx.moveTo(a + t / 2, b + t * .18); ctx.lineTo(a + t * .75, b + t / 2); ctx.lineTo(a + t / 2, b + t * .82); ctx.lineTo(a + t * .25, b + t / 2); ctx.fill(); }
  for (const [x, y] of monde.portes) { const [a, b] = P(x, y); ctx.fillStyle = "#b9b3c9"; ctx.fillRect(a + 3, b + 3, t - 6, t - 6); ctx.fillStyle = "#4a4260"; for (let k = 1; k < 4; k++) ctx.fillRect(a + k * t / 4 - 2, b + 6, 4, t - 12); }
  const [a, b] = P(robot.x, robot.y);
  ctx.save(); ctx.translate(a + t / 2, b + t / 2); ctx.rotate(robot.d * Math.PI / 2);
  ctx.fillStyle = "#222"; ctx.fillRect(-t * .32, -t * .36, t * .64, t * .14); ctx.fillRect(-t * .32, t * .22, t * .64, t * .14);
  ctx.fillStyle = "#f3eefb"; ctx.fillRect(-t * .28, -t * .24, t * .56, t * .48);
  ctx.fillStyle = "#ff9a4d"; ctx.beginPath(); ctx.moveTo(t * .34, 0); ctx.lineTo(t * .04, -t * .17); ctx.lineTo(t * .04, t * .17); ctx.fill();
  ctx.restore();
  if (bulle) texte(bulle, W / 2, 22, 24, "#f6d365");
}
const copie = (o) => JSON.parse(JSON.stringify(o));
function animer(r) {
  const numero = ++anim, m = copie(r.monde);
  let i = 0;
  dessiner(m, { x: 0, y: 0, d: 0 });
  return new Promise((fin) => {
    (function pas() {
      if (numero !== anim) return fin(false);
      while (i < r.etapes.length && r.etapes[i].t === "regarde") i++;
      if (i >= r.etapes.length) return fin(true);
      const e = r.etapes[i++];
      if (e.t === "prend") m.cristaux = m.cristaux.filter(c => c[0] !== e.x || c[1] !== e.y);
      if (e.t === "ouvre") m.portes = m.portes.filter(c => c[0] !== e.porte[0] || c[1] !== e.porte[1]);
      dessiner(m, e, e.t === "dit" ? e.msg : e.t === "ouvre" ? "porte ouverte" : "");
      setTimeout(pas, e.t === "dit" ? 450 : 170);
    })();
  });
}

// ---------- Éditeur : numéros de ligne, erreurs expliquées ----------
const numeros = $("#numeros"), marques = { ko: null, indice: null };
function numeroter() {
  const n = zone.value.split("\n").length;
  numeros.textContent = "";
  for (let k = 1; k <= n; k++) numeros.append(el("span", { class: k === marques.ko ? "ko" : k === marques.indice ? "indice" : "", texte: k + "\n" }));
  numeros.scrollTop = zone.scrollTop;
}
zone.addEventListener("scroll", () => { numeros.scrollTop = zone.scrollTop; });
function marquer(type, ligne) { marques[type] = ligne || null; numeroter(); }
function allerLigne(n) {
  const l = zone.value.split("\n"), debut = l.slice(0, n - 1).reduce((a, x) => a + x.length + 1, 0);
  zone.focus(); zone.setSelectionRange(debut, debut + (l[n - 1] || "").length);
}
function blocAide(a, classeBloc) {
  const b = el("div", { class: classeBloc });
  const tete = el("p", {});
  if (a.ligne) tete.append(el("button", { type: "button", class: "ligne", texte: "Ligne " + a.ligne, onclick: () => allerLigne(a.ligne) }), " ");
  tete.append(el("b", { texte: a.quoi }));
  b.append(tete, el("p", { texte: a.comment }));
  if (a.code && a.code.trim() && a.exemple && !a.ajout) b.append(el("div", { class: "avant-apres" },
    el("div", {}, el("span", { class: "doux", texte: "Tu as écrit :" }), el("pre", { class: "fautif", texte: a.code })),
    el("div", {}, el("span", { class: "doux", texte: "Par exemple :" }), el("pre", { class: "correct", texte: a.exemple }))));
  else if (a.exemple) b.append(el("span", { class: "doux", texte: a.ajout ? "Ajoute par exemple :" : "Par exemple :" }), el("pre", { class: "correct", texte: a.exemple }));
  return b;
}
function expliquerErreur(r) {
  msg.textContent = ""; msg.className = "message ko";
  msg.append(el("p", {}, el("b", { texte: r.titre || r.erreur })));
  const aides = r.aides || [];
  if (!aides.length && r.titre && r.erreur && r.erreur !== r.titre) msg.append(el("p", { texte: r.erreur }));
  aides.forEach((a, i) => msg.append(blocAide(a, "aide" + (i ? " secondaire" : ""))));
  marquer("ko", aides[0] && aides[0].ligne);
  msg.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
// pendant la saisie : on vérifie les lignes déjà écrites, sans attendre l'exécution
let minuteur, versionSaisie = 0;
function afficherIndice(a) {
  const z = $("#indice"); z.textContent = ""; z.hidden = !a;
  if (a) z.append(blocAide(a, "aide"));
  marquer("indice", a && a.ligne);
}
async function verifierSaisie() {
  if (!pret || occupe || !infos) return;
  const v = ++versionSaisie, ligne = zone.value.slice(0, zone.selectionStart).split("\n").length;
  try { const r = await demander("verifier_saisie", [nettoyer(zone.value), ligne], 3000); if (v === versionSaisie) afficherIndice(r.aide); } catch {}
}

// ---------- Exercice ----------
function pastilles() {
  const faits = relire(serie.prefixe + "-faits", {}), n = $("#pastilles"); n.textContent = "";
  serie.exos.forEach((e, i) => n.append(el("button", { class: (e.id === courant ? "actif " : "") + (faits[e.id] === 2 ? "fait" : ""), texte: (faits[e.id] === 2 ? "✓ " : "") + (i + 1), "aria-label": e.titre, onclick: () => !occupe && ouvrir(e.id) })));
}
async function ouvrir(id) {
  const moi = ++jeton; anim++; clearTimeout(minuteur);
  montrer("jeu"); courant = id; infos = null; essais = 0; $("#lancer").disabled = true; dire("Chargement…");
  const graine = Math.floor(Math.random() * 1e5), f = await demander("fiche", [id, graine], 10000);
  if (moi !== jeton) return;
  infos = f;
  const i = serie.exos.findIndex(e => e.id === id), e = serie.exos[i];
  $("#qui").textContent = serie.titre + (equipe && serie.mode === "td" ? " · au clavier : " + prenom(equipe.eleves[i % equipe.eleves.length]) : "");
  $("#consigne").innerHTML = "<h2>" + (i + 1) + ". " + infos.titre + (e.points ? " <span class='doux'>(" + e.points + " points · environ " + e.minutes + " min)</span>" : "") + "</h2>" + infos.consigne;
  zone.value = relire(serie.prefixe + "-" + id, null) ?? infos.depart;
  marques.ko = marques.indice = null; numeroter(); afficherIndice(null);
  $("#carte").hidden = infos.type !== "robot"; $("#memo-robot").hidden = infos.type !== "robot"; $("#images").hidden = infos.type !== "image";
  $("#tests").textContent = ""; $("#sortie").hidden = true; $("#envoi").textContent = "";
  $("#aide").hidden = true; $("#aide").textContent = "";
  $("#btn-aide").hidden = !infos.aide; $("#btn-exemple").hidden = !infos.memo;
  $("#solution").hidden = true; $("#solution").open = false;
  if (infos.type === "robot") dessiner(infos.monde, { x: 0, y: 0, d: 0 });
  if (infos.type === "image") { peindre($("#avant"), infos.scene, infos.scene.pixels); peindre($("#apres"), infos.scene, null); }
  pastilles(); dire(""); $("#lancer").disabled = false;
}
function peindre(c, s, pixels) {
  c.width = s.l; c.height = s.h;
  const x = c.getContext("2d"), d = x.createImageData(s.l, s.h);
  (pixels || []).forEach((p, i) => d.data.set([p[0], p[1], p[2], 255], i * 4));
  x.putImageData(d, 0, 0);
}
function tableTests(liste, entete) {
  const z = $("#tests"); z.textContent = "";
  if (!liste.length) return;
  z.append(el("table", {}, el("tr", {}, ...[...(entete || ["Appel", "Attendu", "Obtenu"]), ""].map(t => el("th", { texte: t }))),
    ...liste.map(t => el("tr", {}, el("td", { class: "gauche" }, el("code", { texte: t[0] })), el("td", { texte: t[1] }), el("td", { texte: t[2] }), el("td", { class: t[3] ? "bon" : "faux", texte: t[3] ? "✓" : "✗" })))));
}
// iPad : guillemets typographiques et espaces spéciales
const nettoyer = (s) => s.replace(/[“”„«»]/g, '"').replace(/[‘’]/g, "'").replace(/[  ]/g, " ").replace(/\t/g, "    ");

$("#lancer").onclick = async () => {
  if (!infos || occupe) return;
  occupe = true; $("#lancer").disabled = true; zone.blur(); clearTimeout(minuteur); versionSaisie++; afficherIndice(null);
  const id = courant, s = serie, programme = nettoyer(zone.value), moi = jeton;
  let statut = 0;
  dire("Exécution…");
  try {
    if (!pret) await preparer();
    const r = await demander("lancer", [id, programme, Math.floor(Math.random() * 1e5)], 7000);
    statut = r.statut;
    if (moi === jeton) {
      $("#sortie").hidden = !r.sortie; $("#sortie").textContent = r.sortie;
      if (infos.type === "robot") { $("#carte").scrollIntoView({ block: "nearest", behavior: "smooth" }); await animer(r); }
      else { tableTests(r.essais, r.entete); if (infos.type === "image") peindre($("#apres"), infos.scene, r.image); }
    }
    if (moi === jeton) {
      if (!r.erreur) { marquer("ko", null); dire((infos.type === "robot" ? "Niveau réussi." : "Tous les tests sont bons.") + (s.mode === "td" ? " Changez de clavier pour l'exercice suivant." : ""), "ok"); }
      else { expliquerErreur(r); if (s.mode === "libre" && ++essais >= 3 && infos.solution) { $("#solution").hidden = false; $("#solution pre").textContent = infos.solution; } }
    }
  } catch (e) {
    if (e.message === "delai") {
      dire("Le programme ne s'arrête pas. Python redémarre…", "ko");
      await relancer().catch(() => {});
      let aide = null;
      try { aide = (await demander("verifier_boucle", [programme], 3000)).aide; } catch {}
      if (moi === jeton) expliquerErreur({ titre: "Ton programme ne s'arrêtait jamais : il a été interrompu.", aides: aide ? [aide] : [] });
    } else dire(e.message, "ko");
  }
  const faits = relire(s.prefixe + "-faits", {});
  if (statut >= (faits[id] || 0)) { faits[id] = statut; garder(s.prefixe + "-faits", faits); }
  if (s.mode === "td") {
    const file = relire("snt-file", []);
    file.push({ n: Date.now() + Math.random(), classe: classe.code, codes: equipe.codes, seance: equipe.seance.id, exo: id, programme, statut });
    garder("snt-file", file); envoyerFile();
  }
  occupe = false;
  if (moi === jeton) { pastilles(); $("#lancer").disabled = false; }
};
$("#raz").onclick = () => { if (infos && confirm("Revenir au programme de départ ?")) { zone.value = infos.depart; modifie(); } };
function modifie() {
  if (!infos) return;
  garder(serie.prefixe + "-" + courant, zone.value);
  numeroter(); clearTimeout(minuteur); versionSaisie++;
  minuteur = setTimeout(verifierSaisie, 1200);
}
zone.addEventListener("input", modifie);
function inserer(t) { zone.setRangeText(t, zone.selectionStart, zone.selectionEnd, "end"); modifie(); }
zone.addEventListener("keydown", (e) => {
  if (e.key === "Tab") { e.preventDefault(); inserer("    "); }
  if (e.key === "Enter" && !e.isComposing) {
    e.preventDefault();
    const avant = zone.value.slice(0, zone.selectionStart).split("\n").pop();
    inserer("\n" + avant.match(/^ */)[0] + (/:\s*(#.*)?$/.test(avant) ? "    " : ""));
  }
});
function desindenter() {
  const d = zone.value.lastIndexOf("\n", zone.selectionStart - 1) + 1, n = Math.min(4, zone.value.slice(d).match(/^ */)[0].length), p = zone.selectionStart;
  zone.setRangeText("", d, d + n); zone.selectionStart = zone.selectionEnd = Math.max(d, p - n); modifie();
}
for (const [nom, t] of [["→|", "    "], ["|←", null], [":", ":"], ["( )", "()"], ["_", "_"], ["=", "="], ["==", "=="], ['" "', '""'], ["[ ]", "[]"], ["+", "+"], ["-", "-"], ["*", "*"], ["/", "/"], ["//", "//"], ["<", "<"], [">", ">"], ["#", "#"], ["def", "def "], ["return", "return "], ["if", "if "], ["for", "for "], ["while", "while "]]) {
  const b = el("button", { type: "button", texte: nom });
  b.addEventListener("pointerdown", (e) => e.preventDefault());
  b.onclick = () => { if (t === null) desindenter(); else { inserer(t); if (["()", '""', "[]"].includes(t)) zone.selectionStart = zone.selectionEnd = zone.selectionEnd - 1; } zone.focus({ preventScroll: true }); };
  $("#touches").append(b);
}

// ---------- Aide, exemple et mémo (comme le mémo de programmation de Py-Rates) ----------
$("#btn-aide").onclick = () => {
  const z = $("#aide"); z.hidden = !z.hidden; z.textContent = "";
  if (!z.hidden) z.append(infos.aide);
};
$("#btn-exemple").onclick = () => ouvrirMemo(infos.memo);
$("#btn-memo").onclick = () => ouvrirMemo();
$("#aller-memo").onclick = () => ouvrirMemo();
$("#memo-fermer").onclick = () => { $("#memo").hidden = true; document.body.classList.remove("fige"); };
$("#memo").addEventListener("click", (e) => { if (e.target.id === "memo") $("#memo-fermer").onclick(); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#memo").hidden) $("#memo-fermer").onclick(); });
$("#memo-retour").onclick = () => ouvrirMemo();

const MOTS = /\b(def|return|for|in|range|while|if|elif|else|and|or|not|True|False|None|print|input|int|float|str|len|pass)\b/;
function colorer(code) {
  const p = el("pre", { class: "memo-code" });
  for (const ligne of code.split("\n")) {
    const morceaux = ligne.split(/("[^"]*"|'[^']*'|#.*$|\b\d+(?:\.\d+)?\b|\b\w+\b)/);
    for (const m of morceaux) {
      if (!m) continue;
      const c = m[0] === "#" ? "com" : /^["']/.test(m) ? "txt" : /^\d/.test(m) ? "nb" : MOTS.test(m) && m.match(MOTS)[0] === m ? "mot" : "";
      p.append(c ? el("span", { class: c, texte: m }) : document.createTextNode(m));
    }
    p.append("\n");
  }
  return p;
}
function blocCode(titre, code, copiable) {
  const b = el("div", { class: "bloc" }, el("div", { class: "bloc-tete" }, el("span", { texte: titre })));
  if (copiable) {
    const c = el("button", { type: "button", class: "copier", texte: "Copier" });
    c.onclick = () => copier(code).then(() => { c.textContent = "Copié !"; setTimeout(() => c.textContent = "Copier", 1500); });
    b.firstChild.append(c);
  }
  b.append(titre === "Résultat" || titre === "Entrée" ? el("pre", { class: "resultat", texte: code }) : colorer(code));
  return b;
}
function ficheMemo(n, f, ouverte) {
  const d = el("details", { class: "fiche", id: "memo-" + n.id + "-" + f.id }, el("summary", { texte: f.nom }));
  d.open = !!ouverte;
  d.append(el("p", { texte: f.description }));
  if (f.scratch) d.append(el("p", { class: "scratch" }, el("span", { texte: "En Scratch : " }), el("b", { texte: f.scratch })));
  if (f.modele) d.append(blocCode("Modèle", f.modele, false));
  if (f.exemple) d.append(blocCode("Exemple", f.exemple, true));
  if (f.entree) d.append(blocCode("Entrée", f.entree, false));
  if (f.resultat) d.append(blocCode("Résultat", f.resultat, false));
  if (f.remarques) d.append(el("ul", {}, ...f.remarques.map(r => el("li", { texte: r }))));
  return d;
}
function ouvrirMemo(lien) {
  const z = $("#memo-contenu"); z.textContent = "";
  $("#memo").hidden = false; document.body.classList.add("fige");
  const [nid, fid] = (lien || "").split(".");
  const n = MEMO.find(x => x.id === nid);
  $("#memo-retour").hidden = !n;
  if (!n) {
    $("#memo-titre").textContent = "Mémo Python";
    for (const x of MEMO) z.append(el("button", { type: "button", class: "notion", onclick: () => ouvrirMemo(x.id) }, el("b", { texte: x.nom }), el("span", { texte: x.resume })));
    z.scrollTop = 0; return;
  }
  $("#memo-titre").textContent = n.nom;
  z.append(el("p", { class: "utilite" }, el("b", { texte: "Utilité : " }), n.utilite));
  for (const f of n.fiches) z.append(ficheMemo(n, f, f.id === fid || n.fiches.length === 1));
  z.scrollTop = 0;
  if (fid) setTimeout(() => { const c = $("#memo-" + nid + "-" + fid); if (c) c.scrollIntoView({ block: "start" }); }, 30);
}
