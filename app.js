let python, cat, classe = null, equipe = null, serie = null, courant = null, infos = null;
let pret = false, occupe = false, anim = 0, decalage = 0, essais = 0, jeton = 0, choisis = [];
const zone = $("#code"), msg = $("#message");
const dire = (t, c = "") => { msg.textContent = t; msg.className = "message " + c; };
const annonce = (id) => (t, c = "") => { $(id).hidden = !t; $(id).textContent = t; $(id).className = "message " + c; };
const informer = annonce("#info"), informerEspace = annonce("#info-espace");
const montrer = (id) => { for (const v of ["accueil", "espace", "liste", "jeu", "tournoi"]) $("#" + v).hidden = v !== id; $("#maison").hidden = id === "accueil"; scrollTo(0, 0); };
// bouton maison : retour à l'accueil depuis n'importe quel écran (le code tapé est déjà gardé sur l'iPad)
$("#maison").onclick = () => { document.querySelectorAll(".voile").forEach(v => v.hidden = true); document.body.classList.remove("fige"); montrer("accueil"); };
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
const etape = (id) => { for (const e of ["etape-classe", "etape-groupe", "etape-noms", "etape-pins"]) $("#" + e).hidden = e !== id; };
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
// chaque élève tape son code perso (ou le choisit la première fois)
$("#valider-noms").onclick = () => {
  const z = $("#pins-champs"); z.textContent = ""; informer("");
  for (const c of choisis) {
    const e = classe.eleves.find(x => x.code === c);
    z.append(el("label", { class: "pin" }, el("span", {}, el("b", { texte: prenom(e) }), e.perso ? " : ton code perso" : " : choisis un code perso (4 chiffres)"),
      el("input", { class: "code", type: "password", inputmode: "numeric", pattern: "[0-9]*", maxlength: "4", autocomplete: "off", placeholder: "• • • •", "data-code": c })));
  }
  etape("etape-pins"); z.querySelector("input").focus();
};
$("#pins-retour").onclick = () => { informer(""); etape("etape-noms"); };
$("#form-pins").onsubmit = async (ev) => {
  ev.preventDefault();
  const pins = choisis.map(c => $(`#pins-champs input[data-code="${c}"]`).value.trim());
  if (pins.some(p => !/^\d{4}$/.test(p))) return informer("Le code perso fait 4 chiffres.", "ko");
  informer("Connexion…");
  try { await seConnecter(choisis, pins); informer(""); ouvrirEspace(); }
  catch (e) { informer(e.message, "ko"); }
};
const connexion = () => api("connexion", { classe: classe.code, groupe: equipe.groupe, codes: equipe.codes, pins: equipe.pins });
async function seConnecter(codes, pins) {
  const r = await api("connexion", { classe: classe.code, groupe: classe.groupe, codes, pins });
  decalage = r.maintenant - Date.now();
  ecrire("snt-equipe", { codes, t: Date.now() });
  equipe = { codes, pins, cle: r.cle, jeton: r.jeton, groupe: r.groupe, seance: r.seance, rendus: r.rendus, eleves: r.eleves.map(x => ({ ...x, ...decouper(x.eleve) })) };
}
async function actualiserEquipe() {
  if (!equipe) return;
  const avant = equipe.seance && equipe.seance.id;
  await seConnecter(equipe.codes, equipe.pins);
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
  if (td) z.append(journal(td.debut));
  if (td) z.append(el("p", { class: "doux", texte: td.but + " " + td.exos.length + " exercices, environ " + td.exos.reduce((a, e) => a + e.minutes, 0) + " minutes." + (equipe.codes.length < 2 ? "" : equipe.jeton ? " Chacun sur son iPad : à chaque exercice, un pilote tape le code et les autres l'aident. Les rôles tournent." : " Changez de clavier à chaque exercice.") }));
  z.append(el("button", { type: "button", class: "principal large", id: "commencer", texte: "Commencer le TD ▶", onclick: commencerTd }));
  if (equipe.jeton) z.append(el("p", {}, el("button", { type: "button", id: "aller-duel", texte: "Affronter d'autres équipes", onclick: () => ouvrirDuel() })));
}
setInterval(() => { if (equipe && !$("#espace").hidden && !document.hidden) actualiserEquipe().catch(() => {}); }, 20000);

