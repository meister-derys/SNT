import ast, contextlib, copy, difflib, io, json, random, re, sys

DIRS = [(1, 0), (0, 1), (-1, 0), (0, -1)]   # est, sud, ouest, nord

class Echec(Exception):
    pass

class Plan:
    def __init__(self):
        self.x = self.y = self.d = 0
        self.sol = {(0, 0)}
        self.cristaux, self.balises, self.portes = set(), {}, {}
        self.pads, self.devils, self.crevasses, self.leviers = set(), [], {}, {}
        self.energie = None
    def marche(self, n):
        for _ in range(n):
            self.x += DIRS[self.d][0]; self.y += DIRS[self.d][1]
            self.sol.add((self.x, self.y))
    def g(self): self.d = (self.d - 1) % 4
    def dr(self): self.d = (self.d + 1) % 4
    def cristal(self): self.cristaux.add((self.x, self.y))
    def balise(self, v): self.balises[(self.x, self.y)] = v
    def pad(self): self.pads.add((self.x, self.y))
    def levier(self, lid): self.leviers[(self.x, self.y)] = lid
    def crevasse(self, lid): self.crevasses[(self.x, self.y)] = lid
    def tourbillon(self, phase):
        """Tourbillon qui traverse le chemin, perpendiculairement, à la case suivante."""
        cx, cy = self.x + DIRS[self.d][0], self.y + DIRS[self.d][1]
        px, py = DIRS[(self.d + 1) % 4]
        aller = [(cx + k * px, cy + k * py) for k in range(-2, 3)]
        boucle = aller + aller[-2:0:-1]
        self.devils.append(boucle[phase % len(boucle):] + boucle[:phase % len(boucle)])

class Monde:
    def __init__(self, p):
        self.crevasses = dict(p.crevasses)
        self.sol = set(p.sol) - set(self.crevasses)
        self.base = (p.x, p.y)
        self.cristaux = set(p.cristaux)
        self.balises = dict(p.balises)
        self.portes = dict(p.portes)     # case -> code attendu
        self.pads, self.leviers = set(p.pads), dict(p.leviers)
        self.devils = [list(c) for c in p.devils]
        self.emax = self.energie = p.energie
        self.x = self.y = self.d = 0
        self.t = 0
        self.etapes = []
        self.depart = self.dessin()
    def dessin(self):
        return {"sol": sorted(self.sol), "base": self.base, "cristaux": sorted(self.cristaux),
                "balises": [[k[0], k[1], v] for k, v in self.balises.items()],
                "portes": sorted(self.portes), "pads": sorted(self.pads),
                "crevasses": sorted(self.crevasses), "leviers": sorted(self.leviers),
                "devils": self.devils, "energie": self.emax}
    def tourbillons(self, t):
        return [c[t % len(c)] for c in self.devils]
    def note(self, **k):
        if len(self.etapes) > 900:
            raise Echec("Trop d'actions : une boucle ne s'arrête sans doute jamais.")
        k.update(x=self.x, y=self.y, d=self.d, temps=self.t, e=self.energie)
        self.etapes.append(k)
    def tic(self):
        self.t += 1
        if (self.x, self.y) in self.tourbillons(self.t):
            self.note(t="choc")
            raise Echec("Un tourbillon de poussière a renversé le rover.")
    def devant(self):
        return (self.x + DIRS[self.d][0], self.y + DIRS[self.d][1])
    def avancer(self):
        c = self.devant()
        if c in self.crevasses:
            raise Echec("Le rover est tombé dans la crevasse.")
        if c not in self.sol:
            raise Echec("Le robot a percuté un rocher.")
        if c in self.portes:
            raise Echec("La porte est fermée : il faut d'abord transmettre le bon code.")
        if self.emax is not None:
            if self.energie <= 0:
                raise Echec("Batterie vide : le rover s'est arrêté.")
            self.energie -= 1
        self.x, self.y = c
        self.note(t="va")
        self.tic()
    def gauche(self):
        self.d = (self.d - 1) % 4; self.note(t="tourne"); self.tic()
    def droite(self):
        self.d = (self.d + 1) % 4; self.note(t="tourne"); self.tic()
    def attendre(self):
        self.note(t="attend"); self.tic()
    def ramasser(self):
        if (self.x, self.y) not in self.cristaux:
            raise Echec("Il n'y a pas de cristal à ramasser ici.")
        self.cristaux.remove((self.x, self.y)); self.note(t="prend"); self.tic()
    def recharger(self):
        if (self.x, self.y) not in self.pads:
            raise Echec("Pas de panneau solaire sous le rover : recharger() ne marche que sur un panneau.")
        self.energie = self.emax; self.note(t="recharge"); self.tic()
    def energie_restante(self):
        return self.energie
    def activer(self):
        if (self.x, self.y) not in self.leviers:
            raise Echec("Il n'y a pas de levier sous le rover.")
        lid = self.leviers[(self.x, self.y)]
        ponts = [c for c, l in self.crevasses.items() if l == lid]
        for c in ponts:
            del self.crevasses[c]; self.sol.add(c)
        self.note(t="active", ponts=sorted(ponts)); self.tic()
    def obstacle_devant(self):
        self.note(t="regarde")
        c = self.devant()
        return c not in self.sol or c in self.portes or c in self.tourbillons(self.t) or c in self.tourbillons(self.t + 1)
    def cristal_ici(self):
        self.note(t="regarde")
        return (self.x, self.y) in self.cristaux
    def lire_balise(self):
        if (self.x, self.y) not in self.balises:
            raise Echec("Il n'y a pas de balise sous le robot.")
        v = self.balises[(self.x, self.y)]
        self.note(t="dit", msg="balise : %d" % v)
        return v
    def transmettre(self, n):
        if not self.portes:
            raise Echec("Il n'y a aucune porte à ouvrir.")
        proche = min(self.portes, key=lambda c: abs(c[0]-self.x) + abs(c[1]-self.y))
        if n is None:
            raise Echec("Tu transmets None : ta fonction a-t-elle bien un return ?")
        if n != self.portes[proche]:
            raise Echec("Code refusé : %r n'ouvre pas la porte." % (n,))
        del self.portes[proche]
        self.note(t="ouvre", porte=proche)
        self.tic()

