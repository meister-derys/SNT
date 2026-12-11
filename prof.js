let mdp = "", cat, etat, detail = null, notes = [], decalage = 0, occupe = false;
const dire = (t, c = "") => { $("#message").hidden = !t; $("#message").textContent = t; $("#message").className = "message " + c; };
const prof = (a, d = {}) => api("prof." + a, { mdp, ...d });
const fr = (n) => String(n).replace(".", ",");
const GRAINE = 20261204;
const proteger = (f) => async (...a) => { try { await f(...a); } catch (e) { dire(e.message, "ko"); } };
const nomTd = (n) => "TD " + n + " : " + cat.tds.find(t => t.num === n).titre;

$("#acces").onsubmit = proteger(async (ev) => {
  ev.preventDefault(); mdp = $("#mdp").value; dire("Connexion et chargement de Python…");
  await prof("etat");
  await lancerPython(); cat = await demander("catalogue", [], 10000);
  $("#td").textContent = ""; cat.tds.forEach(t => $("#td").append(el("option", { value: t.num, texte: nomTd(t.num) })));
  $("#td").onchange = () => { const t = cat.tds.find(t => t.num === +$("#td").value); $("#but").textContent = t.but + " " + t.exos.length + " exercices, environ " + t.exos.reduce((a, e) => a + e.minutes, 0) + " minutes pour un élève moyen."; }; $("#td").onchange();
  await actualiser(true);
  $("#acces").hidden = true; $("#tableau").hidden = false; dire("");
});
async function actualiser(derniere) {
  etat = await prof("etat"); decalage = etat.maintenant - Date.now();
  const g = $("#groupe"), garde = g.value; g.textContent = "";
  for (const [nom, n] of Object.entries(etat.groupes)) g.append(el("option", { value: nom, texte: nom + " (" + n + " élèves)" }));
  if (garde) g.value = garde;
  const s = $("#seance"), choisie = derniere ? null : s.value; s.textContent = "";
  [...etat.seances].reverse().forEach(x => s.append(el("option", { value: x.id, texte: x.groupe + " · TD " + x.td + " · " + quandFr(x.debut) })));
  if (choisie) s.value = choisie;
  afficherEleves();
  await charger();
}
// la liste du tableur, avec les identifiants Py-Rates à jour
function afficherEleves() {
  $("#code-classe").textContent = etat.classe || "?";
  $("#suivi").textContent = etat.suivi || "non renseigné";
  $("#copier-suivi").hidden = !etat.suivi;
  const t = $("#etat-eleves"); if (t.contains(document.activeElement)) return; t.textContent = "";
  t.append(el("tr", {}, ...["Élève", "Groupe", "Identifiant Py-Rates", "Modifié par l'élève", "Code perso"].map(x => el("th", { texte: x }))));
  for (const e of etat.eleves) {
    const choix = el("select", { "aria-label": "Groupe de " + e.eleve }, el("option", { value: "", texte: "—" }), ...Object.keys(etat.groupes).map(g => el("option", { value: g, texte: g })));
    choix.value = e.groupe;
    choix.onchange = proteger(async () => { await prof("groupe", { code: e.code, groupe: choix.value }); choix.blur(); await actualiser(); });
    t.append(el("tr", {}, el("td", { class: "gauche", texte: e.eleve }), el("td", {}, choix), el("td", {}, e.identifiant ? el("code", { texte: e.identifiant }) : el("span", { class: "doux", texte: "aucun" })),
      el("td", { class: "gauche doux", texte: e.modifie ? quandFr(e.modifie) + (e.ancien ? " (avant : " + e.ancien + ")" : "") : "" }),
      el("td", {}, e.pin ? el("code", { texte: e.pin }) : el("span", { class: "doux", texte: "aucun" }))));
  }
}
$("#copier-suivi").onclick = async () => {
  try { await navigator.clipboard.writeText(etat.suivi); $("#copie-suivi").textContent = "Copié ✓"; } catch { $("#copie-suivi").textContent = "Copie impossible ici : recopiez le code."; }
};
$("#copier-ids").onclick = async () => {
  const t = etat.eleves.map(e => [e.eleve, e.groupe, e.identifiant].join("\t")).join("\n");
  try { await navigator.clipboard.writeText(t); $("#copie").textContent = "Copié : collez dans un tableur."; } catch { $("#copie").textContent = "Copie impossible ici : les identifiants sont aussi dans votre tableur."; }
};
// correction automatique : chaque programme reçu est exécuté de nouveau ici
async function verifier() {
  const aFaire = detail.rendus.filter(r => r.verifie === null), verifs = [];
  for (const r of aFaire) {
    $("#etat").textContent = "Correction automatique : " + (verifs.length + 1) + " / " + aFaire.length;
    try { r.verifie = (await demander("lancer", [r.exo, r.programme, GRAINE], 8000)).statut; }
    catch { r.verifie = 0; await lancerPython(); }
    verifs.push({ equipe: r.equipe, exo: r.exo, maj: r.maj, statut: r.verifie });
  }
  if (verifs.length) await prof("verifier", { seance: detail.seance.id, verifs });
}
async function charger() {
  const id = $("#seance").value;
  if (!id) { detail = null; $("#notes").textContent = ""; $("#etat").textContent = "Aucune séance pour le moment."; return; }
  if (occupe) return;
  occupe = true;
  try { detail = await prof("rendus", { seance: id }); decalage = detail.maintenant - Date.now(); await verifier(); afficher(); }
  finally { occupe = false; }
}
function afficher() {
  const s = detail.seance, td = cat.tds.find(t => t.num === s.td), total = td.exos.reduce((a, e) => a + e.points, 0), enCours = Date.now() + decalage < s.fin;
  $("#etat").textContent = (enCours ? "🟢 En cours, fin " + quandFr(s.fin) : "Terminé " + quandFr(s.fin) + " · corrigé ouvert aux élèves " + quandFr(s.fin + 86400000)) + " · " + new Set(detail.rendus.map(r => r.equipe)).size + " équipe(s)";
  $("#terminer").disabled = !enCours;
  const t = $("#notes"); if (t.contains(document.activeElement)) return; t.textContent = "";
  t.append(el("tr", {}, ...["Élève", "Équipe", ...td.exos.map((_, i) => "Ex " + (i + 1)), "Équipe /20", "+ / −", "Note /20"].map(x => el("th", { texte: x }))));
  const equipes = [...new Set(detail.rendus.map(r => r.equipe))];
  notes = [];
  [...detail.eleves].sort((a, b) => a.eleve.localeCompare(b.eleve, "fr")).forEach(e => {
    const eq = equipes.find(k => k.split("+").includes(e.code));
    const pts = td.exos.map(x => { const r = detail.rendus.find(r => r.equipe === eq && r.exo === x.id), st = r ? r.verifie : 0; return st === 2 ? x.points : st === 1 ? x.points / 2 : 0; });
    const base = eq ? Math.round(pts.reduce((a, b) => a + b, 0) / total * 40) / 2 : null, aj = detail.ajustements[e.code] || 0;
    const note = base === null ? null : Math.min(20, Math.max(0, base + aj));
    const champ = el("input", { type: "number", step: "0.5", value: aj, "aria-label": "Ajustement " + e.eleve });
    champ.onchange = proteger(async () => { detail.ajustements[e.code] = +champ.value || 0; await prof("ajuster", { seance: s.id, code: e.code, points: +champ.value || 0 }); champ.blur(); afficher(); });
    t.append(el("tr", {}, el("td", { class: "gauche", texte: e.eleve }), el("td", { texte: eq ? equipes.indexOf(eq) + 1 : "—" }),
      ...pts.map(p => el("td", { texte: eq ? fr(p) : "" })), el("td", { texte: base === null ? "absent ?" : fr(base) }), el("td", {}, base !== null && champ), el("td", { texte: note === null ? "" : fr(note) })));
    if (note !== null) notes.push({ eleve: e.eleve, note });
  });
  const p = $("#programmes"), ouverts = [...p.querySelectorAll("details")].map(d => d.open); p.textContent = "";
  equipes.forEach((k, i) => {
    const noms = detail.eleves.filter(e => k.split("+").includes(e.code)).map(e => e.eleve).join(", ");
    const d = el("details", {}, el("summary", { texte: "Équipe " + (i + 1) + " : " + noms }));
    td.exos.forEach(x => { const r = detail.rendus.find(r => r.equipe === k && r.exo === x.id); if (r) d.append(el("p", { texte: x.titre + " : " + ["non réussi", "à moitié (consigne non respectée)", "réussi"][r.verifie] }), el("pre", { texte: r.programme })); });
    d.open = !!ouverts[i]; p.append(d);
  });
}
$("#lancer").onclick = proteger(async () => {
  if (!confirm("Lancer " + nomTd(+$("#td").value) + " pour " + $("#groupe").value + " ?")) return;
  await prof("lancer", { groupe: $("#groupe").value, td: +$("#td").value, minutes: +$("#minutes").value });
  dire("TD lancé : sur leur page, les élèves voient apparaître « Commencer le TD ».", "ok"); await actualiser(true);
});
$("#terminer").onclick = proteger(async () => { if (confirm("Terminer ce TD maintenant ?")) { await prof("terminer", { seance: $("#seance").value }); await actualiser(); } });
$("#seance").onchange = proteger(charger);
$("#publier").onclick = proteger(async () => { if (!detail) return; await charger(); await prof("publier", { seance: detail.seance.id, notes }); dire(notes.length + " notes écrites dans l'onglet Notes.", "ok"); });
$("#csv").onclick = () => {
  if (!detail) return;
  const c = (x) => '"' + String(x).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"';
  const l = [["Groupe", "TD", "Élève", "Note /20"], ...notes.map(n => [detail.seance.groupe, detail.seance.td, n.eleve, fr(n.note)])];
  el("a", { href: URL.createObjectURL(new Blob(["﻿" + l.map(r => r.map(c).join(";")).join("\r\n")], { type: "text/csv" })), download: "notes_TD" + detail.seance.td + ".csv" }).click();
};
setInterval(() => { if (detail && !document.hidden && Date.now() + decalage < detail.seance.fin + 180000) charger().catch(e => dire(e.message, "ko")); }, 20000);

