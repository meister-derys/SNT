// ---------- Profil de l'élève : un prénom, gardé sur cet iPad ----------
let profil = lire("snt-profil", null), progSale = false;
if (profil && !profil.pin) profil = null; // profil d'avant le code perso : on le refait
// mode professeur : ouvert depuis l'espace professeur (jeton valable 6 h), nom « M. DERYS »
const modeProf = lire("snt-prof", null);
if (modeProf && Date.now() - modeProf.t < 6 * 3600e3) profil = { prof: true, jeton: modeProf.jeton, prenom: "M. DERYS", groupe: modeProf.groupe || "Groupe A" };
$("#aller-duel-prof").hidden = !(profil && profil.prof);
const ident = () => profil.prof ? { prof: profil.jeton, groupe: profil.groupe } : { classe: profil.classe, code: profil.code, pin: profil.pin };
// code perso refusé (changé ou oublié) : on redemande le profil
const pinRefuse = (e) => { if (/Code perso incorrect|code perso \(bouton/.test(e.message)) { profil = null; ecrire("snt-profil", null); majBoutonProfil(); return true; } };
const majBoutonProfil = () => { $("#btn-profil").textContent = profil ? profil.prenom : "Profil"; };
majBoutonProfil();
const fermerProfil = () => { $("#profil").hidden = true; document.body.classList.remove("fige"); };
$("#profil-fermer").onclick = fermerProfil;
$("#btn-profil").onclick = () => ouvrirProfil();

function ouvrirProfil(suite, changer = false) {
  const z = $("#profil-contenu"); z.textContent = "";
  $("#profil").hidden = false; document.body.classList.add("fige");
  const note = el("p", { class: "doux" });
  if (profil && profil.prof) {
    z.append(el("p", {}, "Mode professeur : vous jouez sous le nom ", el("b", { texte: "M. DERYS" }), "."),
      el("p", { class: "doux", texte: "Groupe pour les tournois (créer un salon, voir la liste) :" }),
      ...["Groupe A", "Groupe B"].map(g => el("button", { type: "button", class: g === profil.groupe ? "principal gros" : "gros", texte: g, onclick: () => { profil.groupe = g; ecrire("snt-prof", { ...modeProf, groupe: g }); ouvrirProfil(suite); } })),
      el("button", { type: "button", class: "principal", texte: "OK", onclick: () => { fermerProfil(); suite && suite(); } }),
      el("button", { type: "button", class: "lien", texte: "Quitter le mode professeur", onclick: () => { ecrire("snt-prof", null); location.reload(); } }));
    return;
  }
  if (profil && !changer) {
    z.append(el("p", {}, "Tu es ", el("b", { texte: profil.prenom }), " (" + profil.groupe + ")."),
      el("p", { class: "doux", texte: "Ta progression de l'entraînement et de Mission Mars est sauvegardée : tu la retrouves sur n'importe quel iPad avec ce profil." }),
      el("button", { type: "button", texte: "Changer de profil", onclick: () => ouvrirProfil(suite, true) }),
      el("button", { type: "button", class: "principal", texte: "OK", onclick: () => { fermerProfil(); suite && suite(); } }));
    return;
  }
  const etapeClasse = () => {
    z.textContent = "";
    const champ = el("input", { class: "code", maxlength: "8", placeholder: "Code de classe", autocapitalize: "characters", autocorrect: "off", autocomplete: "off", spellcheck: "false", "aria-label": "Code de classe" });
    champ.value = lire("snt-classe", "");
    const valider = async () => {
      note.textContent = "Connexion…";
      try {
        const code = champ.value.trim().toUpperCase(), r = await api("classe", { classe: code });
        ecrire("snt-classe", code);
        etapeGroupe({ code, groupes: r.groupes, eleves: r.eleves.map(e => ({ ...e, ...decouper(e.eleve) })) });
      } catch (e) { note.textContent = e.message; }
    };
    champ.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); valider(); } });
    z.append(el("p", { texte: "Code de classe écrit au tableau :" }), el("div", { class: "rangee" }, champ, el("button", { type: "button", class: "principal", texte: "Suivant", onclick: valider })), note);
  };
  const etapeGroupe = (c) => {
    z.textContent = "";
    z.append(el("p", { texte: "Ton groupe :" }), ...c.groupes.map(g => el("button", { type: "button", class: "principal gros", texte: g, onclick: () => etapePrenom(c, g) })));
  };
  const etapePrenom = (c, g) => {
    z.textContent = "";
    const grille = el("div", { class: "grille" });
    c.eleves.filter(e => !e.groupe || e.groupe === g).sort((a, b) => prenom(a).localeCompare(prenom(b), "fr")).forEach(e =>
      grille.append(el("button", { type: "button", class: "nom", onclick: () => etapePin(c, g, e) }, el("b", { texte: prenom(e) }))));
    z.append(el("p", { texte: "Ton prénom :" }), grille, el("button", { type: "button", class: "lien", texte: "‹ Changer de groupe", onclick: () => etapeGroupe(c) }));
  };
  const etapePin = async (c, g, e) => {
    z.textContent = ""; note.textContent = "";
    let nouveau;
    try { nouveau = (await api("profil.entrer", { classe: c.code, code: e.code })).nouveau; } catch (err) { z.append(note); note.textContent = err.message; return; }
    const champ = el("input", { class: "code", inputmode: "numeric", pattern: "[0-9]*", maxlength: "4", autocomplete: "off", placeholder: "• • • •", "aria-label": "Code perso" });
    const valider = async () => {
      const pin = champ.value.trim();
      if (!/^\d{4}$/.test(pin)) return void (note.textContent = "Le code perso fait 4 chiffres.");
      note.textContent = "Vérification…";
      try { await api("profil.entrer", { classe: c.code, code: e.code, pin }); choisir(c, g, e, pin); }
      catch (err) { note.textContent = err.message; champ.value = ""; }
    };
    champ.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); valider(); } });
    z.append(el("p", {}, el("b", { texte: prenom(e) }), nouveau ? " : choisis ton code perso à 4 chiffres. Retiens-le, il protège ta progression. Si tu l'oublies, le professeur le retrouve." : " : tape ton code perso."),
      el("div", { class: "rangee" }, champ, el("button", { type: "button", class: "principal", texte: "Valider", onclick: valider })), note,
      el("button", { type: "button", class: "lien", texte: "‹ Ce n'est pas moi", onclick: () => etapePrenom(c, g) }));
    champ.focus();
  };
  const choisir = async (c, g, e, pin) => {
    if (profil && profil.code !== e.code) { await envoyerProgression(); garder("snt-libre-faits", {}); garder("snt-etoiles", {}); } // iPad prêté : on ne mélange pas deux élèves
    profil = { classe: c.code, groupe: g, code: e.code, prenom: prenom(e), pin };
    ecrire("snt-profil", profil); majBoutonProfil(); fermerProfil();
    progSale = true; await envoyerProgression();
    suite && suite();
  };
  etapeClasse();
}