# ---------- Niveaux ----------
def n1(r):
    p = Plan(); p.marche(7); p.cristal(); p.dr(); p.marche(4); return p

def n2(r):
    p = Plan()
    for _ in range(5):
        p.marche(1); p.g(); p.marche(1); p.cristal(); p.dr()
    return p

def n3(r):
    p = Plan(); p.marche(7); p.dr(); p.marche(4); p.dr(); p.marche(6); p.dr(); p.marche(2); return p

def n4(r):
    p = Plan()
    for n in range(8, 2, -1):
        p.marche(n); p.cristal(); p.dr()
    return p

def n5(r):
    p = Plan()
    for i in range(6):
        n = r.randint(1, 3); p.balise(n); p.marche(n)
        p.g() if i % 2 == 0 else p.dr()
    return p

def n6(r):
    p = Plan()
    for _ in range(3):
        a, b = r.randint(2, 9), r.randint(2, 9)
        p.balise(a); p.marche(1); p.balise(b); p.marche(2)
        p.portes[(p.x, p.y)] = a * b + 1
        p.marche(1)
    return p

def zigzag(r, avec_cristaux):
    p = Plan(); total = 0; nb = 0
    for i in range(4):
        n = r.randint(2, 4); total += n
        for k in range(n):
            p.marche(1)
            if avec_cristaux and (r.random() < 0.45 or (i == 0 and k == 0)):
                p.cristal(); nb += 1
        p.dr() if i % 2 == 0 else p.g()
    p.marche(1); p.portes[(p.x, p.y)] = nb if avec_cristaux else total
    p.marche(1)
    return p

AVANCE = "def avancer_de(n):\n    for i in range(n):\n        avancer()\n"

NIVEAUX = [
 dict(titre="1. Réveil du robot", gen=n1, lignes=8, defs={},
  consigne="<p>Comme dans Py-Rates : ramasse le cristal puis va sur la case verte, avec des boucles <code>for</code>.</p>",
  depart="# Écris ton programme ici\navancer()\n"),
 dict(titre="2. Ta première fonction", gen=n2, lignes=8, defs={"marche": (0, False)},
  consigne="<p>Complète la fonction <code>marche()</code> : elle monte <b>une</b> marche et ramasse le cristal. Puis appelle-la autant de fois qu'il faut.</p>",
  depart="def marche():\n    avancer()\n    # à compléter\n\nmarche()\n"),
 dict(titre="3. Un paramètre", gen=n3, lignes=10, defs={"avancer_de": (1, False)},
  consigne="<p>Écris <code>avancer_de(n)</code>, qui fait avancer le robot de <code>n</code> cases. Utilise-la pour aller jusqu'à la case verte.</p>",
  depart="def avancer_de(n):\n    # à compléter\n    pass\n"),
 dict(titre="4. La spirale", gen=n4, lignes=8, defs={"cote": (1, False)},
  consigne="<p>Écris <code>cote(n)</code> : avancer de <code>n</code> cases, ramasser, tourner à droite. Les côtés font 8, 7, 6, 5, 4, 3 cases. Appelle la fonction dans une boucle.</p><p><code>for n in range(8, 2, -1)</code> donne 8, 7, 6, 5, 4, 3.</p>",
  depart="def cote(n):\n    # à compléter\n    pass\n"),
 dict(titre="5. Les balises", gen=n5, lignes=12, defs={"avancer_de": (1, False)}, hasard=True,
  consigne="<p>Au début de chaque couloir, une balise donne sa longueur, qui change à chaque exécution. Il y a 6 couloirs ; le robot tourne à gauche, puis à droite, puis à gauche, etc.</p>",
  depart=AVANCE + "\nn = lire_balise()\n"),
 dict(titre="6. La porte codée", gen=n6, lignes=12, defs={"code": (2, True)}, hasard=True,
  essais=[((3, 4), 13), ((0, 9), 1), ((10, 10), 101)],
  consigne="<p>Avant chaque porte, deux balises <code>a</code> et <code>b</code> se suivent. Le code de la porte est <code>a × b + 1</code>.</p><p>Écris <code>code(a, b)</code> qui <b>renvoie</b> ce nombre. Après la deuxième balise, avance d'une case, transmets le code et passe la porte. Il y a trois portes.</p>",
  depart="def code(a, b):\n    # à compléter avec return\n    pass\n\na = lire_balise()\navancer()\n"),
 dict(titre="7. À l'aveugle", gen=lambda r: zigzag(r, False), lignes=15, defs={"jusqu_au_mur": (0, True)}, hasard=True,
  consigne="<p>Il n'y a plus de balises. Écris <code>jusqu_au_mur()</code> : le robot avance jusqu'à un obstacle, et la fonction <b>renvoie le nombre de cases</b> parcourues.</p><p>4 couloirs : à droite, à gauche, à droite, à gauche. Devant la porte, transmets la distance totale puis avance de 2 cases.</p>",
  depart="def jusqu_au_mur():\n    n = 0\n    # à compléter\n    return n\n\ntotal = 0\n"),
 dict(titre="8. La grande récolte", gen=lambda r: zigzag(r, True), lignes=18, defs={"explorer": (0, True)}, hasard=True,
  consigne="<p>Même parcours, avec des cristaux au hasard. Écris <code>explorer()</code> : aller au bout d'un couloir en ramassant les cristaux, et <b>renvoyer le nombre</b> de cristaux ramassés.</p><p>Devant la porte, transmets le nombre total de cristaux, puis va sur la case verte.</p>",
  depart="def explorer():\n    # à toi de jouer\n    pass\n"),
]