$("#voir-corriges").onclick = proteger(async () => {
  const z = $("#corriges"), c = (await prof("corriges")).corriges; z.textContent = "";
  for (const td of cat.tds) z.append(el("details", { class: "chapitre" }, el("summary", {}, el("b", { texte: nomTd(td.num) })),
    ...(c[td.num] || []).map((x, i) => { const e = td.exos.find(e => e.id === x.id); return el("div", { class: "bloc" }, el("h3", { texte: (i + 1) + ". " + (e ? e.titre + " (" + e.points + " points)" : x.id) }), el("p", { texte: x.explication }), el("pre", { texte: x.code })); })));
});

const modeProf = (page) => proteger(async () => {
  const r = await prof("jeton");
  ecrire("snt-prof", { jeton: r.jeton, t: Date.now(), groupe: $("#groupe").value || "Groupe A" });
  location.href = page;
});
$("#jouer").onclick = modeProf("index.html");
$("#regarder").onclick = modeProf("index.html#tournoi");

// Historique : entraînement (exercices réussis, étoiles, date) et tournois (rang, réussis), élève par élève
$("#voir-historique").onclick = proteger(async () => {
  const z = $("#historique"); z.textContent = "Chargement…";
  const h = (await prof("historique")).eleves, chap = {};
  [...cat.chapitres].forEach(c => c.exos.forEach(e => { chap[e.id] = { titre: e.titre, notion: c.titre }; }));
  const jour = (t) => t ? new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "–";
  const choix = el("select", { "aria-label": "Élève" }), fiche = el("div");
  h.sort((a, b) => (a.groupe || "").localeCompare(b.groupe || "") || a.nom.localeCompare(b.nom, "fr"));
  h.forEach((e, i) => { const n = e.entr ? Object.values(e.entr.faits).filter(v => v >= 2).length : 0; choix.append(el("option", { value: i, texte: (e.groupe ? e.groupe + " · " : "") + e.nom + " · " + n + " exercice" + (n > 1 ? "s" : "") + ", " + e.tournois.length + " tournoi" + (e.tournois.length > 1 ? "s" : "") })); });
  const tableau = (tetes, lignes) => lignes.length ? el("div", { class: "tableau" }, el("table", {}, el("tr", {}, ...tetes.map(t => el("th", { texte: t }))), ...lignes.map(l => el("tr", {}, ...l.map(c => el("td", { texte: String(c) })))))) : el("p", { class: "doux", texte: "Rien pour l'instant." });
  const montrerEleve = () => {
    const e = h[+choix.value], ent = e.entr || { faits: {}, etoiles: {}, quand: {} };
    const faits = Object.keys(ent.faits).filter(id => ent.faits[id] >= 2 && chap[id]).sort((a, b) => (ent.quand[b] || 0) - (ent.quand[a] || 0));
    fiche.textContent = "";
    fiche.append(el("h3", { texte: "Entraînement : " + faits.length + " exercice" + (faits.length > 1 ? "s" : "") + " réussi" + (faits.length > 1 ? "s" : "") }),
      tableau(["Réussi le", "Notion", "Exercice", "★"], faits.map(id => [jour(ent.quand[id]), chap[id].notion, chap[id].titre, "★".repeat(ent.etoiles[id] || 0) || "–"])),
      el("h3", { texte: "Tournois : " + e.tournois.length }),
      tableau(["Date", "Notions", "Réussis", "Rang"], e.tournois.sort((a, b) => b.date - a.date).map(t => [jour(t.date), t.titre, t.n + "/" + t.total, t.rang + "/" + t.joueurs])));
  };
  choix.onchange = montrerEleve;
  z.textContent = ""; z.append(choix, fiche); montrerEleve();
});