async function commencerTd() {
  informerEspace(pret ? "" : "Chargement de Python, quelques secondes…");
  try { await preparer(); } catch (e) { return informerEspace(e.message, "ko"); }
  informerEspace("");
  if (equipe.codes.length > 1 && equipe.jeton && !tenue()) return choisirRole(commencerTd);
  const td = cat.tds.find(t => t.num === equipe.seance.td);
  serie = { mode: "td", prefixe: "snt-" + equipe.seance.id + "-" + equipe.cle, titre: "TD " + td.num + " : " + td.titre, exos: td.exos };
  const faits = relire(serie.prefixe + "-faits", {});
  for (const x of equipe.rendus) { faits[x.exo] = Math.max(faits[x.exo] || 0, x.statut); if (relire(serie.prefixe + "-" + x.exo, null) === null) garder(serie.prefixe + "-" + x.exo, x.programme); }
  garder(serie.prefixe + "-faits", faits);
  vuAnnonce = 0;
  ouvrir(td.exos.find(e => faits[e.id] !== 2)?.id || td.exos[0].id);
  envoyerFile();
}

// ---------- Un iPad par élève : pilote et copilotes ----------
// tenue : qui tient cet iPad (un code élève, ou « tous » : toute l'équipe sur cet iPad)
const cleRole = () => "snt-role-" + equipe.seance.id + "-" + equipe.cle;
const tenue = () => { const v = lire(cleRole(), null); return v === "tous" || equipe.codes.includes(v) ? v : null; };
const plusieursIpad = () => equipe && equipe.jeton && equipe.codes.length > 1 && tenue() !== "tous";
const piloteDe = (i) => { const o = equipe.cle.split("+"); return o[i % o.length]; };
let role = "tous", vuAnnonce = 0, vuDirect = 0, lecture = false, minuteurDirect;
function roleDe(i) { return !plusieursIpad() ? "tous" : piloteDe(i) === tenue() ? "pilote" : "copilote"; }
function choisirRole(suite) {
  const z = $("#role-contenu"); z.textContent = ""; $("#role-titre").textContent = "Qui tient cet iPad ?";
  const fixer = (v) => { ecrire(cleRole(), v); $("#role-fermer").onclick(); suite(); };
  z.append(el("p", { texte: "Si chacun a son iPad : choisis ton prénom. À chaque exercice, un pilote tape le code et les autres l'aident ; les rôles tournent." }));
  for (const e of equipe.eleves) z.append(el("button", { type: "button", class: "principal gros", texte: prenom(e), onclick: () => fixer(e.code) }));
  z.append(el("p", { class: "doux", texte: "Un seul iPad pour l'équipe (par exemple, plus de batterie) :" }),
    el("button", { type: "button", texte: "Toute l'équipe sur cet iPad", onclick: () => fixer("tous") }));
  $("#role").hidden = false; document.body.classList.add("fige");
}
$("#role-fermer").onclick = () => { $("#role").hidden = true; document.body.classList.remove("fige"); };
$("#changer-role").onclick = () => choisirRole(() => ouvrir(courant));
// le jeton (6 h) peut expirer : on en redemande un et on réessaie une fois
async function direct(action, d) {
  const envoi = () => api(action, { jeton: equipe.jeton, ...d });
  try { return await envoi(); }
  catch (e) {
    if (e.message !== "jeton") throw e;
    equipe.jeton = (await connexion()).jeton;
    return envoi();
  }
}
function envoyerDirect(d) {
  if (equipe.codes.length < 2 || !equipe.jeton) return;
  const q = equipe.eleves.find(x => x.code === piloteDe(serie.exos.findIndex(e => e.id === d.exo)));
  direct("direct.envoyer", { qui: q && tenue() !== "tous" ? prenom(q) : "", ...d }).catch(() => {});
}
async function lireDirect() {
  if (lecture || !serie || serie.mode !== "td" || $("#jeu").hidden || document.hidden || !(plusieursIpad() || lire(cleDuel(), null)) || !infos) return;
  lecture = true;
  const s = serie, exo = courant;
  try {
    const r = await direct("direct.lire", { exo, exos: s.exos.map(e => e.id) });
    if (serie !== s || courant !== exo || $("#jeu").hidden) return;
    if (JSON.stringify(r.duel) !== JSON.stringify(duel)) actif = Date.now();
    duel = r.duel; if (!duel) ecrire(cleDuel(), null); dessinerDuel();
    if (!plusieursIpad()) return;
    const faits = relire(s.prefixe + "-faits", {});
    let change = false;
    for (const [k, v] of Object.entries(r.statuts)) if (v > (faits[k] || 0)) { faits[k] = v; change = true; }
    if (change) { garder(s.prefixe + "-faits", faits); pastilles(); actif = Date.now(); }
    if (r.annonce && r.annonce.t > vuAnnonce) {
      vuAnnonce = r.annonce.t; actif = Date.now();
      if (r.annonce.exo !== exo && !occupe && !(role === "pilote" && faits[exo] !== 2) && s.exos.some(e => e.id === r.annonce.exo)) return void ouvrir(r.annonce.exo, true);
    }
    if (role === "copilote" && r.direct && r.direct.t > vuDirect && !occupe) {
      vuDirect = r.direct.t; actif = Date.now();
      if (zone.value !== r.direct.programme) { zone.value = r.direct.programme; garder(s.prefixe + "-" + exo, zone.value); numeroter(); }
      if (r.direct.message) dire("Pilote : " + r.direct.message, r.direct.classe);
    }
  } catch {} finally { lecture = false; }
}
// lecture adaptative : 3 s tant que ça bouge (30 s après le dernier changement), 5 s au repos.
// Mesuré en ligne : 17 iPad toutes les 5 s, 0 échec, ~0,85 s par réponse ; Google tient ce rythme.
let actif = 0;
(async function boucleDirect() { await lireDirect(); setTimeout(boucleDirect, Date.now() - actif < 30000 ? 3000 : 5000); })();