def nb_lignes(code):
    return sum(1 for l in code.split("\n") if l.strip() and not l.strip().startswith("#"))

ROBOT = "avancer gauche droite ramasser obstacle_devant cristal_ici lire_balise transmettre recharger attendre activer".split()
ECRITURE = "Erreur d'écriture."
ARRET = "Le programme s'est arrêté sur une erreur."

def en_tete(niv, nom, nb):
    """La première ligne attendue pour la fonction demandée."""
    m = re.search(r"^def %s\(.*\):" % nom, niv["depart"], re.M)
    return m.group(0) if m else "def %s(%s):" % (nom, ", ".join("abc"[:nb]))

def fonction_absente(code, niv, nom, nb, fonctions):
    proche = difflib.get_close_matches(nom.lower(), [f.lower() for f in fonctions], 1, 0.6)
    if proche:
        f = next(f for f in fonctions.values() if f.name.lower() == proche[0])
        return diag(code, f.lineno, "Ta fonction s'appelle %s, mais l'exercice attend %s." % (f.name, nom),
                    "Le nom doit être exactement le même (majuscules et _ compris), dans le def et dans les appels.", en_tete(niv, nom, nb))
    return diag(code, None, "Il manque la fonction %s." % nom, "Commence par cette ligne, puis écris les instructions décalées dessous.", en_tete(niv, nom, nb) + "\n    ...")

def verifier_forme(code, niv):
    arbre = ast.parse(code, "<eleve>")
    fonctions = fonctions_de(arbre)
    appels = [a.func.id for a in ast.walk(arbre) if isinstance(a, ast.Call) and isinstance(a.func, ast.Name)]
    for nom, (nb, retour) in niv["defs"].items():
        if nom not in fonctions:
            return fonction_absente(code, niv, nom, nb, fonctions)
        f = fonctions[nom]
        if len(f.args.args) != nb:
            return diag(code, f.lineno, "La fonction %s doit avoir %d paramètre(s)." % (nom, nb), "Les paramètres s'écrivent entre les parenthèses du def.", en_tete(niv, nom, nb))
        if retour and not a_un_return(f):
            return diag(code, f.lineno, "La fonction %s doit renvoyer un résultat." % nom, "Termine-la par return suivi du résultat.")
        if nom not in appels:
            return diag(code, f.lineno, "Tu as écrit %s, mais tu ne l'appelles jamais." % nom, "Pour la faire travailler, écris son nom avec les parenthèses, collé à gauche.", exemple_appel(f), True)
    if nb_lignes(code) > niv["lignes"]:
        return diag(code, None, "Programme trop long : %d lignes au maximum (commentaires non comptés)." % niv["lignes"], "Repère ce qui se répète et fais-le faire à ta fonction ou à une boucle.")
    return None

def echec_ecriture(code, e):
    d = diag_syntaxe(code, e)
    return {"erreur": phrase(d), "titre": ECRITURE, "aides": [d]}

def sans_input(*a):
    raise Echec("Ici, il n'y a pas de données à lire : input() ne sert que dans les problèmes.")

def essayer(code, niv, graine):
    m = Monde(niv["gen"](random.Random(graine)))
    env = {n: getattr(m, n) for n in ROBOT}
    env["energie"] = m.energie_restante
    env["__name__"] = "__main__"
    env["input"] = sans_input
    sortie = io.StringIO()
    erreur, titre, aides = None, None, []
    try:
        with contextlib.redirect_stdout(sortie):
            exec(compile(code, "<eleve>", "exec"), env)
            if m.cristaux:
                erreur = "Il reste %d cristal(aux) à ramasser." % len(m.cristaux)
            elif (m.x, m.y) != m.base:
                erreur = "Le robot n'est pas arrivé à la base."
            else:
                for args, attendu in niv.get("essais", []):
                    nom = list(niv["defs"])[0]
                    if not callable(env.get(nom)):
                        break
                    obtenu = env[nom](*args)
                    if obtenu != attendu:
                        erreur = "%s%r devrait renvoyer %r, mais renvoie %r." % (nom, args, attendu, obtenu)
                        break
            if erreur:
                titre = erreur
                aides = remarques(code, ROBOT, list(niv["defs"]), [n for n, (_, r) in niv["defs"].items() if r], True)[:2]
                if aides:
                    erreur += " " + phrase(aides[0])
    except SyntaxError as e:
        return dict(monde=m.depart, etapes=m.etapes, sortie="", **echec_ecriture(code, e))
    except Exception as e:
        d = diag_execution(code, e, env, Echec)
        erreur, titre, aides = phrase(d), ARRET, [d]
        autres = [r for r in remarques(code, ROBOT) if r["ligne"] != d["ligne"]]
        aides += autres[:1]
    return {"monde": m.depart, "etapes": m.etapes, "erreur": erreur, "titre": titre, "aides": aides, "sortie": sortie.getvalue()[:3000]}