// ---------- Progression : fusion en gardant le maximum, envoi groupé (30 s) ----------
function fusionLocale(d) {
  let change = false;
  for (const [cle, k] of [["snt-libre-faits", "faits"], ["snt-etoiles", "etoiles"]]) {
    const local = relire(cle, {});
    for (const [id, v] of Object.entries(d[k] || {})) if (v > (local[id] || 0)) { local[id] = v; change = true; }
    garder(cle, local);
  }
  if (change && !$("#liste").hidden && serie && serie.mode === "libre") listeEntrainement();
}
function progressionModifiee() { progSale = true; }
async function envoyerProgression() {
  if (!profil || profil.prof || !progSale) return;
  progSale = false;
  try { fusionLocale((await api("progression.ecrire", { ...ident(), donnees: { faits: relire("snt-libre-faits", {}), etoiles: relire("snt-etoiles", {}) } })).donnees); }
  catch (e) { progSale = !pinRefuse(e); }
}
if (profil && !profil.prof) api("progression.lire", ident()).then(r => fusionLocale(r.donnees)).catch(pinRefuse);
setInterval(envoyerProgression, 30000);
document.addEventListener("visibilitychange", () => { if (document.hidden) envoyerProgression(); });

// ---------- Tournoi ----------
// T : le salon où je suis (gardé 2 h) ; T.d : dernière lecture du serveur ; T.vue : manche que je joue
let T = lire("snt-tournoi", null), ecartT = 0, lectureT = false;
if (T && Date.now() - T.t > 2 * 3600e3) T = null;
const infoT = annonce("#tournoi-info");
const exoMeta = (id) => [...cat.chapitres, ...cat.zones].flatMap(c => c.exos).find(e => e.id === id) || { id, titre: id, type: "robot" };
const chrono = (ms) => Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");
const quitterT = () => { T = null; ecrire("snt-tournoi", null); ouvrirTournoi(); };