// ---------- Affrontement : des équipes se font la course pendant le TD (sans effet sur la note) ----------
let duel = null;
const cleDuel = () => "snt-duel-" + equipe.seance.id + "-" + equipe.cle;
function classerDuel() {
  return duel.equipes.map(x => ({ ...x, n: Object.keys(x.faits).length, t: Math.max(0, ...Object.values(x.faits)) })).sort((a, b) => b.n - a.n || a.t - b.t);
}
function dessinerDuel() {
  const z = $("#classement");
  if (!serie || (serie.mode !== "td" && serie.mode !== "duelprof")) return;
  const moi = serie.mode === "duelprof" ? "PROF" : equipe.cle;
  z.hidden = !duel; z.textContent = "";
  if (!duel) return;
  const total = serie.exos.length;
  z.append(el("button", { type: "button", class: "lien", texte: "Affrontement " + duel.code, onclick: () => serie.mode === "duelprof" ? ouvrirDuelProf() : ouvrirDuel() }),
    ...classerDuel().map((x, i) => el("span", { class: x.cle === moi ? "moi" : "", texte: (i + 1) + ". " + x.noms + " " + x.n + "/" + total + (x.n ? " · " + chrono(x.t) : "") })));
}
function ouvrirDuel(verifier = true) {
  const z = $("#role-contenu"), info = el("p", { class: "doux" }); z.textContent = "";
  $("#role-titre").textContent = "Affrontement";
  $("#role").hidden = false; document.body.classList.add("fige");
  const td = cat && cat.tds.find(t => t.num === equipe.seance.td), total = td ? td.exos.length : "?";
  const appliquer = (r) => { duel = r.duel; ecrire(cleDuel(), duel ? duel.code : null); dessinerDuel(); if (!$("#role").hidden) ouvrirDuel(false); };
  if (verifier && !duel && td) direct("direct.lire", { exo: td.exos[0].id, exos: [] }).then(r => r.duel && appliquer(r)).catch(() => {});
  const action = (nom, d) => async () => { info.textContent = "…"; try { appliquer(await direct(nom, d())); } catch (e) { info.textContent = e.message; } };
  if (duel) {
    z.append(el("p", { class: "doux", texte: "Code à donner aux autres équipes :" }), el("div", { class: "salon-code", texte: duel.code }),
      el("ul", { class: "joueurs" }, ...classerDuel().map(x => el("li", { class: x.cle === equipe.cle ? "moi" : "", texte: x.noms + " · " + x.n + "/" + total }))),
      el("p", { class: "doux", texte: "Le classement s'affiche au-dessus des exercices. Le temps compte à partir du début du TD. Ça ne change rien à la note." }),
      el("button", { type: "button", texte: "Quitter l'affrontement", onclick: async () => { try { await direct("duel.quitter", {}); } catch {} appliquer({ duel: null }); } }), info);
    return;
  }
  const champ = el("input", { class: "code", maxlength: "4", placeholder: "Code", autocapitalize: "characters", autocorrect: "off", autocomplete: "off", spellcheck: "false", "aria-label": "Code de l'affrontement" });
  z.append(el("p", { texte: "Faites la course avec d'autres équipes de la salle : celle qui réussit le plus d'exercices, le plus vite, gagne. Ça ne change rien à la note." }),
    el("button", { type: "button", class: "principal gros", texte: "Créer un affrontement", onclick: action("duel.creer", () => ({})) }),
    el("p", { class: "doux", texte: "Ou rejoins celui d'une autre équipe :" }),
    el("div", { class: "rangee" }, champ, el("button", { type: "button", class: "principal", texte: "Rejoindre", onclick: action("duel.rejoindre", () => ({ code: champ.value })) })), info);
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
  let file = relire("snt-file", []), renouvele = false;
  while (file.length) {
    const x = file[0];
    try { await api("rendre", x); $("#envoi").textContent = "✓ Travail envoyé au professeur."; }
    catch (e) {
      // jeton expiré : on en redemande un ; sans équipe connectée, le rendu attend dans la file
      if (e.message === "jeton") {
        if (!equipe || equipe.cle !== x.codes.slice().sort().join("+")) { $("#envoi").textContent = "Reconnectez-vous : votre travail sera renvoyé."; break; }
        if (renouvele) break; renouvele = true;
        try { equipe.jeton = (await connexion()).jeton; } catch { break; }
        garder("snt-file", relire("snt-file", []).map(y => y.n === x.n ? { ...y, jeton: equipe.jeton } : y)); file = relire("snt-file", []); continue;
      }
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
  $("#chrono").textContent = s ? "⏱ " + Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") : "TD terminé";
}, 1000);
// le professeur peut terminer le TD avant l'heure
setInterval(async () => {
  if (!serie || serie.mode !== "td" || $("#jeu").hidden) return;
  const id = equipe.seance.id;
  try {
    const r = await connexion();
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
  z.append(el("h2", { class: "titre-section", texte: "Mission Mars" }));
  carteMars(z);
  z.append(el("h2", { class: "titre-section", texte: "Par notion" }));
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
// Carte de la campagne : une zone = une série de missions robot, étoiles gardées dans le navigateur
const POS_ZONES = [[70, 198], [175, 105], [285, 185], [385, 90], [480, 172], [550, 55]];
function carteMars(z) {
  const et = relire("snt-etoiles", {}), faits = relire("snt-libre-faits", {});
  const bilan = cat.zones.map(zn => ({ et: zn.exos.reduce((s, e) => s + (et[e.id] || 0), 0), max: 3 * zn.exos.length, faits: zn.exos.filter(e => faits[e.id] === 2).length }));
  let choisie = relire("snt-zone", null);
  if (choisie === null || !cat.zones[choisie]) { choisie = bilan.findIndex((b, i) => b.faits < cat.zones[i].exos.length); if (choisie < 0) choisie = 0; }
  const total = bilan.reduce((s, b) => s + b.et, 0), maxi = bilan.reduce((s, b) => s + b.max, 0);
  const chemin = POS_ZONES.map(p => p.join(",")).join(" ");
  let svg = '<svg viewBox="0 0 620 280" role="img" aria-label="Carte des zones de Mars">'
    + '<defs><radialGradient id="sol" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#c4683f"/><stop offset="1" stop-color="#7a3520"/></radialGradient></defs>'
    + '<rect width="620" height="280" fill="url(#sol)"/>';
  [[120, 60, 26], [240, 250, 34], [430, 240, 22], [520, 140, 18], [330, 40, 20], [40, 110, 16]].forEach(([x, y, r]) =>
    svg += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.6}" fill="#6b2d1a" opacity=".55"/><ellipse cx="${x}" cy="${y - r * 0.12}" rx="${r * 0.8}" ry="${r * 0.42}" fill="#8f4428" opacity=".6"/>`);
  svg += `<polyline points="${chemin}" fill="none" stroke="#f4d9c4" stroke-width="3" stroke-dasharray="7 7" opacity=".8"/>`;
  cat.zones.forEach((zn, i) => {
    const [x, y] = POS_ZONES[i], b = bilan[i], fini = b.faits === zn.exos.length, entame = b.faits > 0;
    const coul = fini ? "#3f9e5a" : entame ? "#e0a030" : "#5b4a44";
    svg += `<g class="zone${i === choisie ? " choisie" : ""}" data-zone="${i}" tabindex="0" role="button" aria-label="${zn.titre}">`
      + `<rect x="${x - 55}" y="${y - 26}" width="110" height="104" fill="transparent"/>`
      + `<circle cx="${x}" cy="${y}" r="${i === choisie ? 22 : 18}" fill="${coul}" stroke="#fff" stroke-width="${i === choisie ? 4 : 2}"/>`
      + `<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${i + 1}</text>`
      + `<text x="${x}" y="${y + 40}" text-anchor="middle" font-size="13" font-weight="600" fill="#fff" stroke="#5a2414" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${zn.titre}</text>`
      + `<text x="${x}" y="${y + 55}" text-anchor="middle" font-size="12" font-style="italic" fill="#f4e4d8" stroke="#5a2414" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${zn.notion}</text>`
      + `<text x="${x}" y="${y + 71}" text-anchor="middle" font-size="12" fill="#ffd98a" stroke="#5a2414" stroke-width="4" paint-order="stroke" stroke-linejoin="round">★ ${b.et} / ${b.max}</text></g>`;
  });
  svg += `<text x="606" y="268" text-anchor="end" font-size="13" fill="#fff" opacity=".85">★ ${total} / ${maxi}</text></svg>`;
  const carte = el("div", { class: "mars-carte" }); carte.innerHTML = svg;
  const zn = cat.zones[choisie], et2 = et;
  const missions = el("div", { class: "mars-zone" }, el("h3", { texte: (choisie + 1) + ". " + zn.titre + " · " + zn.notion }));
  const ligne = el("ol", { class: "missions" });
  zn.exos.forEach((e, k) => {
    const n = et2[e.id] || 0, ok = faits[e.id] === 2;
    ligne.append(el("li", {}, el("button", { class: "mission" + (ok ? " fait" : ""), onclick: () => { serie.exos = zn.exos; serie.titre = "Mars · " + zn.titre; ouvrir(e.id); } },
      el("span", { class: "m-num", texte: String(k + 1) }),
      el("span", { class: "m-nom", texte: e.titre }),
      el("span", { class: "m-et", texte: "★".repeat(n) + "☆".repeat(3 - n) }))));
  });
  missions.append(ligne);
  z.append(carte, missions);
  carte.querySelectorAll("[data-zone]").forEach(g => {
    const aller = () => { garder("snt-zone", +g.dataset.zone); listeEntrainement(); };
    g.addEventListener("click", aller);
    g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); aller(); } });
  });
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
      if (!c.disponible) bloc.append(el("p", { texte: c.quand ? "Corrigé disponible " + quandFr(c.quand) + "." : "Corrigé disponible quand tous les groupes auront fait ce TD." }));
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
  if (serie.mode === "libre") envoyerProgression();
  if (serie.mode === "td" && equipe) ouvrirEspace(); else if (serie.mode === "tournoi") ouvrirTournoi(); else if (serie.mode === "duelprof") montrer("accueil"); else listeEntrainement();
};