def interdits(arbre):
    for x in ast.walk(arbre):
        if isinstance(x, (ast.Import, ast.ImportFrom)):
            noms = [a.name for a in x.names] if isinstance(x, ast.Import) else [x.module]
            if any(n != "math" for n in noms):
                return "Seul le module math peut être importé."
        nom = x.id if isinstance(x, ast.Name) else x.attr if isinstance(x, ast.Attribute) else ""
        if nom.startswith("__") or (isinstance(x, ast.Attribute) and nom.startswith("_")) or nom in ("eval", "exec", "getattr", "setattr", "globals", "locals", "vars", "open", "compile"):
            return "Instruction non autorisée dans ce jeu : %s" % nom
    return None

def jouer_niveau(niv, code, graine):
    def vide(**k):
        r = essayer("", niv, graine); r.update(etapes=[], **k)
        return json.dumps(r)
    try:
        compile(code, "<eleve>", "exec")
        refus = interdits(ast.parse(code, "<eleve>"))
        if refus:
            return vide(erreur=refus, titre=refus, aides=[])
        forme = verifier_forme(code, niv)
    except SyntaxError as e:
        return vide(**echec_ecriture(code, e))
    except ValueError:
        return vide(erreur="Le programme contient un caractère illisible.", titre=None, aides=[])
    r = essayer(code, niv, graine)
    if r["erreur"] is None and niv.get("hasard"):
        for k in range(1, 8):
            autre = essayer(code, niv, graine + k)
            if autre["erreur"]:
                prefixe = "Ça marche sur un terrain, mais pas sur celui-ci. "
                autre["erreur"] = prefixe + autre["erreur"]
                autre["titre"] = prefixe + (autre["titre"] or "")
                r = autre
                break
    if r["erreur"] is None and forme:
        r["erreur"] = "Le robot est arrivé, mais : " + phrase(forme)
        r["titre"] = "Le robot est arrivé, mais la consigne n'est pas encore respectée."
        r["aides"] = [forme]
    return json.dumps(r)

# ========== Exercices « fonction » et « image » ==========
VILLES = '''# Extrait d'un fichier CSV (valeurs inventées pour l'exercice)
villes = [
    {"nom": "Aville", "habitants": 12000, "region": "Nord", "temperature": 11},
    {"nom": "Bourg",  "habitants": 800,   "region": "Sud",  "temperature": 17},
    {"nom": "Cité",   "habitants": 54000, "region": "Sud",  "temperature": 15},
    {"nom": "Dune",   "habitants": 3100,  "region": "Nord", "temperature": 9},
]
'''
T2 = [{"nom": "X", "habitants": 10, "region": "Est", "temperature": 2},
      {"nom": "Y", "habitants": 99000, "region": "Sud", "temperature": 4}]
T1 = [{"nom": "Z", "habitants": 500, "region": "Sud", "temperature": 21}]
T3 = [{"nom": "M", "habitants": 5, "region": "Est", "temperature": -8},
      {"nom": "N", "habitants": 7, "region": "Est", "temperature": -3}]

def F(titre, nom, idee, consigne, depart, essais, params, pre="", aide="", solution=None):
    return dict(type="fonction", titre=titre, nom=nom, params=params, pre=pre, essais=essais,
                consigne="<p>" + idee + "</p>" + consigne, depart=pre + depart, aide=aide, solution=solution, lignes=40)

def I(titre, nom, idee, consigne, depart, essais, aide=""):
    return dict(type="image", titre=titre, nom=nom, params=3, essais=essais,
                consigne="<p>" + idee + "</p>" + consigne, depart=depart, aide=aide, lignes=40)

EXOS = {}
for k, n in enumerate(NIVEAUX):
    n["type"] = "robot"
    n["titre"] = n["titre"].split(". ", 1)[1]
    n["aide"] = ""
    EXOS["r%d" % (k + 1)] = n
for ident, aide in [("r1", "Compte les cases de chaque ligne droite, puis écris une boucle par ligne droite."),
                    ("r2", "Une marche : avancer, tourner à gauche, avancer, ramasser, tourner à droite."),
                    ("r3", "Dans la fonction, une boucle for qui répète avancer() n fois."),
                    ("r4", "Ta fonction fait un côté entier. La boucle donne la longueur n à chaque tour."),
                    ("r5", "Répète trois fois : lire, avancer, gauche, lire, avancer, droite."),
                    ("r6", "return a * b + 1 : la fonction donne le résultat, elle ne l'affiche pas."),
                    ("r7", "while not obstacle_devant(): avancer, puis ajouter 1 au compteur."),
                    ("r8", "Dans la boucle while : avancer, puis si cristal_ici(), ramasser et compter.")]:
    EXOS[ident]["aide"] = aide