$("#aller-tournoi").onclick = () => ouvrirTournoi();
$("#tournoi [data-retour]").onclick = () => montrer("accueil");

async function ouvrirTournoi() {
  if (!profil) return ouvrirProfil(ouvrirTournoi);
  montrer("tournoi"); infoT("");
  if (!pret) { $("#tournoi-contenu").textContent = "Chargement de Python…"; try { await preparer(); } catch (e) { return infoT(e.message, "ko"); } }
  if (T) { if (T.d) dessinerTournoi(); await lireTournoi(); return; }
  accueilTournoi();
}

function accueilTournoi() {
  $("#tournoi-titre").textContent = "Tournoi";
  const z = $("#tournoi-contenu"); z.textContent = "";
  // notions au choix (plusieurs possibles) ; les exercices sont tirés au hasard parmi elles, dans l'ordre du cours
  const coches = new Set(lire("snt-tournoi-notions", [0]).filter(i => cat.chapitres[i]));
  const choix = el("div", { class: "rangee notions" });
  cat.chapitres.forEach((c, i) => { const b = el("button", { type: "button", texte: c.titre, "aria-pressed": String(coches.has(i)), class: coches.has(i) ? "principal" : "", onclick: () => { coches.has(i) ? coches.delete(i) : coches.add(i); b.className = coches.has(i) ? "principal" : ""; b.setAttribute("aria-pressed", String(coches.has(i))); } }); choix.append(b); });
  let n = 4;
  const nombres = el("div", { class: "rangee" }, el("span", { texte: "Exercices :" }));
  [3, 4, 5].forEach(k => { const b = el("button", { type: "button", texte: String(k), "aria-pressed": String(k === n), onclick: () => { n = k; nombres.querySelectorAll("button").forEach(x => { x.className = x === b ? "principal" : ""; x.setAttribute("aria-pressed", String(x === b)); }); } }); if (k === n) b.className = "principal"; nombres.append(b); });
  const creer = async () => {
    const ch = [...coches].sort((a, b) => a - b), tous = ch.flatMap(i => cat.chapitres[i].exos.map(e => e.id));
    if (tous.length < n) return infoT(ch.length ? "Pas assez d'exercices : coche une autre notion ou choisis moins d'exercices." : "Coche au moins une notion.", "ko");
    ecrire("snt-tournoi-notions", ch);
    const tires = [...tous]; for (let i = tires.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tires[i], tires[j]] = [tires[j], tires[i]]; }
    const exos = tires.slice(0, n).sort((a, b) => tous.indexOf(a) - tous.indexOf(b));
    infoT("Création du salon…");
    try { entrerSalon(await api("tournoi.creer", { ...ident(), exos, titre: ch.map(i => cat.chapitres[i].titre).join(", ").slice(0, 60) })); }
    catch (e) { infoT(e.message, "ko"); if (pinRefuse(e)) ouvrirProfil(ouvrirTournoi); }
  };
  const champ = el("input", { class: "code", maxlength: "4", placeholder: "Code", autocapitalize: "characters", autocorrect: "off", autocomplete: "off", spellcheck: "false", "aria-label": "Code du salon" });
  const rejoindre = async (code, spectateur = false) => {
    infoT("Connexion au salon…");
    try { entrerSalon(await api("tournoi.rejoindre", { ...ident(), salon: code, spectateur })); }
    catch (e) { infoT(e.message, "ko"); if (pinRefuse(e)) ouvrirProfil(ouvrirTournoi); }
  };
  champ.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); rejoindre(champ.value); } });
  const salons = el("div", { class: "salons" }, el("p", { class: "doux", texte: "Chargement…" }));
  const actualiser = async () => {
    try {
      // le professeur voit les salons des deux groupes, et peut les regarder sans jouer
      const groupes = profil.prof ? ["Groupe A", "Groupe B"] : [profil.groupe];
      const listes = await Promise.all(groupes.map(g => api("tournoi.liste", { ...(profil.prof ? { prof: profil.jeton } : { classe: profil.classe }), groupe: g })));
      const tous = listes.flatMap((r, k) => r.salons.map(s => ({ ...s, groupe: groupes[k] })));
      salons.textContent = "";
      if (!tous.length) salons.append(el("p", { class: "doux", texte: "Aucun salon pour l'instant. Crée le tien !" }));
      tous.reverse().forEach(s => {
        const infos = [el("span", {}, el("b", { texte: s.code }), " · " + s.titre + " · salon de " + s.createur + (profil.prof ? " · " + s.groupe : "")), el("span", { class: "doux", texte: s.joueurs + " joueur" + (s.joueurs > 1 ? "s" : "") + (s.enCours ? " · en course" : "") })];
        salons.append(profil.prof
          ? el("div", { class: "salon-prof" }, el("div", {}, ...infos), el("div", { class: "rangee" }, el("button", { type: "button", class: "principal", texte: "Regarder", onclick: () => rejoindre(s.code, true) }), el("button", { type: "button", texte: "Jouer", onclick: () => rejoindre(s.code) })))
          : el("button", { type: "button", onclick: () => rejoindre(s.code) }, ...infos));
      });
    } catch (e) { salons.textContent = e.message; }
  };
  z.append(el("p", { class: "doux", texte: "Mêmes exercices pour tout le monde, au même moment. Le premier qui réussit tout gagne. Ça ne compte pas dans la note." }),
    el("section", { class: "carte" }, el("h2", { texte: "Créer un salon" }), el("p", { class: "doux", texte: "Notions (une ou plusieurs) :" }), choix, el("p", {}), nombres, el("p", {}, el("button", { type: "button", class: "principal large", texte: "Créer le salon", onclick: creer }))),
    el("section", { class: "carte" }, el("h2", { texte: "Rejoindre un salon" }), el("div", { class: "rangee" }, champ, el("button", { type: "button", class: "principal", texte: "Rejoindre", onclick: () => rejoindre(champ.value) }), profil.prof ? el("button", { type: "button", texte: "Regarder", onclick: () => rejoindre(champ.value, true) }) : null),
      el("h2", { class: "titre-section", texte: profil.prof ? "Salons en cours" : "Salons de ton groupe" }), salons, el("p", {}, el("button", { type: "button", texte: "Actualiser", onclick: actualiser }))));
  actualiser();
}