// ---------- Dessin de la mission (mars.js) ----------
Mars.init($("#carte"));
function dessiner(monde) { Mars.montrer(monde); }
function animer(r) {
  const numero = ++anim;
  Mars.montrer(r.monde);
  return Mars.jouer(r.etapes, () => numero === anim);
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
  if (!pret || occupe || !infos || zone.readOnly) return;
  const v = ++versionSaisie, ligne = zone.value.slice(0, zone.selectionStart).split("\n").length;
  try { const r = await demander("verifier_saisie", [nettoyer(zone.value), ligne], 3000); if (v === versionSaisie) afficherIndice(r.aide); } catch {}
}

// ---------- Exercice ----------
function pastilles() {
  const faits = relire(serie.prefixe + "-faits", {}), n = $("#pastilles"); n.textContent = "";
  serie.exos.forEach((e, i) => n.append(el("button", { class: (e.id === courant ? "actif " : "") + (faits[e.id] === 2 ? "fait" : ""), texte: (faits[e.id] === 2 ? "✓ " : "") + (i + 1), "aria-label": e.titre, onclick: () => !occupe && ouvrir(e.id) })));
}
async function ouvrir(id, suivre = false) {
  const moi = ++jeton; anim++; clearTimeout(minuteur); clearTimeout(minuteurDirect);
  const quitteReussi = serie.mode === "td" && courant && relire(serie.prefixe + "-faits", {})[courant] === 2;
  montrer("jeu"); courant = id; infos = null; essais = 0; $("#lancer").disabled = true; dire("Chargement…");
  const graine = Math.floor(Math.random() * 1e5), f = await demander("fiche", [id, graine], 10000);
  if (moi !== jeton) return;
  infos = f;
  const i = serie.exos.findIndex(e => e.id === id), e = serie.exos[i];
  const td = serie.mode === "td" && equipe;
  role = td ? roleDe(i) : "tous";
  const pilote = td && equipe.eleves.find(x => x.code === piloteDe(i));
  $("#qui").textContent = serie.titre + (td && equipe.codes.length > 1 ? (role === "tous" ? " · au clavier : " + prenom(equipe.eleves[i % equipe.eleves.length]) : " · pilote : " + prenom(pilote)) : "");
  $("#bandeau").hidden = !td || equipe.codes.length < 2;
  $("#changer-role").hidden = !(equipe && equipe.jeton);
  $("#bandeau-texte").textContent = role === "pilote" ? "Tu es pilote : toi seul tapes le code. Tes copilotes ont l'Aide, l'Exemple et le Mémo."
    : role === "copilote" ? "Pilote : " + prenom(pilote) + ". Tu suis son code et tu l'aides. Il arrive avec quelques secondes de retard. ▶ Tester le lance chez toi, sans rien rendre."
    : "Toute l'équipe sur cet iPad : changez de clavier à chaque exercice.";
  zone.readOnly = role === "copilote";
  $("#raz").hidden = $("#touches").hidden = role === "copilote";
  $("#lancer").textContent = role === "copilote" ? "▶ Tester" : "▶ Exécuter";
  $("#jeu .aides").hidden = role === "pilote";
  $("#consigne").innerHTML = "<h2>" + (i + 1) + ". " + infos.titre + (e.points ? " <span class='doux'>(" + e.points + " points · environ " + e.minutes + " min)</span>" : "") + "</h2>" + infos.consigne;
  if (infos.histoire) $("#consigne").prepend(journal(infos.histoire));
  $("#classement").hidden = serie.mode !== "tournoi";
  if (serie.mode === "tournoi") dessinerClassement();
  if (serie.mode === "td" || serie.mode === "duelprof") dessinerDuel();
  if (infos.objectif && serie.mode !== "td") $("#consigne").append(el("p", { class: "doux etoiles-but", texte: "★★★ si le programme fait " + infos.objectif + " lignes ou moins (sans compter les commentaires)." }));
  zone.value = relire(serie.prefixe + "-" + id, null) ?? infos.depart;
  marques.ko = marques.indice = null; numeroter(); afficherIndice(null);
  $("#carte").hidden = infos.type !== "robot"; $("#images").hidden = infos.type !== "image";
  fonctionsUtiles(infos.outils || []);
  $("#tests").textContent = ""; $("#sortie").hidden = true; $("#envoi").textContent = "";
  $("#aide").hidden = true; $("#aide").textContent = "";
  $("#btn-aide").hidden = !infos.aide; $("#btn-exemple").hidden = !infos.memo;
  $("#solution").hidden = true; $("#solution").open = false;
  if (infos.type === "robot") dessiner(infos.monde, { x: 0, y: 0, d: 0 });
  if (infos.type === "image") { peindre($("#avant"), infos.scene, infos.scene.pixels); peindre($("#apres"), infos.scene, null); }
  pastilles(); dire(""); $("#lancer").disabled = false;
  vuDirect = 0;
  if (td && !suivre && (role !== "copilote" || quitteReussi)) { vuAnnonce = Math.max(vuAnnonce, maintenant()); envoyerDirect({ exo: id, annonce: true, ...(role !== "copilote" && { programme: zone.value }) }); }
  if (td) lireDirect();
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
  occupe = true; $("#lancer").disabled = true; zone.blur(); clearTimeout(minuteur); clearTimeout(minuteurDirect); versionSaisie++; afficherIndice(null);
  const id = courant, s = serie, programme = nettoyer(zone.value), moi = jeton;
  let statut = 0, etoiles = 0;
  dire("Exécution…");
  try {
    if (!pret) await preparer();
    const r = await demander("lancer", [id, programme, Math.floor(Math.random() * 1e5)], 7000);
    statut = r.statut; etoiles = r.etoiles || 0;
    if (moi === jeton) {
      $("#sortie").hidden = !r.sortie; $("#sortie").textContent = r.sortie;
      if (infos.type === "robot") { $("#carte").scrollIntoView({ block: "nearest", behavior: "smooth" }); await animer(r); }
      else { tableTests(r.essais, r.entete); if (infos.type === "image") peindre($("#apres"), infos.scene, r.image); }
    }
    if (moi === jeton) {
      if (!r.erreur) {
        marquer("ko", null);
        let txt = (infos.type === "robot" ? "Mission réussie." : "Tous les tests sont bons.") + (s.mode !== "td" ? "" : role === "tous" ? " Changez de clavier pour l'exercice suivant." : role === "copilote" ? " (test sur ton iPad : seul le pilote rend le travail)" : " Passez à l'exercice suivant : les rôles tournent.");
        if (r.etoiles && s.mode === "libre") {
          const et = relire("snt-etoiles", {}); et[id] = Math.max(et[id] || 0, r.etoiles); garder("snt-etoiles", et);
          txt = "★".repeat(r.etoiles) + "☆".repeat(3 - r.etoiles) + "  " + txt + (r.etoiles < 3 ? " Pour 3 étoiles : " + r.objectif + " lignes ou moins." : "");
        }
        dire(txt, "ok");
        if (infos.fin) msg.append(journal(infos.fin));
        boutonSuivant(s, id);
      }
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
  const rend = s.mode === "td" && role !== "copilote";
  const faits = relire(s.prefixe + "-faits", {});
  if (s.mode !== "td" || rend) if (statut >= (faits[id] || 0)) { faits[id] = statut; garder(s.prefixe + "-faits", faits); }
  if (s.mode === "libre" && statut) progressionModifiee();
  if (s.mode === "tournoi" && statut === 2) tournoiReussi(id, etoiles);
  if (s.mode === "duelprof" && statut === 2) duelProfReussi(id);
  if (rend && moi === jeton) envoyerDirect({ exo: id, programme, message: msg.textContent.replace(/(Exercice suivant|Retour à la liste) ›$/, ""), ok: statut === 2, statut });
  if (rend) {
    const file = relire("snt-file", []);
    file.push({ n: Date.now() + Math.random(), classe: classe.code, codes: equipe.codes, jeton: equipe.jeton, seance: equipe.seance.id, exo: id, programme, statut });
    garder("snt-file", file); envoyerFile();
  }
  occupe = false;
  if (moi === jeton) { pastilles(); $("#lancer").disabled = false; }
};
// Le récit : MISTA D. RICE, le rival de la mission, a son portrait à côté de chacune de ses apparitions
const PORTRAIT = '<svg class="portrait" viewBox="13 9 54 54" role="img" aria-label="MISTA D. RICE"><rect x="0" y="0" width="80" height="80" fill="#2a1d3a"/>'
  + '<path d="M12 80c2-15 13-22 28-22s26 7 28 22z" fill="#1c1c22"/><path d="M33 58l7 10 7-10z" fill="#f4f1ea"/><path d="M38.5 61h3l1 9-2.5 3-2.5-3z" fill="#c9a227"/>'
  + '<path d="M34 52h12v8l-6 4-6-4z" fill="#5c3a21"/><circle cx="25.5" cy="37" r="3" fill="#5c3a21"/><circle cx="54.5" cy="37" r="3" fill="#5c3a21"/><ellipse cx="40" cy="36" rx="15" ry="18" fill="#6b4226"/>'
  + '<path d="M25 33c0-12 6-18 15-18s15 6 15 18c-2-6-6-9-15-9s-13 3-15 9z" fill="#141414"/>'
  + '<path d="M28.5 42c1.5 7 5.5 11.5 11.5 11.5s10-4.5 11.5-11.5c-2 3-4 4.5-6 4.8-1.5-1.5-3.5-2-5.5-2s-4 .5-5.5 2c-2-.3-4-1.8-6-4.8z" fill="#1a1a1a"/><path d="M36 48.5c2.5 1.2 5.5 1.2 8 0" stroke="#e8d9c8" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
  + '<circle cx="34" cy="36" r="4.6" fill="none" stroke="#c9a227" stroke-width="1.6"/><circle cx="46" cy="36" r="4.6" fill="none" stroke="#c9a227" stroke-width="1.6"/><path d="M38.6 36h2.8" stroke="#c9a227" stroke-width="1.6"/>'
  + '<circle cx="34" cy="36.5" r="1.3" fill="#141414"/><circle cx="46" cy="36.5" r="1.3" fill="#141414"/><path d="M30 30.5l7-1.2M50 30.5l-7-1.2" stroke="#141414" stroke-width="1.8" stroke-linecap="round"/></svg>';
function journal(texte) {
  const p = el("p", { class: "journal" });
  if (/MISTA D\. RICE|M\. D\. R\./.test(texte)) { p.classList.add("rival"); p.innerHTML = PORTRAIT; }
  p.append(el("span", { texte }));
  return p;
}
// après une réussite : aller directement à l'exercice suivant (en TD : le prochain pas encore réussi)
function boutonSuivant(s, id) {
  if (s.mode === "tournoi" || role === "copilote") return;
  const i = s.exos.findIndex(e => e.id === id), faits = relire(s.prefixe + "-faits", {});
  const suiv = s.mode === "td" ? [...s.exos.slice(i + 1), ...s.exos.slice(0, i)].find(e => faits[e.id] !== 2) : s.exos[i + 1];
  if (s.mode === "td" && !suiv) { const td = cat.tds.find(t => t.num === equipe.seance.td); return void msg.append(el("p", { texte: "Tous les exercices du TD sont réussis." }), journal(td.fin)); }
  msg.append(el("p", {}, el("button", { type: "button", class: "principal", id: "suivant", texte: suiv ? "Exercice suivant ›" : "Retour à la liste ›",
    onclick: () => suiv ? ouvrir(suiv.id) : $("#jeu [data-retour]").onclick() })));
}
$("#raz").onclick = () => { if (infos && confirm("Revenir au programme de départ ?")) { zone.value = infos.depart; modifie(); } };
function modifie() {
  if (!infos) return;
  garder(serie.prefixe + "-" + courant, zone.value);
  numeroter(); clearTimeout(minuteur); versionSaisie++;
  minuteur = setTimeout(verifierSaisie, 1200);
  if (serie.mode === "td" && role !== "copilote") { clearTimeout(minuteurDirect); const exo = courant; minuteurDirect = setTimeout(() => courant === exo && envoyerDirect({ exo, programme: zone.value }), 800); }
}
zone.addEventListener("input", modifie);
function inserer(t) { if (zone.readOnly) return; zone.setRangeText(t, zone.selectionStart, zone.selectionEnd, "end"); modifie(); }
zone.addEventListener("keydown", (e) => {
  if (e.key === "Tab") { e.preventDefault(); inserer("    "); }
  if (e.key === "Enter" && !e.isComposing) {
    e.preventDefault();
    const avant = zone.value.slice(0, zone.selectionStart).split("\n").pop();
    inserer("\n" + avant.match(/^ */)[0] + (/:\s*(#.*)?$/.test(avant) ? "    " : ""));
  }
});
function desindenter() {
  if (zone.readOnly) return;
  const d = zone.value.lastIndexOf("\n", zone.selectionStart - 1) + 1, n = Math.min(4, zone.value.slice(d).match(/^ */)[0].length), p = zone.selectionStart;
  zone.setRangeText("", d, d + n); zone.selectionStart = zone.selectionEnd = Math.max(d, p - n); modifie();
}
for (const [nom, t] of [["→|", "    "], ["|←", null], [":", ":"], ["( )", "()"], ["_", "_"], ["=", "="], ["==", "=="], ['" "', '""'], ["[ ]", "[]"], ["+", "+"], ["-", "-"], ["*", "*"], ["/", "/"], ["//", "//"], ["<", "<"], [">", ">"], ["#", "#"], ["def", "def "], ["return", "return "], ["if", "if "], ["for", "for "], ["while", "while "]]) {
  const b = el("button", { type: "button", texte: nom });
  b.addEventListener("pointerdown", (e) => e.preventDefault());
  b.onclick = () => { if (t === null) desindenter(); else { inserer(t); if (["()", '""', "[]"].includes(t)) zone.selectionStart = zone.selectionEnd = zone.selectionEnd - 1; } zone.focus({ preventScroll: true }); };
  $("#touches").append(b);
}

// Fonctions utiles : un toucher insère (pilote), un appui long ou un toucher en lecture seule explique
function fonctionsUtiles(liste) {
  const z = $("#fonctions-liste"), info = $("#fonctions-info");
  z.textContent = ""; info.hidden = true; $("#fonctions").hidden = !liste.length;
  for (const [nom, t, aide] of liste) {
    const b = el("button", { type: "button", texte: nom, title: aide });
    let minuteurAppui, long = false;
    const expliquer = () => { info.textContent = nom + " : " + aide; info.hidden = false; };
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); long = false; minuteurAppui = setTimeout(() => { long = true; expliquer(); }, 500); });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => clearTimeout(minuteurAppui));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.onclick = () => {
      if (long) return;
      if (zone.readOnly) return expliquer();
      const [avant, apres = ""] = t.split("¦");
      inserer(avant + apres); zone.selectionStart = zone.selectionEnd = zone.selectionEnd - apres.length;
      info.hidden = true; zone.focus({ preventScroll: true });
    };
    z.append(b);
  }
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