// Récap de l'histoire, construit à partir des textes du site (il suit donc toute modification du récit)
$("#voir-histoire").onclick = proteger(async () => {
  const z = $("#histoire"); z.textContent = "Chargement…";
  const fiche = (id) => demander("fiche", [id, 1], 10000);
  const bloc = (titre, ...enfants) => el("details", { class: "chapitre" }, el("summary", {}, el("b", { texte: titre })), ...enfants);
  const etape = async (e, i) => { const f = await fiche(e.id); return el("li", {}, el("b", { texte: (i + 1) + ". " + e.titre }), f.histoire ? el("p", { class: "doux", texte: f.histoire }) : null, f.fin ? el("p", { class: "journal", texte: "Fin de la campagne : " + f.fin }) : null); };
  const parties = [el("div", {},
    el("p", { html: "<b>Le cadre.</b> La mission Ares a posé un rover sur Mars. Les élèves forment l'équipe au sol : ils écrivent les programmes que le rover exécute. Le récit apparaît en haut de chaque exercice, dans le « journal de bord »." }),
    el("p", { html: "<b>L'antagoniste : MISTA D. RICE.</b> Un ingénieur brillant et charismatique, toujours calme, souvent amusé, avec un coup d'avance. Il veut les cristaux de Mars pour lui et sème des énigmes et des pièges sur le chemin du rover. Ce n'est pas une brute : c'est un rival intelligent, qui respecte ceux qui le battent. Son portrait (lunettes dorées, barbe taillée, costume sombre) s'affiche à côté de chacune de ses apparitions." }),
    el("p", { html: "<b>Comment le récit avance.</b> En TD, chaque séance a une ouverture (sur l'écran du TD, avant « Commencer ») et une fin (quand l'équipe a tout réussi). Chaque fin annonce le TD suivant. Hors TD, la campagne Mission Mars suit le rover de zone en zone jusqu'à la base de MISTA D. RICE, au sommet d'Olympus Mons, pour le face-à-face final." }))];
  for (const td of cat.tds) {
    const l = el("ol", { class: "recit" });
    for (const [i, e] of td.exos.entries()) l.append(await etape(e, i));
    parties.push(bloc("TD " + td.num + " : " + td.titre, el("p", {}, el("b", { texte: "Ouverture. " }), td.debut), l, el("p", {}, el("b", { texte: "Fin. " }), td.fin)));
  }
  for (const [k, zn] of cat.zones.entries()) {
    const l = el("ol", { class: "recit" });
    for (const [i, e] of zn.exos.entries()) l.append(await etape(e, i));
    parties.push(bloc("Mission Mars " + (k + 1) + " : " + zn.titre + " (" + zn.notion + ")", l));
  }
  z.textContent = ""; z.append(...parties);
});