EXOS.update({
 "m1": F("La machine à calculer", "prix_total", "Une fonction peut calculer un résultat et le renvoyer avec <code>return</code>.",
        "<p>Un cinéma vend la place <code>prix</code> euros. Écris <code>prix_total(prix, nombre)</code> qui renvoie le prix à payer pour <code>nombre</code> places.</p>",
        "def prix_total(prix, nombre):\n    pass\n", [((8, 3), 24), ((5, 0), 0), ((12, 10), 120)], 2, aide="Le total, c'est le prix d'une place multiplié par le nombre de places."),
 "d1": F("Compter les villes", "nombre_villes", "Les données d'un fichier CSV sont rangées dans une liste : une ligne par ville, avec des cases nommées (nom, habitants…).",
        "<p>Écris <code>nombre_villes(table)</code> qui renvoie le nombre de lignes du tableau. Utilise une boucle et un compteur.</p>",
        "\ndef nombre_villes(table):\n    compteur = 0\n    for ville in table:\n        pass\n    return compteur\n\nprint(nombre_villes(villes))\n",
        [((T2,), 2), ((T1,), 1), (([],), 0)], 1, VILLES, "À chaque tour de boucle, ajoute 1 au compteur."),
 "d2": F("Filtrer", "grandes_villes", "Filtrer : garder seulement les lignes qui vérifient une condition, comme le filtre d'un tableur.",
        "<p>Écris <code>grandes_villes(table, seuil)</code> qui renvoie la liste des <b>noms</b> des villes ayant plus de <code>seuil</code> habitants. On lit une case avec <code>ville[\"habitants\"]</code>.</p>",
        "\ndef grandes_villes(table, seuil):\n    resultat = []\n    for ville in table:\n        pass\n    return resultat\n\nprint(grandes_villes(villes, 10000))\n",
        [((T2, 100), ["Y"]), ((T2, 1), ["X", "Y"]), ((T1, 500), [])], 2, VILLES, "Si ville[\"habitants\"] > seuil, alors resultat.append(ville[\"nom\"])."),
 "d3": F("Additionner une colonne", "total_habitants", "Pour faire la somme d'une colonne, on part de 0 et on ajoute les valeurs une à une.",
        "<p>Écris <code>total_habitants(table, region)</code> qui renvoie le nombre total d'habitants des villes de la région demandée.</p>",
        "\ndef total_habitants(table, region):\n    total = 0\n    for ville in table:\n        pass\n    return total\n\nprint(total_habitants(villes, \"Sud\"))\n",
        [((T2, "Sud"), 99000), ((T2, "Nord"), 0), ((T1, "Sud"), 500)], 2, VILLES, "Teste la région avec ==, puis ajoute ville[\"habitants\"] à total."),
 "d4": F("La température moyenne", "moyenne", "Moyenne = somme des valeurs ÷ nombre de valeurs.",
        "<p>Écris <code>moyenne(table)</code> qui renvoie la température moyenne des villes du tableau (jamais vide).</p>",
        "\ndef moyenne(table):\n    pass\n\nprint(moyenne(villes))\n",
        [((T2,), 3), ((T1,), 21), ((T2 + T1,), 9)], 1, VILLES, "len(table) donne le nombre de villes."),
 "i1": I("Seulement le rouge", "filtre", "Une image est une grille de pixels. Chaque pixel a trois valeurs entre 0 et 255 : rouge, vert, bleu.",
        "<p>Le programme applique ta fonction à chaque pixel de l'image. Écris <code>filtre(r, v, b)</code> qui ne garde que le rouge : le vert et le bleu passent à 0.</p>",
        "def filtre(r, v, b):\n    return (r, v, b)\n", [((10, 20, 30), (10, 0, 0)), ((200, 100, 50), (200, 0, 0))], "Renvoie trois valeurs : (r, 0, 0)."),
 "i2": I("Le négatif", "negatif", "Dans un négatif, le clair devient sombre et inversement : 0 devient 255, 255 devient 0.",
        "<p>Écris <code>negatif(r, v, b)</code>.</p>", "def negatif(r, v, b):\n    pass\n",
        [((0, 0, 0), (255, 255, 255)), ((255, 100, 5), (0, 155, 250))], "La nouvelle valeur du rouge est 255 - r."),
 "i3": I("Niveaux de gris", "gris", "Un pixel est gris quand ses trois valeurs sont égales. On prend la moyenne des trois.",
        "<p>Écris <code>gris(r, v, b)</code>. Utilise la division entière <code>//</code>.</p>", "def gris(r, v, b):\n    m = 0\n    return (m, m, m)\n",
        [((30, 60, 90), (60, 60, 60)), ((10, 10, 11), (10, 10, 10)), ((255, 255, 255), (255, 255, 255))], "m = (r + v + b) // 3"),
 "i4": I("Noir ou blanc", "seuil", "Avec un seuil, chaque pixel devient noir ou blanc.",
        "<p>Écris <code>seuil(r, v, b)</code> : si la moyenne (avec <code>//</code>) est supérieure ou égale à 128, renvoie du blanc, sinon du noir.</p>",
        "def seuil(r, v, b):\n    pass\n", [((128, 128, 128), (255, 255, 255)), ((127, 127, 127), (0, 0, 0)), ((255, 200, 0), (255, 255, 255)), ((0, 0, 255), (0, 0, 0))], "Calcule la moyenne, puis if ... return ... else return ..."),
 "m2": F("Le bon tarif", "prix_billet", "Une fonction peut renvoyer une réponse différente selon les cas, avec if et else.",
        "<p>Au musée, le billet coûte 5 euros avant 14 ans, et 9 euros à partir de 14 ans. Écris <code>prix_billet(age)</code> qui renvoie le prix.</p>",
        "def prix_billet(age):\n    pass\n", [((10,), 5), ((13,), 5), ((14,), 9), ((40,), 9)], 1, aide="if age < 14: return ... puis else: return ..."),
 "d0": F("Lire une case", "premiere_ville", "table[0] est la première ligne du tableau, et table[0][\"nom\"] sa case nom.",
        "<p>Exécute d'abord le programme pour voir la première ligne. Ensuite, écris <code>premiere_ville(table)</code> qui renvoie le <b>nom</b> de la première ville.</p>",
        "\ndef premiere_ville(table):\n    pass\n\nprint(villes[0])\nprint(premiere_ville(villes))\n",
        [((T2,), "X"), ((T1,), "Z")], 1, VILLES, "La première ligne porte le numéro 0."),
 "d5": F("La ville la plus chaude", "plus_chaude", "Pour trouver le maximum, on garde la meilleure ligne trouvée jusqu'ici.",
        "<p>Écris <code>plus_chaude(table)</code> qui renvoie le <b>nom</b> de la ville où la température est la plus élevée (tableau jamais vide).</p>",
        "\ndef plus_chaude(table):\n    meilleure = table[0]\n    for ville in table:\n        pass\n    return meilleure[\"nom\"]\n\nprint(plus_chaude(villes))\n",
        [((T2,), "Y"), ((T1,), "Z"), ((T2 + T1,), "Z"), ((T3,), "N")], 1, VILLES, "Si ville[\"temperature\"] dépasse meilleure[\"temperature\"], alors meilleure = ville."),
 "i5": I("Éclaircir", "eclaircir", "Pour éclaircir, on augmente les trois valeurs, sans dépasser 255.",
        "<p>Écris <code>eclaircir(r, v, b)</code> qui ajoute 60 à chaque couleur. Une couleur ne doit jamais dépasser 255 : <code>min(300, 255)</code> donne 255.</p>",
        "def eclaircir(r, v, b):\n    return (r + 60, v, b)\n", [((0, 100, 200), (60, 160, 255)), ((250, 195, 196), (255, 255, 255)), ((10, 20, 30), (70, 80, 90))], "Pour le rouge : min(r + 60, 255)."),
 "i6": I("Effet affiche", "trois_tons", "On repeint l'image avec seulement trois couleurs, selon la luminosité.",
        "<p>Calcule la moyenne <code>m</code> avec <code>//</code>. Si <code>m &lt; 85</code>, renvoie <code>(40, 30, 90)</code> ; sinon si <code>m &lt; 170</code>, renvoie <code>(230, 90, 60)</code> ; sinon <code>(250, 235, 200)</code>.</p>",
        "def trois_tons(r, v, b):\n    m = (r + v + b) // 3\n    pass\n",
        [((0, 0, 0), (40, 30, 90)), ((84, 84, 84), (40, 30, 90)), ((85, 85, 85), (230, 90, 60)), ((169, 169, 169), (230, 90, 60)), ((170, 170, 170), (250, 235, 200))], "Trois cas : if, puis elif, puis else."),
 "i7": F("Compter les pixels sombres", "nombre_sombres", "On peut aussi analyser une image, par exemple compter les pixels sombres.",
        "<p>Un pixel est <b>sombre</b> si la moyenne de ses trois couleurs (avec <code>//</code>) est inférieure à 128. Écris <code>nombre_sombres(pixels)</code> qui renvoie le nombre de pixels sombres de la liste.</p>",
        "\ndef nombre_sombres(pixels):\n    compteur = 0\n    for (r, v, b) in pixels:\n        pass\n    return compteur\n\nprint(nombre_sombres(pixels))\n",
        [(([(0, 0, 0), (255, 255, 255)],), 1), (([],), 0), (([(200, 200, 200), (127, 127, 127), (128, 128, 128)],), 1), (([(200, 30, 10), (0, 0, 255), (250, 250, 0)],), 2)], 1,
        "pixels = [(0, 0, 0), (255, 255, 255), (200, 30, 10), (90, 90, 90)]\n", "Dans la boucle : calcule la moyenne, puis if ... : compteur = compteur + 1."),
 # ----- entraînement à la maison -----
 "e1": F("Doubler", "double", "Une fonction reçoit une valeur et en renvoie une autre.", "<p>Écris <code>double(x)</code> qui renvoie le double de <code>x</code>.</p>",
        "def double(x):\n    pass\n", [((4,), 8), ((0,), 0), ((-3,), -6)], 1, aide="return, puis le calcul.", solution="def double(x):\n    return 2 * x\n"),
 "e2": F("Aire d'un rectangle", "aire", "Deux paramètres, séparés par une virgule.", "<p>Écris <code>aire(longueur, largeur)</code>.</p>",
        "def aire(longueur, largeur):\n    pass\n", [((3, 4), 12), ((10, 1), 10)], 2, aide="Multiplie les deux.", solution="def aire(longueur, largeur):\n    return longueur * largeur\n"),
 "e3": F("Majeur ou mineur", "categorie", "La réponse dépend de l'âge.", "<p>Écris <code>categorie(age)</code> qui renvoie <code>\"majeur\"</code> à partir de 18 ans, sinon <code>\"mineur\"</code>.</p>",
        "def categorie(age):\n    pass\n", [((18,), "majeur"), ((12,), "mineur"), ((40,), "majeur")], 1, aide="Compare avec >= 18.", solution="def categorie(age):\n    if age >= 18:\n        return \"majeur\"\n    else:\n        return \"mineur\"\n"),
 "e4": F("La somme jusqu'à n", "somme", "Un total qui augmente à chaque tour de boucle.", "<p>Écris <code>somme(n)</code> qui renvoie 1 + 2 + ... + n.</p>",
        "def somme(n):\n    total = 0\n    return total\n", [((4,), 10), ((1,), 1), ((100,), 5050)], 1, aide="for i in range(1, n + 1)", solution="def somme(n):\n    total = 0\n    for i in range(1, n + 1):\n        total = total + i\n    return total\n"),
 "e5": F("L'économie", "semaines", "On ne sait pas combien de semaines il faut : while.", "<p>On épargne <code>par_semaine</code> euros chaque semaine. Écris <code>semaines(objectif, par_semaine)</code> qui renvoie le nombre de semaines pour atteindre au moins l'objectif.</p>",
        "def semaines(objectif, par_semaine):\n    n = 0\n    argent = 0\n    return n\n", [((100, 10), 10), ((95, 10), 10), ((0, 5), 0)], 2, aide="while argent < objectif", solution="def semaines(objectif, par_semaine):\n    n = 0\n    argent = 0\n    while argent < objectif:\n        argent = argent + par_semaine\n        n = n + 1\n    return n\n"),
 "e6": F("Le plus grand", "plus_grand", "Sans utiliser max.", "<p>Écris <code>plus_grand(liste)</code> sans utiliser <code>max</code> (liste non vide).</p>",
        "def plus_grand(liste):\n    pass\n", [(([3, 9, 2],), 9), (([-5, -2, -8],), -2), (([7],), 7)], 1, aide="Commence avec meilleur = liste[0].", solution="def plus_grand(liste):\n    meilleur = liste[0]\n    for x in liste:\n        if x > meilleur:\n            meilleur = x\n    return meilleur\n"),
})
# énigmes robot d'entraînement : mêmes réflexes, autres terrains
def e7(r):
    p = Plan()
    for _ in range(4):
        p.marche(3); p.cristal(); p.g(); p.marche(1); p.dr()
    return p