function entrerSalon(r) {
  T = { jeton: r.jeton, salon: r.salon, t: Date.now(), vue: 0 };
  ecrire("snt-tournoi", T); infoT("");
  lireTournoi();
}

async function lireTournoi() {
  if (!T || lectureT) return;
  lectureT = true;
  try {
    const r = await api("tournoi.lire", { jeton: T.jeton });
    ecartT = r.maintenant - Date.now();
    if (!T) return;
    T.d = r;
    if (!$("#tournoi").hidden) dessinerTournoi();
    if (!$("#jeu").hidden && serie && serie.mode === "tournoi") { dessinerClassement(); if (phaseT() === "fin" || r.salon.manche !== T.vue) ouvrirTournoi(); }
  } catch (e) {
    if (/n'existe plus/.test(e.message)) { T = null; ecrire("snt-tournoi", null); if (!$("#tournoi").hidden) accueilTournoi(); infoT(e.message, "ko"); }
  } finally { lectureT = false; }
}
// 3 s pendant la course (classement plus vivant), 5 s dans le salon ou après la fin
async function boucleTournoi() {
  if (T && !document.hidden && (!$("#tournoi").hidden || (!$("#jeu").hidden && serie && serie.mode === "tournoi"))) await lireTournoi();
  setTimeout(boucleTournoi, T && T.d && ["decompte", "partie"].includes(phaseT()) ? 3000 : 5000);
}
setTimeout(boucleTournoi, 5000);
// décompte : on redessine plus souvent pendant les 3 secondes
setInterval(() => { if (T && T.d && !$("#tournoi").hidden && T.vue !== T.d.salon.manche && (phaseT() === "decompte" || (phaseT() === "partie" && !spectateur()))) dessinerTournoi(); }, 250);

const maintenantT = () => Date.now() + ecartT;
function rangs() {
  return T.d.joueurs.map(j => ({ ...j, n: Object.keys(j.score.faits).length, t: Math.max(0, ...Object.values(j.score.faits)), et: j.score.etoiles || 0 }))
    .sort((a, b) => b.n - a.n || a.t - b.t || b.et - a.et);
}
function phaseT() {
  const s = T.d.salon, t = maintenantT();
  if (!s.manche) return "attente";
  if (t < s.depart) return "decompte";
  const eleves = T.d.joueurs.filter(j => j.code !== "PROF"); // le professeur ne retient jamais la partie
  if (t > s.fin || (eleves.length && eleves.every(j => Object.keys(j.score.faits).length >= s.exos.length))) return "fin";
  return "partie";
}
const spectateur = () => !T.d.joueurs.some(j => j.code === T.d.moi);
const jouerAussi = async () => { infoT("Connexion au salon…"); try { entrerSalon(await api("tournoi.rejoindre", { ...ident(), salon: T.salon })); } catch (e) { infoT(e.message, "ko"); } };
const moiFini = () => { const j = T.d.joueurs.find(x => x.code === T.d.moi); return j && Object.keys(j.score.faits).length >= T.d.salon.exos.length; };

function dessinerTournoi() {
  const d = T.d, s = d.salon, z = $("#tournoi-contenu"), ph = phaseT(), createur = d.moi === s.createur || d.moi === "PROF", vue = spectateur();
  $("#tournoi-titre").textContent = "Salon " + s.code + (vue ? " · spectateur" : "");
  z.textContent = "";
  const joueurs = el("ul", { class: "joueurs" }, ...d.joueurs.map(j => el("li", { class: j.code === d.moi ? "moi" : "", texte: j.prenom })));
  const quitter = el("button", { type: "button", texte: "Quitter le salon", onclick: () => confirm("Quitter le salon ?") && quitterT() });
  if (ph === "attente") {
    z.append(el("section", { class: "carte" }, el("p", { class: "doux", texte: "Code à donner aux autres :" }), el("div", { class: "salon-code", texte: s.code }),
      el("p", { texte: s.titre + " · " + s.exos.length + " exercices" }), joueurs, vue ? el("button", { type: "button", class: "large", texte: "Jouer aussi", onclick: jouerAussi }) : null,
      createur ? el("button", { type: "button", class: "principal large", texte: "Lancer la partie", onclick: lancerT }) : el("p", { class: "doux", texte: "Le créateur du salon va lancer la partie." })), quitter);
    return;
  }
  if (ph === "decompte") { z.append(el("div", { class: "decompte", texte: (k => k > 3 ? "Prêts ?" : String(Math.max(1, k)))(Math.ceil((s.depart - maintenantT()) / 1000)) }), joueurs); return; }
  if (ph === "partie" && T.vue !== s.manche && !vue) return demarrerPartie();
  const r = rangs(), fin = ph === "fin";
  if (fin) {
    const p = [r[1], r[0], r[2]];
    z.append(el("div", { class: "podium" }, ...p.map((j, k) => j ? el("div", { class: "p" + [2, 1, 3][k] }, el("span", { class: "rang", texte: String([2, 1, 3][k]) }), el("b", { texte: j.prenom }), el("span", { class: "doux", texte: j.n + "/" + s.exos.length + (j.n ? " · " + chrono(j.t) : "") })) : el("span"))));
  } else z.append(el("p", { class: "message", texte: moiFini() ? "Tu as tout réussi ! On attend les autres…" : "Partie en cours : " + chrono(Math.max(0, s.fin - maintenantT())) + " restantes." + (vue ? " Vous regardez sans jouer." : "") }));
  z.append(el("section", { class: "carte" }, el("h2", { texte: fin ? "Classement" : "Classement en direct" }),
    el("table", { class: "rangs" }, el("tr", {}, ...["", "Joueur", "Réussis", "Temps", "★"].map(t => el("th", { texte: t }))),
      ...r.map((j, i) => el("tr", { class: j.code === d.moi ? "moi" : "" }, el("td", { texte: String(i + 1) }), el("td", { texte: j.prenom }), el("td", { texte: j.n + "/" + s.exos.length }), el("td", { texte: j.n ? chrono(j.t) : "–" }), el("td", { texte: String(j.et) }))))));
  if (!fin && vue) z.append(el("button", { type: "button", class: "principal large", texte: "Jouer aussi", onclick: jouerAussi }));
  else if (!fin && !moiFini()) z.append(el("button", { type: "button", class: "principal large", texte: "Reprendre la partie", onclick: () => demarrerPartie(true) }));
  if (fin && vue) z.append(el("button", { type: "button", class: "large", texte: "Jouer aussi", onclick: jouerAussi }));
  if (fin) z.append(createur ? el("button", { type: "button", class: "principal large", texte: "Revanche", onclick: lancerT }) : el("p", { class: "doux", texte: "Le créateur du salon peut lancer une revanche." }));
  z.append(quitter);
}

async function lancerT() {
  infoT("");
  try { await api("tournoi.lancer", { jeton: T.jeton }); await lireTournoi(); }
  catch (e) { infoT(e.message, "ko"); }
}

function demarrerPartie(reprise = false) {
  const s = T.d.salon;
  T.vue = s.manche; ecrire("snt-tournoi", T);
  serie = { mode: "tournoi", prefixe: "snt-tournoi-" + s.code + "-" + s.manche, titre: "Tournoi " + s.code, exos: s.exos.map(exoMeta) };
  const faits = relire(serie.prefixe + "-faits", {});
  ouvrir((serie.exos.find(e => faits[e.id] !== 2) || serie.exos[0]).id);
}

function dessinerClassement() {
  const z = $("#classement"); z.textContent = "";
  if (!T || !T.d) return;
  const s = T.d.salon;
  z.append(el("b", { texte: "⏱ " + chrono(Math.max(0, s.fin - maintenantT())) }), ...rangs().map((j, i) => el("span", { class: j.code === T.d.moi ? "moi" : "", texte: (i + 1) + ". " + j.prenom + " " + j.n + "/" + s.exos.length })));
}

async function tournoiReussi(id, etoiles) {
  if (!T) return;
  const envoi = () => api("tournoi.reussi", { jeton: T.jeton, exo: id, etoiles });
  try { await envoi(); } catch (e) { if (e.reseau) { await new Promise(r => setTimeout(r, 3000)); try { await envoi(); } catch {} } }
  await lireTournoi();
  // exercice suivant tout seul ; à la fin, retour au classement
  setTimeout(() => {
    if (!serie || serie.mode !== "tournoi" || courant !== id || occupe) return;
    const faits = relire(serie.prefixe + "-faits", {}), suite = serie.exos.find(e => faits[e.id] !== 2);
    if (suite) ouvrir(suite.id); else ouvrirTournoi();
  }, 1500);
}

// ---------- Le professeur dans l'affrontement d'un TD : il fait le TD de son côté, sans note ----------
$("#aller-duel-prof").onclick = () => ouvrirDuelProf();
function ouvrirDuelProf() {
  const z = $("#role-contenu"), info = el("p", { class: "doux" }); z.textContent = "";
  $("#role-titre").textContent = "Affrontement en TD";
  $("#role").hidden = false; document.body.classList.add("fige");
  const champ = el("input", { class: "code", maxlength: "4", placeholder: "Code", autocapitalize: "characters", autocorrect: "off", autocomplete: "off", spellcheck: "false", "aria-label": "Code de l'affrontement" });
  const rejoindre = async () => {
    info.textContent = "…";
    try { await preparer(); const r = await api("duel.rejoindre", { jeton: profil.jeton, code: champ.value }); $("#role-fermer").onclick(); demarrerDuelProf(r.duel); }
    catch (e) { info.textContent = e.message; }
  };
  champ.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); rejoindre(); } });
  z.append(el("p", { texte: "Demande son code à une équipe qui a lancé un affrontement : vous faites le même TD qu'elle, et la barre de course vous compare. Vos réussites ne comptent dans aucune note." }),
    el("div", { class: "rangee" }, champ, el("button", { type: "button", class: "principal", texte: "Rejoindre", onclick: rejoindre })), info);
  if (duel && serie && serie.mode === "duelprof") z.append(el("button", { type: "button", texte: "Quitter l'affrontement", onclick: async () => { try { await api("duel.quitter", { jeton: profil.jeton }); } catch {} duel = null; $("#role-fermer").onclick(); montrer("accueil"); } }));
  champ.focus();
}
function demarrerDuelProf(d) {
  const td = cat.tds.find(t => t.num === d.td);
  duel = d;
  serie = { mode: "duelprof", prefixe: "snt-prof-" + d.code, titre: "Affrontement " + d.code + " · TD " + td.num + " : " + td.titre, exos: td.exos };
  const faits = relire(serie.prefixe + "-faits", {});
  ouvrir((td.exos.find(e => faits[e.id] !== 2) || td.exos[0]).id);
}
async function duelProfReussi(id) {
  try { duel = (await api("duel.reussi", { jeton: profil.jeton, exo: id })).duel; dessinerDuel(); } catch (e) { dire(e.message, "ko"); }
}
setInterval(async () => {
  if (!serie || serie.mode !== "duelprof" || $("#jeu").hidden || document.hidden) return;
  try { duel = (await api("direct.lire", { jeton: profil.jeton, exo: courant, exos: [] })).duel; dessinerDuel(); } catch {}
}, 5000);

// arrivée depuis l'espace professeur (« Regarder les tournois »)
if (location.hash === "#tournoi" && profil && profil.prof) { history.replaceState(null, "", location.pathname); ouvrirTournoi(); }