EXOS["e7"] = dict(type="robot", titre="Grandes marches", gen=e7, lignes=10, defs={"grande_marche": (0, False)},
    consigne="<p>Écris <code>grande_marche()</code> puis répète-la.</p>", depart="def grande_marche():\n    pass\n",
    aide="Avancer trois fois, ramasser, gauche, avancer, droite.",
    solution="def grande_marche():\n    for i in range(3):\n        avancer()\n    ramasser()\n    gauche()\n    avancer()\n    droite()\nfor i in range(4):\n    grande_marche()\n")

# (exercice, points, durée indicative en minutes) : chaque TD vise 45 à 50 minutes
TDS = [
 dict(num=1, titre="Mes premières fonctions", but="Donner un nom à un morceau de programme, puis le réutiliser.",
      debut="Mission Ares, jour 1. Cette nuit, quelqu'un s'est introduit au centre de contrôle et a effacé les routines du rover. Sur l'écran, un seul message : « Bonne chance. MISTA D. RICE ». Votre équipe doit tout reprogrammer.",
      fin="Le rover répond de nouveau et le centre de contrôle applaudit. Mais dans le journal du système, une ligne clignote : « Ce n'est que le début. M. D. R. »",
      exos=[("r1", 3, 6), ("r2", 4, 8), ("r3", 4, 9), ("r4", 4, 11), ("r5", 5, 13)]),
 dict(num=2, titre="Des fonctions qui répondent", but="Utiliser return pour obtenir un résultat.",
      debut="Semaine « Mars » en ville. Pour gâcher la fête, MISTA D. RICE a fait planter les caisses du cinéma et du musée. Et ce n'est pas tout : il a aussi changé les codes des sas sur Mars.",
      fin="Les caisses tournent, les sas s'ouvrent, la récolte est à la base. MISTA D. RICE a perdu cette manche. On raconte qu'il s'intéresse maintenant aux données météo…",
      exos=[("m1", 2, 4), ("m2", 3, 7), ("r6", 4, 11), ("r7", 5, 12), ("r8", 6, 13)]),
 dict(num=3, titre="Fouiller des données", but="Parcourir, filtrer et calculer sur un tableau de données.",
      debut="Le service météo de la mission doit choisir une ville pour sa station d'essai. MISTA D. RICE veut l'emplacement pour lui, et il compte sur une chose : que personne ne sache lire le fichier à temps.",
      fin="La ville est choisie, la station sera construite. Furieux, MISTA D. RICE annonce qu'il s'en prendra à la dernière chose qui reste : les photos de la mission.",
      exos=[("d0", 2, 4), ("d1", 3, 6), ("d2", 4, 10), ("d3", 4, 9), ("d4", 3, 8), ("d5", 4, 11)]),
 dict(num=4, titre="Retoucher une image", but="Transformer et analyser une image en agissant sur ses pixels.",
      debut="Le journal du lycée prépare un numéro spécial sur la mission. Cette nuit, MISTA D. RICE a abîmé toutes les photos de l'imprimerie. Il faut les retoucher avant le bouclage.",
      fin="Le numéro spécial est imprimé. En dernière page, une photo de MISTA D. RICE démasqué, en niveaux de gris. Mission Ares accomplie : merci à toute l'équipe au sol.",
      exos=[("i1", 2, 5), ("i2", 3, 6), ("i3", 3, 7), ("i5", 3, 7), ("i4", 3, 8), ("i6", 3, 7), ("i7", 3, 9)]),
]
ENTRAINEMENT = ["e1", "e2", "e3", "e4", "e5", "e6", "e7"]

def scene():
    L, H, img = 48, 32, []
    for y in range(H):
        for x in range(L):
            c = (110, 180, 240)
            if (x - 39) ** 2 + (y - 7) ** 2 < 22: c = (255, 215, 40)
            if y >= 23: c = (60, 150, 70)
            if 10 <= x < 26 and 15 <= y < 27: c = (225, 200, 160)
            if 8 <= x < 28 and 9 <= y < 15 and abs(x - 17.5) <= (y - 8) * 1.8: c = (180, 55, 45)
            if 16 <= x < 20 and 20 <= y < 27: c = (90, 55, 35)
            img.append(c)
    return L, H, img

def tester(niv, code):
    sortie, essais, erreur, titre, aides, image = io.StringIO(), [], None, None, [], None
    env, appel = {"__name__": "__main__", "input": sans_input}, None
    nom = niv["nom"]
    try:
        objet = compile(code, "<eleve>", "exec")
        arbre = ast.parse(code, "<eleve>")
        erreur = titre = interdits(arbre)
        if erreur is None:
            with contextlib.redirect_stdout(sortie):
                exec(objet, env)
            f = env.get(nom)
            if not callable(f):
                d = fonction_absente(code, niv, nom, niv["params"], fonctions_de(arbre))
                erreur, titre, aides = phrase(d), "L'exercice ne trouve pas ta fonction.", [d]
            else:
                with contextlib.redirect_stdout(sortie):
                    for args, attendu in niv["essais"]:
                        appel = nom + "(" + ", ".join("table" if isinstance(a, list) and a and isinstance(a[0], dict) else repr(a) for a in args) + ")"
                        obtenu = f(*copy.deepcopy(args))
                        if niv["type"] == "image" and isinstance(obtenu, list):
                            obtenu = tuple(obtenu)
                        juste = obtenu == attendu and type(obtenu) != bool
                        essais.append([appel, repr(attendu), repr(obtenu), juste])
                    appel = None
                    if niv["type"] == "image":
                        L, H, img = scene()
                        res = [f(*p) for p in img]
                        if all(isinstance(p, (tuple, list)) and len(p) == 3 and all(isinstance(c, (int, float)) for c in p) for p in res):
                            image = [[max(0, min(255, int(c))) for c in p] for p in res]
                rates = [e for e in essais if not e[3]]
                if rates:
                    erreur = titre = "%d test(s) sur %d ne donnent pas le bon résultat (voir le tableau)." % (len(rates), len(essais))
                    aides = remarques(code, ["print"], [nom], [nom])[:2]
                    if not aides and any(e[2] == "None" for e in rates):
                        f_ = fonctions_de(arbre).get(nom)
                        aides = [diag(code, f_.lineno if f_ else None, "Dans certains cas, ta fonction ne passe par aucun return : elle renvoie alors None.",
                                      "Vérifie que chaque chemin se termine par un return, par exemple avec un else.")]
                    elif not aides and niv["type"] == "image" and any(not e[2].startswith("(") or e[2].count(",") != 2 for e in rates):
                        aides = [diag(code, None, "Un pixel, ce sont trois nombres.", "Ta fonction doit les renvoyer tous les trois, entre parenthèses.", "return (rouge, vert, bleu)")]
                    if aides:
                        erreur += " " + phrase(aides[0])
    except SyntaxError as e:
        return dict(essais=[], image=None, sortie="", **echec_ecriture(code, e))
    except Exception as e:
        d = diag_execution(code, e, env, Echec)
        erreur, titre, aides = phrase(d), ("Erreur pendant le test %s." % appel) if appel else ARRET, [d]
        aides += [r for r in remarques(code, ["print"], [nom], [nom]) if r["ligne"] != d["ligne"]][:1]
    return {"erreur": erreur, "titre": titre, "aides": aides, "essais": essais, "sortie": sortie.getvalue()[:3000], "image": image}

def lancer(ident, code, graine):
    niv = EXOS[ident]
    limite = sys.getrecursionlimit()
    sys.setrecursionlimit(250)
    try:
        if niv["type"] == "robot":
            r = json.loads(jouer_niveau(niv, code, graine))
            r["statut"] = 2 if not r["erreur"] else 1 if r["erreur"].startswith("Le robot est arrivé, mais") else 0
            if r["statut"] == 2 and niv.get("solution"):
                but, n = nb_lignes(niv["solution"]), nb_lignes(code)
                r["etoiles"] = 3 if n <= but else 2 if n <= but + 3 else 1
                r["objectif"] = but
        elif niv["type"] == "probleme":
            r = probleme(niv, code)
            r["statut"] = 2 if not r["erreur"] else 0
        else:
            r = tester(niv, code)
            r["statut"] = 2 if not r["erreur"] else 0
    finally:
        sys.setrecursionlimit(limite)
    return json.dumps(r)

def verifier_saisie(code, curseur):
    return json.dumps({"aide": controler(code, curseur)})

def verifier_boucle(code):
    return json.dumps({"aide": boucle_sans_fin(code)})

def fiche(ident, graine):
    n = EXOS[ident]
    d = {k: n.get(k) for k in ("type", "titre", "consigne", "depart", "lignes", "aide", "solution")}
    if n["type"] == "robot":
        d["monde"] = Monde(n["gen"](random.Random(graine))).depart
    if n["type"] == "image":
        L, H, img = scene(); d["scene"] = {"l": L, "h": H, "pixels": img}
    return json.dumps(d)

def catalogue():
    t = lambda i: {"id": i, "titre": EXOS[i]["titre"], "type": EXOS[i]["type"]}
    return json.dumps({"tds": [dict(num=d["num"], titre=d["titre"], but=d["but"], debut=d["debut"], fin=d["fin"], exos=[dict(t(i), points=p, minutes=m) for i, p, m in d["exos"]]) for d in TDS],
                       "entrainement": [t(i) for i in ENTRAINEMENT]})
