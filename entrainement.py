# Entraînement : niveaux « robot » (esprit Py-Rates) et « problèmes » (esprit France-IOI), rangés par notion.
import html, unicodedata

def R(titre, gen, consigne, depart, solution, aide, memo, lignes=40, hasard=False):
    return dict(type="robot", titre=titre, gen=gen, lignes=lignes, defs={}, hasard=hasard,
                consigne=consigne + ("<p class='doux'>Le terrain change à chaque exécution.</p>" if hasard else ""),
                depart=depart, solution=solution, aide=aide, memo=memo)

# ---------- Terrains ----------
def droit(n, cristaux=()):
    def g(r):
        p = Plan()
        for k in range(1, n + 1):
            p.marche(1)
            if k in cristaux: p.cristal()
        return p
    return g

def t_virage(r):
    p = Plan(); p.marche(3); p.dr(); p.marche(2); return p

def t_virage_g(r):
    p = Plan(); p.marche(2); p.g(); p.marche(2); p.cristal(); p.dr(); p.marche(1); return p

def t_marches2(r):
    p = Plan()
    for _ in range(2):
        p.marche(1); p.g(); p.marche(1); p.cristal(); p.dr()
    p.marche(1); return p

def t_carre(r):
    p = Plan()
    for _ in range(4):
        p.marche(3); p.cristal(); p.dr()
    return p

def t_escalier(r):
    p = Plan()
    for _ in range(6):
        p.marche(1); p.g(); p.marche(1); p.dr()
    return p

def t_creneaux(r):
    p = Plan()
    for _ in range(4):
        p.marche(1); p.g(); p.marche(1); p.cristal(); p.dr(); p.marche(1); p.dr(); p.marche(1); p.g()
    return p

def t_spirale(r):
    p = Plan()
    for n in range(1, 6):
        p.marche(n); p.dr()
    return p

def t_porte(f):
    def g(r):
        p = Plan(); n = r.randint(2, 20); p.balise(n); p.marche(2)
        p.portes[(p.x, p.y)] = f(n); p.marche(1); return p
    return g

def t_deux_balises(r):
    p = Plan(); a, b = r.randint(1, 30), r.randint(1, 30)
    p.balise(a); p.marche(1); p.balise(b); p.marche(1)
    p.portes[(p.x, p.y)] = a + b; p.marche(1); return p

def t_longueur(r):
    p = Plan(); n = r.randint(2, 9); p.balise(n); p.marche(n); return p

def t_trois_troncons(r):
    p = Plan(); total = 0
    for _ in range(3):
        n = r.randint(1, 4); p.balise(n); p.marche(n); total += n
    p.marche(1); p.portes[(p.x, p.y)] = total; p.marche(1); return p

def t_cristaux_hasard(n, porte=False, minimum=1):
    def g(r):
        p = Plan(); nb = 0; L = n if isinstance(n, int) else r.randint(*n)
        places = [k for k in range(1, L + 1) if r.random() < 0.5] or [r.randint(1, L)]
        for k in range(1, L + 1):
            p.marche(1)
            if k in places: p.cristal(); nb += 1
        if porte:
            p.marche(1); p.portes[(p.x, p.y)] = nb; p.marche(1)
        return p
    return g

def t_u(r):
    p = Plan()
    while True:
        a, b = r.randint(2, 5), r.randint(2, 5)
        c = 10 - a - b
        if 2 <= c <= 5: break
    p.marche(a); p.dr(); p.marche(b); p.dr(); p.marche(c); return p

def t_carrefour(r):
    p = Plan(); p.marche(2); n = r.randint(1, 10); p.balise(n)
    p.dr() if n > 5 else p.g(); p.marche(3); return p

def t_trois_voies(r):
    p = Plan(); p.marche(2); n = r.randint(1, 3); p.balise(n)
    if n == 1: p.g()
    elif n == 3: p.dr()
    p.marche(3); return p

def t_couloir(r):
    p = Plan(); p.marche(r.randint(3, 10)); return p

def t_deux_couloirs(r):
    p = Plan(); p.marche(r.randint(2, 8)); p.g(); p.marche(r.randint(2, 8)); return p

def t_couloir_porte(r):
    p = Plan(); n = r.randint(3, 10); p.marche(n); p.marche(1); p.portes[(p.x, p.y)] = n; p.marche(1); return p

ROBOTS = {
 # --- Premiers pas
 "b1": R("Premiers pas", droit(4), "<p>Amène le robot sur la case verte.</p>",
         "avancer()\n", "avancer()\navancer()\navancer()\navancer()\n", "Une instruction avancer() par case.", "bases.programme"),
 "b2": R("Le virage", t_virage, "<p>Amène le robot sur la case verte. Il faudra tourner une fois.</p>",
         "avancer()\n", "avancer()\navancer()\navancer()\ndroite()\navancer()\navancer()\n", "droite() fait tourner le robot sur place, il ne change pas de case.", "robot.deplacer"),
 "b3": R("Le premier cristal", droit(4, (2,)), "<p>Ramasse le cristal en passant, puis va sur la case verte.</p>",
         "avancer()\n", "avancer()\navancer()\nramasser()\navancer()\navancer()\n", "ramasser() quand le robot est sur la case du cristal.", "robot.agir"),
 "b4": R("À gauche", t_virage_g, "<p>Ramasse le cristal et va sur la case verte.</p>",
         "", "avancer()\navancer()\ngauche()\navancer()\navancer()\nramasser()\ndroite()\navancer()\n", "Suis le chemin case par case avec le doigt.", "robot.deplacer"),
 "b5": R("Deux marches", t_marches2, "<p>Monte les deux marches. Il y a un cristal sur chaque marche.</p>",
         "", "avancer()\ngauche()\navancer()\nramasser()\ndroite()\navancer()\ngauche()\navancer()\nramasser()\ndroite()\navancer()\n",
         "Pour une marche : avancer, gauche, avancer, ramasser, droite.", "robot.deplacer"),
 # --- Boucle for
 "f1": R("Le long couloir", droit(10), "<p>La case verte est 10 cases plus loin. Ton programme doit faire <b>3 lignes au maximum</b>.</p>",
         "for i in range(1):\n    avancer()\n", "for i in range(10):\n    avancer()\n", "Change le nombre dans range.", "for.simple", lignes=3),
 "f2": R("La récolte", droit(7, range(1, 8)), "<p>Il y a un cristal sur chaque case. 3 lignes au maximum.</p>",
         "", "for i in range(7):\n    avancer()\n    ramasser()\n", "Mets avancer() et ramasser() dans la boucle, décalés tous les deux.", "for.simple", lignes=3),
 "f3": R("Le tour du carré", t_carre, "<p>Fais le tour du carré en ramassant les cristaux des 4 coins. 6 lignes au maximum.</p>",
         "", "for i in range(4):\n    avancer()\n    avancer()\n    avancer()\n    ramasser()\n    droite()\n", "Écris un seul côté (3 pas, ramasser, tourner) et répète-le 4 fois.", "for.simple", lignes=6),
 "f4": R("Le grand escalier", t_escalier, "<p>Monte les 6 marches. 5 lignes au maximum.</p>",
         "", "for i in range(6):\n    avancer()\n    gauche()\n    avancer()\n    droite()\n", "Écris une seule marche et répète-la.", "for.simple", lignes=5),
 "f5": R("Les créneaux", t_creneaux, "<p>Passe sur les 4 créneaux et ramasse les cristaux. 10 lignes au maximum.</p>",
         "", "for i in range(4):\n    avancer()\n    gauche()\n    avancer()\n    ramasser()\n    droite()\n    avancer()\n    droite()\n    avancer()\n    gauche()\n",
         "Trouve ce qui se répète : monter, ramasser, avancer, descendre, avancer.", "for.simple", lignes=10),
 "f6": R("La spirale (défi)", t_spirale, "<p>Les côtés font 1, 2, 3, 4 puis 5 cases, avec un virage à droite après chacun. <b>4 lignes au maximum</b>.</p>",
         "", "for n in range(1, 6):\n    for i in range(n):\n        avancer()\n    droite()\n",
         "Une boucle for n in range(1, 6) pour la longueur du côté, et une autre boucle dedans pour avancer de n cases.", "for.imbriquer", lignes=4),
 # --- Variables
 "v1": R("Le code secret", t_porte(lambda n: n), "<p>Le nombre écrit sur la balise (le rond jaune) est le code de la porte. Il change à chaque exécution. Lis-le, avance d'une case, envoie-le à la porte, puis passe la porte.</p>",
         "code = lire_balise()\n", "code = lire_balise()\navancer()\ntransmettre(code)\navancer()\navancer()\n", "transmettre(code) envoie ce qui est dans la variable code.", "variables.creation", hasard=True),
 "v2": R("Le code double", t_porte(lambda n: 2 * n), "<p>Même chose, mais le code de la porte est le <b>double</b> du nombre de la balise.</p>",
         "n = lire_balise()\n", "n = lire_balise()\navancer()\ntransmettre(2 * n)\navancer()\navancer()\n", "On peut faire le calcul dans les parenthèses : transmettre(2 * n).", "variables.calculs", hasard=True),
 "v3": R("La somme", t_deux_balises, "<p>Deux balises l'une après l'autre. Le code est la <b>somme</b> des deux nombres.</p>",
         "", "a = lire_balise()\navancer()\nb = lire_balise()\ntransmettre(a + b)\navancer()\navancer()\n", "Une variable a pour la première balise, une variable b pour la deuxième.", "variables.calculs", hasard=True),
 "v4": R("Couloir mystère", t_longueur, "<p>La balise donne la longueur du couloir. Elle change à chaque exécution.</p>",
         "n = lire_balise()\n", "n = lire_balise()\nfor i in range(n):\n    avancer()\n", "range(n) répète n fois, quel que soit n.", "for.simple", hasard=True),
 "v5": R("Le total (défi)", t_trois_troncons, "<p>Trois morceaux de chemin tout droit, avec une balise au début de chacun qui donne sa longueur. Au bout, la porte demande la longueur <b>totale</b>.</p>",
         "total = 0\n", "total = 0\nfor i in range(3):\n    n = lire_balise()\n    total = total + n\n    for j in range(n):\n        avancer()\ntransmettre(total)\navancer()\navancer()\n",
         "Pour chaque morceau : lire n, ajouter n au total, avancer de n cases.", "variables.modification", hasard=True),
 # --- Conditions
 "s1": R("Cristaux surprise", t_cristaux_hasard(8), "<p>8 cases devant le robot. Les cristaux ne sont pas toujours au même endroit. Ramasse-les tous. 4 lignes au maximum.</p>",
         "for i in range(8):\n    avancer()\n", "for i in range(8):\n    avancer()\n    if cristal_ici():\n        ramasser()\n", "Ramasse seulement si cristal_ici() est vrai.", "si.une", lignes=4, hasard=True),
 "s2": R("Le chemin en U", t_u, "<p>Le chemin tourne toujours à droite, mais les longueurs changent. Fais 12 fois : s'il y a un obstacle devant, tourner à droite, sinon avancer.</p>",
         "for i in range(12):\n    pass\n", "for i in range(12):\n    if obstacle_devant():\n        droite()\n    else:\n        avancer()\n", "if obstacle_devant(): puis else:", "si.deux", lignes=5, hasard=True),
 "s3": R("Le carrefour", t_carrefour, "<p>Au carrefour, si la balise est <b>plus grande que 5</b>, il faut aller à droite. Sinon, à gauche. Ensuite, 3 cases jusqu'à la case verte.</p>",
         "avancer()\navancer()\nn = lire_balise()\n", "avancer()\navancer()\nn = lire_balise()\nif n > 5:\n    droite()\nelse:\n    gauche()\nfor i in range(3):\n    avancer()\n",
         "Le if sert juste à choisir le virage. Les 3 pas se font après, dans tous les cas.", "si.deux", hasard=True),
 "s4": R("Trois routes", t_trois_voies, "<p>La balise vaut 1, 2 ou 3. Pour 1, la route va à gauche. Pour 2, tout droit. Pour 3, à droite. Ensuite, 3 cases.</p>",
         "avancer()\navancer()\nn = lire_balise()\n", "avancer()\navancer()\nn = lire_balise()\nif n == 1:\n    gauche()\nelif n == 3:\n    droite()\nfor i in range(3):\n    avancer()\n",
         "Égalité : ==. Pour un deuxième cas : elif.", "si.trois", hasard=True),
 # --- Boucle while
 "w1": R("Jusqu'au mur", t_couloir, "<p>La longueur du couloir change à chaque fois. Avance jusqu'au mur. 2 lignes au maximum.</p>",
         "", "while not obstacle_devant():\n    avancer()\n", "Tant qu'il n'y a pas d'obstacle devant : avancer.", "while.tantque", lignes=2, hasard=True),
 "w2": R("Deux couloirs", t_deux_couloirs, "<p>Deux couloirs de longueur inconnue. Entre les deux, il faut tourner à gauche.</p>",
         "", "while not obstacle_devant():\n    avancer()\ngauche()\nwhile not obstacle_devant():\n    avancer()\n", "Une boucle while pour chaque couloir.", "while.tantque", hasard=True),
 "w3": R("Compte tes pas", t_couloir_porte, "<p>Au bout du couloir, la porte demande le nombre de cases parcourues.</p>",
         "pas = 0\n", "pas = 0\nwhile not obstacle_devant():\n    avancer()\n    pas = pas + 1\ntransmettre(pas)\navancer()\navancer()\n",
         "Dans la boucle : avancer, puis pas = pas + 1.", "while.compter", hasard=True),
 "w4": R("Ramassage", t_cristaux_hasard((5, 10)), "<p>Couloir de longueur inconnue, cristaux placés au hasard. Ramasse-les tous.</p>",
         "", "while not obstacle_devant():\n    avancer()\n    if cristal_ici():\n        ramasser()\n", "Un if dans le while.", "si.une", hasard=True),
 "w5": R("Inventaire (défi)", t_cristaux_hasard((5, 10), porte=True), "<p>Pareil, mais au bout, la porte demande combien de cristaux tu as ramassés.</p>",
         "", "nb = 0\nwhile not obstacle_devant():\n    avancer()\n    if cristal_ici():\n        ramasser()\n        nb = nb + 1\ntransmettre(nb)\navancer()\navancer()\n",
         "Ajoute 1 au compteur seulement quand tu ramasses un cristal.", "while.compter", hasard=True),
}

# ---------- Problèmes (lire des données, afficher une réponse) ----------
def P(titre, histoire, entree, sortie, tests, solution, aide, memo, depart=None, idee=""):
    """tests : liste de (lignes d'entrée, lignes de sortie attendues). Le premier sert d'exemple."""
    ex_e, ex_s = tests[0]
    bloc = "<table class='es'><tr><th>Exemple d'entrée</th><th>Sortie attendue</th></tr><tr><td><pre>%s</pre></td><td><pre>%s</pre></td></tr></table>" % (
        "\n".join(ex_e) or "(rien)", "\n".join(ex_s))
    consigne = "<p>" + histoire + "</p>" + \
        ("<p><b>Entrée.</b> " + entree + "</p>" if entree else "<p><b>Entrée.</b> Aucune.</p>") + "<p><b>Sortie.</b> " + sortie + "</p>" + bloc
    if depart is None:
        depart = ""
    return dict(type="probleme", titre=titre, consigne=consigne, tests=tests, depart=depart, solution=solution, aide=aide, memo=memo, lignes=60)

def L(*x):
    return [str(v) for v in x]

def table(n):
    return ["%d x %d = %d" % (n, i, n * i) for i in range(1, 11)]

PROBLEMES = {
 "p1": P("Bonjour", "Affiche un message de bienvenue.", "", "La ligne <code>Bonjour la classe</code>.",
         [([], ["Bonjour la classe"])], "print(\"Bonjour la classe\")\n", "Le texte se met entre guillemets dans print.", "bases.afficher"),
 "p2": P("Le panneau", "Le panneau à l'entrée du parc affiche trois lignes.", "", "<code>Parc des robots</code>, puis <code>Ouvert de 9 h à 18 h</code>, puis <code>Bonne visite</code>.",
         [([], ["Parc des robots", "Ouvert de 9 h à 18 h", "Bonne visite"])], "print(\"Parc des robots\")\nprint(\"Ouvert de 9 h à 18 h\")\nprint(\"Bonne visite\")\n", "Un print par ligne.", "bases.afficher"),
 "p3": P("Une journée", "Combien y a-t-il de secondes dans une journée ? Écris le calcul dans le print, sans faire le calcul toi-même.", "", "Le nombre de secondes.",
         [([], ["86400"])], "print(24 * 60 * 60)\n", "24 heures, 60 minutes par heure, 60 secondes par minute.", "variables.calculs"),
 "p4": P("Le double", "On donne un nombre, il faut afficher son double.", "Un nombre entier <code>n</code>.", "Le double de <code>n</code>.",
         [(L(21), L(42)), (L(0), L(0)), (L(-7), L(-14)), (L(1000), L(2000))], "n = int(input())\nprint(2 * n)\n",
         "Le nombre se lit avec int(input()).", "variables.lire", depart="n = int(input())\n"),
 "p5": P("Au cinéma", "Une place coûte <code>prix</code> euros. Combien paie un groupe de <code>nombre</code> personnes ?", "Le prix d'une place, puis le nombre de personnes, chacun sur une ligne.", "Le prix total.",
         [(L(8, 3), L(24)), (L(12, 1), L(12)), (L(7, 0), L(0)), (L(9, 25), L(225))], "prix = int(input())\nnombre = int(input())\nprint(prix * nombre)\n",
         "Deux lignes de données, donc deux input().", "variables.lire"),
 "p6": P("Anniversaire", "Souhaite un bon anniversaire.", "Un prénom, puis un âge.", "Par exemple <code>Joyeux anniversaire Léa, tu as 16 ans !</code>",
         [(["Léa", "16"], ["Joyeux anniversaire Léa, tu as 16 ans !"]), (["Sam", "15"], ["Joyeux anniversaire Sam, tu as 15 ans !"])],
         "prenom = input()\nage = int(input())\nprint(\"Joyeux anniversaire \" + prenom + \", tu as \" + str(age) + \" ans !\")\n",
         "Pour coller l'âge au texte avec +, il faut str(age).", "variables.texte"),
 "p7": P("Heures et minutes", "On connaît la durée d'un film en minutes. Il faut l'écrire en heures et minutes.", "Une durée en minutes.", "Par exemple <code>2 h 5 min</code> pour 125 minutes.",
         [(L(125), ["2 h 5 min"]), (L(60), ["1 h 0 min"]), (L(45), ["0 h 45 min"]), (L(200), ["3 h 20 min"])],
         "duree = int(input())\nprint(duree // 60, \"h\", duree % 60, \"min\")\n", "Les heures : duree // 60. Les minutes qui restent : duree % 60.", "variables.calculs"),
 "p8": P("Compter jusqu'à 10", "Affiche les nombres de 1 à 10.", "", "Les nombres de 1 à 10, un par ligne.",
         [([], [str(i) for i in range(1, 11)])], "for i in range(1, 11):\n    print(i)\n", "range(1, 11) va de 1 à 10.", "for.debut"),
 "p9": P("Table de multiplication", "Affiche la table de multiplication d'un nombre.", "Un nombre entier <code>n</code>.", "10 lignes comme <code>7 x 3 = 21</code>, de 1 à 10.",
         [(L(7), table(7)), (L(2), table(2)), (L(11), table(11))], "n = int(input())\nfor i in range(1, 11):\n    print(n, \"x\", i, \"=\", n * i)\n",
         "Dans la boucle : print(n, \"x\", i, \"=\", n * i).", "for.debut"),
 "p10": P("Les étoiles", "Dessine un triangle : 1 étoile sur la première ligne, 2 sur la deuxième, et ainsi de suite.", "Le nombre de lignes <code>n</code>.", "Le triangle de <code>n</code> lignes.",
         [(L(4), ["*", "**", "***", "****"]), (L(1), ["*"]), (L(6), ["*" * i for i in range(1, 7)])], "n = int(input())\nfor i in range(1, n + 1):\n    print(\"*\" * i)\n",
         "\"*\" * 3 donne \"***\".", "variables.texte"),
 "p11": P("La somme", "Calcule 1 + 2 + 3 + … + n.", "Un nombre entier <code>n</code>.", "La somme.",
         [(L(4), L(10)), (L(1), L(1)), (L(100), L(5050)), (L(10), L(55))], "n = int(input())\ntotal = 0\nfor i in range(1, n + 1):\n    total = total + i\nprint(total)\n",
         "total commence à 0, et on lui ajoute i à chaque tour. Le print se fait après la boucle.", "variables.modification"),
 "p12": P("La moyenne", "Calcule la moyenne de plusieurs notes.", "Le nombre de notes <code>n</code>, puis les <code>n</code> notes, une par ligne.", "La moyenne.",
         [(L(3, 12, 8, 16), L(12.0)), (L(1, 15), L(15.0)), (L(4, 10, 11, 12, 14), L(11.75))],
         "n = int(input())\ntotal = 0\nfor i in range(n):\n    note = int(input())\n    total = total + note\nprint(total / n)\n",
         "Chaque note se lit dans la boucle.", "for.simple"),
 "p13": P("Admis ?", "On est admis avec une note de 10 ou plus.", "Une note (nombre entier).", "<code>admis</code> ou <code>refusé</code>.",
         [(L(12), ["admis"]), (L(10), ["admis"]), (L(9), ["refusé"]), (L(0), ["refusé"])], "note = int(input())\nif note >= 10:\n    print(\"admis\")\nelse:\n    print(\"refusé\")\n",
         "10 ou plus : >=.", "si.deux"),
 "p14": P("Le plus grand", "Affiche le plus grand de deux nombres.", "Deux nombres entiers, un par ligne.", "Le plus grand des deux.",
         [(L(4, 9), L(9)), (L(15, 3), L(15)), (L(-2, -8), L(-2)), (L(5, 5), L(5))], "a = int(input())\nb = int(input())\nif a > b:\n    print(a)\nelse:\n    print(b)\n",
         "Compare a et b.", "si.deux"),
 "p15": P("Pair ou impair", "Un nombre est pair quand le reste de sa division par 2 est 0.", "Un nombre entier.", "<code>pair</code> ou <code>impair</code>.",
         [(L(4), ["pair"]), (L(7), ["impair"]), (L(0), ["pair"]), (L(13), ["impair"])], "n = int(input())\nif n % 2 == 0:\n    print(\"pair\")\nelse:\n    print(\"impair\")\n",
         "Le reste de la division par 2 : n % 2.", "variables.calculs"),
 "p16": P("Quel temps ?", "Moins de 10 °C : <code>froid</code>. De 10 à 24 °C : <code>doux</code>. 25 °C ou plus : <code>chaud</code>.", "Une température (nombre entier).", "<code>froid</code>, <code>doux</code> ou <code>chaud</code>.",
         [(L(5), ["froid"]), (L(10), ["doux"]), (L(24), ["doux"]), (L(25), ["chaud"]), (L(-3), ["froid"])],
         "t = int(input())\nif t < 10:\n    print(\"froid\")\nelif t < 25:\n    print(\"doux\")\nelse:\n    print(\"chaud\")\n", "Trois cas : if, elif, else.", "si.trois"),
 "p17": P("Le tarif", "Au cinéma : 5 € avant 12 ans, 7 € de 12 à 17 ans, 6 € à partir de 65 ans, 10 € sinon.", "Un âge.", "Le prix, sans le signe €.",
         [(L(8), L(5)), (L(12), L(7)), (L(17), L(7)), (L(18), L(10)), (L(65), L(6)), (L(40), L(10))],
         "age = int(input())\nif age < 12:\n    print(5)\nelif age < 18:\n    print(7)\nelif age >= 65:\n    print(6)\nelse:\n    print(10)\n",
         "On peut mettre plusieurs elif à la suite.", "si.trois"),
 "p18": P("Compte à rebours", "Compte à rebours avant le décollage.", "Un nombre entier <code>n</code>.", "Les nombres de <code>n</code> à 1, un par ligne, puis <code>Décollage !</code>",
         [(L(3), ["3", "2", "1", "Décollage !"]), (L(5), ["5", "4", "3", "2", "1", "Décollage !"]), (L(1), ["1", "Décollage !"])],
         "n = int(input())\nwhile n > 0:\n    print(n)\n    n = n - 1\nprint(\"Décollage !\")\n", "Tant que n > 0 : afficher n, puis enlever 1 à n.", "while.tantque"),
 "p19": P("Le nénuphar", "Un nénuphar fait 1 m² le jour 0. Chaque jour, sa surface double.", "Une surface en m².", "Le premier jour où le nénuphar atteint au moins cette surface.",
         [(L(100), L(7)), (L(1), L(0)), (L(2), L(1)), (L(1000), L(10))], "objectif = int(input())\nsurface = 1\njour = 0\nwhile surface < objectif:\n    surface = surface * 2\n    jour = jour + 1\nprint(jour)\n",
         "Deux variables, surface et jour, qui changent à chaque tour.", "while.compter"),
 "p20": P("La tirelire", "La tirelire est vide. Chaque semaine, on y met la même somme.", "La somme à atteindre, puis la somme ajoutée chaque semaine.", "Le nombre de semaines qu'il faut pour atteindre au moins la somme.",
         [(L(100, 15), L(7)), (L(50, 10), L(5)), (L(0, 5), L(0)), (L(31, 10), L(4))], "objectif = int(input())\nsemaine = int(input())\nargent = 0\nn = 0\nwhile argent < objectif:\n    argent = argent + semaine\n    n = n + 1\nprint(n)\n",
         "Compte les semaines dans la boucle.", "while.compter"),
 "p21": P("Jusqu'à zéro", "Additionne des nombres. Le dernier nombre est 0 et indique la fin.", "Des nombres entiers, un par ligne. Le dernier est 0.", "La somme.",
         [(L(5, 3, 2, 0), L(10)), (L(0), L(0)), (L(10, -4, 0), L(6)), (L(1, 1, 1, 1, 1, 0), L(5))],
         "total = 0\nn = int(input())\nwhile n != 0:\n    total = total + n\n    n = int(input())\nprint(total)\n", "Lis un premier nombre avant la boucle, et le suivant à la fin de chaque tour.", "while.tantque"),
 "p22": P("Le record (défi)", "Trouve le meilleur score.", "Le nombre de scores <code>n</code>, puis les <code>n</code> scores.", "Le plus grand score.",
         [(L(4, 12, 30, 7, 25), L(30)), (L(1, -5), L(-5)), (L(3, -1, -9, -3), L(-1))],
         "n = int(input())\nrecord = int(input())\nfor i in range(n - 1):\n    score = int(input())\n    if score > record:\n        record = score\nprint(record)\n",
         "Le premier score est le record de départ. Chaque score plus grand devient le nouveau record.", "si.une"),
 "p23": P("Les chiffres (défi)", "Combien de chiffres a un nombre ? Indication : 2026 // 10 donne 202.", "Un nombre entier positif.", "Son nombre de chiffres.",
         [(L(2026), L(4)), (L(7), L(1)), (L(100), L(3)), (L(123456789), L(9))], "n = int(input())\nc = 0\nwhile n > 0:\n    n = n // 10\n    c = c + 1\nprint(c)\n",
         "Divise par 10 avec // tant que le nombre n'est pas nul, et compte.", "while.compter"),
}

EXOS.update(ROBOTS)
EXOS.update(PROBLEMES)
for i, m in [("e1", "fonctions.return"), ("e2", "fonctions.return"), ("e3", "si.deux"), ("e4", "for.debut"), ("e5", "while.compter"), ("e6", "si.une"), ("e7", "fonctions.definir")]:
    EXOS[i]["memo"] = m
for i, m in {"r1": "for.simple", "r2": "fonctions.definir", "r3": "fonctions.parametre", "r4": "for.pas", "r5": "variables.creation",
             "r6": "fonctions.return", "r7": "while.compter", "r8": "si.une", "m1": "fonctions.return", "m2": "si.deux",
             "d0": "listes.tableau", "d1": "for.liste", "d2": "listes.ajouter", "d3": "si.une", "d4": "listes.liste", "d5": "si.une",
             "i1": "images.transformer", "i2": "images.transformer", "i3": "images.pixel", "i4": "si.deux", "i5": "images.transformer",
             "i6": "si.trois", "i7": "for.liste"}.items():
    EXOS[i]["memo"] = m


# ---------- Zone Expédition : batterie, tourbillons, ponts ----------
def t_batterie(r):
    p = Plan(); p.energie = 6
    p.marche(6); p.pad(); p.marche(6); p.pad(); return p

def t_panneaux(r):
    p = Plan(); p.energie = 4; L = r.randint(2, 4) * 4
    for k in range(1, L + 1):
        p.marche(1)
        if k % 4 == 0: p.pad()
    return p

def t_un_tourbillon(r):
    p = Plan(); p.marche(3); p.tourbillon(r.randint(0, 7)); p.marche(5); return p

def t_champ(r):
    p = Plan(); n = r.randint(9, 13); p.balise(n)
    while True:
        places = sorted(r.sample(range(1, n - 1), 3))
        if places[1] - places[0] >= 2 and places[2] - places[1] >= 2: break
    k = 0
    for i in range(n):
        if k < 3 and i == places[k] - 1:
            p.tourbillon(r.randint(0, 7)); k += 1
        p.marche(1)
    return p

def t_pont(r):
    p = Plan(); p.marche(2); p.levier(1); p.marche(2); p.crevasse(1); p.marche(1); p.crevasse(1); p.marche(1); p.cristal(); p.marche(1); return p

def t_trois_ponts(r):
    p = Plan()
    for k in range(3):
        p.marche(1); p.levier(k); p.marche(1); p.crevasse(k); p.marche(1)
    return p

def t_grande(r):
    p = Plan(); p.energie = 5; code = r.randint(10, 99); p.balise(code)
    p.marche(4); p.pad(); p.marche(1); p.levier(1); p.marche(1); p.crevasse(1); p.marche(1)
    p.tourbillon(r.randint(0, 7)); p.marche(2); p.pad()
    p.marche(1); p.portes[(p.x, p.y)] = code; p.marche(1); return p

EXPEDITION = {
 "x1": R("Batterie faible", t_batterie, "<p>La batterie ne tient que 6 cases. Le rover doit se recharger sur le panneau solaire au milieu du chemin, avec <code>recharger()</code>. 4 lignes au maximum.</p>",
         "", "for i in range(2):\n    for j in range(6):\n        avancer()\n    recharger()\n", "6 pas, recharger, et on recommence.", "robot.energie", lignes=4),
 "x2": R("Panneaux solaires", t_panneaux, "<p>Batterie de 4 cases, un panneau toutes les 4 cases, couloir de longueur inconnue. <code>energie()</code> donne ce qui reste dans la batterie.</p>",
         "", "while not obstacle_devant():\n    if energie() == 0:\n        recharger()\n    avancer()\n", "Avant chaque pas : si energie() vaut 0, recharger.", "robot.energie", hasard=True),
 "x3": R("Le tourbillon", t_un_tourbillon, "<p>Un tourbillon de poussière traverse le chemin. S'il est devant (ou sur le point d'arriver), <code>obstacle_devant()</code> répond True : il faut alors <code>attendre()</code>. 8 cases jusqu'à la base.</p>",
         "", "for i in range(8):\n    while obstacle_devant():\n        attendre()\n    avancer()\n", "Avant chaque pas : tant que obstacle_devant(), attendre().", "robot.dangers", hasard=True, lignes=4),
 "x4": R("Champ de tourbillons", t_champ, "<p>Trois tourbillons cette fois. La balise donne la longueur du chemin.</p>",
         "n = lire_balise()\n", "n = lire_balise()\nfor i in range(n):\n    while obstacle_devant():\n        attendre()\n    avancer()\n", "Comme avant, mais avec range(n).", "robot.dangers", hasard=True),
 "x5": R("Le pont", t_pont, "<p>Une crevasse coupe le chemin. Sur le levier, <code>activer()</code> déploie le pont. Ramasse le cristal et va à la base.</p>",
         "", "avancer()\navancer()\nactiver()\nfor i in range(4):\n    avancer()\nramasser()\navancer()\n", "Le levier est 2 cases devant le rover.", "robot.dangers"),
 "x6": R("Les trois ponts", t_trois_ponts, "<p>Trois fois le même passage : un levier, une crevasse, une case. 5 lignes au maximum.</p>",
         "", "for i in range(3):\n    avancer()\n    activer()\n    avancer()\n    avancer()\n", "Écris un passage, puis répète-le.", "robot.dangers", lignes=5),
 "x7": R("La grande expédition (défi)", t_grande, "<p>Tout à la fois : batterie de 5 cases, deux panneaux, un pont, un tourbillon et une porte dont le code est sur la balise de départ.</p>",
         "code = lire_balise()\n", "code = lire_balise()\nfor i in range(4):\n    avancer()\nrecharger()\navancer()\nactiver()\nfor i in range(4):\n    while obstacle_devant():\n        attendre()\n    avancer()\nrecharger()\ntransmettre(code)\navancer()\navancer()\n",
         "Avance pas à pas sur la carte : où sont les panneaux, le levier, le tourbillon, la porte ?", "robot.dangers", hasard=True),
}
EXOS.update(EXPEDITION)

# ---------- TD 0 : synthèse de Py-Rates (sans fonctions ; corrigés dans outils/corr.py, jamais ici) ----------
def t_z1(r):
    p = Plan(); p.marche(5); p.cristal(); p.dr(); p.marche(3); return p

def t_z2(r):
    p = Plan()
    for _ in range(4):
        p.marche(2); p.cristal(); p.g(); p.marche(1); p.dr()
    return p

def t_z4(r):
    p = Plan()
    for _ in range(2):
        p.marche(2); b = r.randint(0, 1); p.balise(b); p.g() if b == 0 else p.dr()
    p.marche(2); return p

def t_z5(r):
    p = Plan(); p.marche(r.randint(3, 8)); p.cristal(); p.dr(); p.marche(r.randint(2, 6)); return p

def Z(titre, gen, consigne, depart, aide, memo, lignes=40, hasard=False):
    return dict(type="robot", titre=titre, gen=gen, lignes=lignes, defs={}, hasard=hasard, aide=aide, memo=memo, depart=depart,
                consigne=consigne + ("<p class='doux'>Le terrain change à chaque exécution.</p>" if hasard else ""))

EXOS.update({
 "z1": Z("Le parcours", t_z1, "<p>Ramasse le cristal puis va sur la case verte. Utilise des boucles <code>for</code> : <b>6 lignes au maximum</b>.</p>",
         "avancer()\n", "Deux lignes droites : 5 cases, puis 3 cases après le virage. Une boucle par ligne droite.", "for.simple", lignes=6),
 "z2": Z("Les marches", t_z2, "<p>Monte les 4 marches et ramasse le cristal de chaque marche. <b>7 lignes au maximum</b>.</p>",
         "", "Écris une seule marche (avancer deux fois, ramasser, gauche, avancer, droite), puis répète-la.", "for.simple", lignes=7),
 "z3": Z("Le sas", t_porte(lambda n: n + 10), "<p>Le code du sas est le nombre de la balise <b>plus 10</b>. Lis la balise, avance d'une case, transmets le code, puis passe le sas jusqu'à la case verte.</p>",
         "n = lire_balise()\n", "transmettre(n + 10) : le calcul peut se faire dans les parenthèses.", "variables.calculs", hasard=True),
 "z4": Z("Les deux carrefours", t_z4, "<p>Il y a deux carrefours, chacun 2 cases plus loin que le précédent. Au carrefour, si la balise vaut <code>0</code>, il faut tourner à gauche, sinon à droite. Après le deuxième carrefour, encore 2 cases.</p>",
         "avancer()\navancer()\n", "À chaque carrefour : lire la balise, puis if n == 0: gauche() else: droite().", "si.deux", hasard=True),
 "z5": Z("Jusqu'au bout", t_z5, "<p>Deux couloirs de longueur inconnue. Au bout du premier, ramasse le cristal et tourne à droite. Va ensuite au bout du deuxième.</p>",
         "", "while not obstacle_devant(): avancer(), une boucle pour chaque couloir.", "while.tantque", hasard=True),
 "z6": Z("Le compteur de pas", t_couloir_porte, "<p>Avance jusqu'au sas en comptant tes pas. Le code du sas est le nombre de cases parcourues. Transmets-le, puis va sur la case verte, 2 cases plus loin.</p>",
         "pas = 0\n", "Dans la boucle while : avancer(), puis pas = pas + 1.", "while.compter", hasard=True),
})
TDS.insert(0, dict(num=0, titre="Synthèse de Py-Rates", but="Revoir les boucles, les variables et les conditions de Py-Rates.",
      debut="Mission Ares, la veille du départ. Le rover est au simulateur du centre de contrôle et votre équipe passe l'examen de pilotage : tout ce que vous avez appris dans Py-Rates, en six épreuves.",
      fin="Examen réussi : le rover est prêt pour Mars. Cette nuit pourtant, une silhouette se glisse dans le centre de contrôle désert…",
      exos=[("z1", 3, 6), ("z2", 3, 7), ("z3", 3, 7), ("z4", 4, 9), ("z5", 3, 8), ("z6", 4, 10)]))

# ---------- Journal de bord (histoire) ----------
JOURNAL = {
 "b1": "Sol 1. Le rover Ares vient de se poser dans le cratère Jezero. À la radio, une voix calme, presque amusée : « Bienvenue sur Mars. Je suis MISTA D. RICE. Les cristaux de cette planète seront à moi avant d'être à vous. » Premier essai des moteurs.",
 "b2": "Sol 2. La base est derrière un rocher. Il faut apprendre à tourner.",
 "b3": "Sol 3. Les capteurs repèrent un cristal de glace. La base veut un échantillon.",
 "b4": "Sol 4. Le chemin longe une falaise.",
 "b5": "Sol 5. Le terrain monte en escalier vers le bord du cratère. Au loin, un rover noir et or file vers le nord : celui de MISTA D. RICE.",
 "f1": "Sol 8. Plaine d'Utopia : une longue ligne droite. Le centre de contrôle demande un programme court.",
 "f2": "Sol 9. Un filon de cristaux, un sur chaque case.",
 "f3": "Sol 10. Quatre cristaux aux coins d'un ancien bassin.",
 "f4": "Sol 11. Une grande pente en marches.",
 "f5": "Sol 12. Des rochers en créneaux, un cristal sur chacun.",
 "f6": "Sol 13. Le chemin s'enroule autour d'une butte. Gravé dans la roche : « Joli travail. Mais j'ai trois jours d'avance. M. D. R. »",
 "v1": "Sol 15. Mont Gale. MISTA D. RICE a verrouillé les sas de la zone, avec des codes écrits sur des balises. Il aime les énigmes.",
 "v2": "Sol 16. Nouveau sas, nouveau calcul.",
 "v3": "Sol 17. Ce sas utilise deux balises.",
 "v4": "Sol 18. Le relevé radar donne la longueur du couloir.",
 "v5": "Sol 19. Trois tronçons, une porte au bout.",
 "s1": "Sol 22. Valles Marineris. MISTA D. RICE est passé avant vous et a dispersé les cristaux : ils ne sont jamais au même endroit.",
 "s2": "Sol 23. Un chemin en U au fond du canyon.",
 "s3": "Sol 24. Un carrefour. La balise indique la bonne route.",
 "s4": "Sol 25. Trois routes possibles.",
 "w1": "Sol 28. Bassin d'Hellas. Une tempête se lève, et MISTA D. RICE en profite pour brouiller votre radar : on ne connaît plus les distances.",
 "w2": "Sol 29. Deux couloirs dans la poussière.",
 "w3": "Sol 30. Le sas demande la distance parcourue.",
 "w4": "Sol 31. Cristaux éparpillés par le vent.",
 "w5": "Sol 32. Le sas veut savoir combien de cristaux le rover transporte.",
 "x1": "Sol 35. Cap sur Olympus Mons, où MISTA D. RICE a installé sa base. La batterie a souffert de la tempête.",
 "x2": "Sol 36. Une piste équipée de panneaux solaires.",
 "x3": "Sol 37. Un tourbillon de poussière balaie le chemin.",
 "x4": "Sol 38. Le vent se lève : trois tourbillons.",
 "x5": "Sol 39. Une crevasse. Un ancien levier commande un pont.",
 "x6": "Sol 40. Trois crevasses de suite.",
 "x7": "Sol 41. Le face-à-face. MISTA D. RICE attend au sommet d'Olympus Mons, derrière sa porte. « Montrez-moi ce que vous savez faire. » Tout ce que vous avez appris, dans un seul programme.",
 # TD 0 : examen au simulateur, la veille du départ
 "z1": "TD 0 · Simulateur. Première épreuve : un trajet propre, avec des boucles plutôt que dix fois la même ligne.",
 "z2": "TD 0 · Le simulateur affiche un escalier de roche. Un même mouvement, répété.",
 "z3": "TD 0 · Un sas d'entraînement. Le code se calcule à partir de la balise.",
 "z4": "TD 0 · Deux carrefours. Les balises indiquent la route, et elles changent à chaque essai.",
 "z5": "TD 0 · Le radar est coupé : personne ne connaît la longueur des couloirs.",
 "z6": "TD 0 · Dernière épreuve : le sas demande la distance parcourue.",
 # TD 1 : l'équipe au sol écrit les premières routines du rover
 "r1": "TD 1 · Centre de contrôle. MISTA D. RICE a tout effacé, mais le rover comprend toujours les boucles. Premier ordre : un trajet propre, sans recopier dix fois la même ligne.",
 "r2": "TD 1 · Un escalier de roche, un cristal sur chaque marche. Plutôt que de tout dicter au rover, apprenez-lui le mouvement une fois pour toutes : une fonction.",
 "r3": "TD 1 · Des couloirs de longueurs différentes. Une seule fonction, avancer_de(n), et le rover saura tous les parcourir.",
 "r4": "TD 1 · Une spirale autour d'un vieux cratère. Chaque côté est plus court que le précédent : la boucle choisit la longueur.",
 "r5": "TD 1 · Dernier ordre du jour : les balises plantées sur le terrain donnent les longueurs. Le rover lit, puis avance.",
 # TD 2 : semaine Mars en ville, puis retour aux commandes
 "m1": "TD 2 · Semaine « Mars » en ville. Le cinéma passe le film de la mission et sa caisse a été piratée : il lui faut une fonction qui calcule le prix.",
 "m2": "TD 2 · Au musée des sciences, l'expo Mars attire du monde. Le prix du billet dépend de l'âge du visiteur.",
 "r6": "TD 2 · Retour aux commandes. MISTA D. RICE a changé les codes des sas de Mont Gale : c'est le rover qui doit les calculer.",
 "r7": "TD 2 · Les balises ont disparu, sans doute un coup de MISTA D. RICE. Le rover doit mesurer les couloirs tout seul et rendre la mesure.",
 "r8": "TD 2 · Dernière mission : la grande récolte. Combien de cristaux le rover rapporte-t-il à la base ?",
 # TD 3 : le service météo choisit où installer une station
 "d0": "TD 3 · Le service météo de la mission cherche une ville pour sa station d'essai sur Terre. Son fichier de villes vient d'arriver : on regarde d'abord la première ligne.",
 "d1": "TD 3 · Premier chiffre demandé par le service météo : combien de villes compte le fichier ?",
 "d2": "TD 3 · La station doit être près d'une grande ville. Il faut filtrer le fichier, et vite : MISTA D. RICE a déjà repéré un terrain.",
 "d3": "TD 3 · Le service fait ses comptes région par région : combien d'habitants au total ?",
 "d4": "TD 3 · Les essais demandent un climat dans la moyenne. Quelle est la température moyenne ?",
 "d5": "TD 3 · Dernière question avant de choisir : où fait-il le plus chaud ?",
 # TD 4 : le journal du lycée prépare un numéro spécial
 "i1": "TD 4 · Le journal du lycée prépare un numéro spécial sur la mission. Première retouche : ne garder que le rouge, comme sur les photos de Mars.",
 "i2": "TD 4 · Pour la couverture, le graphiste veut un effet négatif.",
 "i3": "TD 4 · Les pages intérieures sont imprimées en noir et blanc : il faut une version en niveaux de gris.",
 "i5": "TD 4 · Une photo est trop sombre. On l'éclaircit, sans jamais dépasser 255.",
 "i4": "TD 4 · MISTA D. RICE a barbouillé le tampon du club d'astronomie. On le refait : du noir et du blanc, rien d'autre.",
 "i6": "TD 4 · L'affiche de la soirée de lancement : seulement trois couleurs, très contrastées.",
 "i7": "TD 4 · Avant d'imprimer, l'imprimeur veut savoir combien de pixels sont sombres : ce sont eux qui usent l'encre.",
}
for k, v in JOURNAL.items():
    EXOS[k]["histoire"] = v
# fin de la campagne, affichée quand la dernière mission est réussie
EXOS["x7"]["fin"] = ("MISTA D. RICE regarde le rover franchir sa porte, puis sourit. « Bien joué. Vous programmez mieux que je ne le pensais. » "
                     "Il vous tend la main. La mission Ares est accomplie, et vous avez gagné le respect de votre plus grand rival.")

ZONES = [
 ("Cratère Jezero", "Instructions", ["b1", "b2", "b3", "b4", "b5"]),
 ("Plaine d'Utopia", "Boucle for", ["f1", "f2", "f3", "f4", "f5", "f6"]),
 ("Mont Gale", "Variables", ["v1", "v2", "v3", "v4", "v5"]),
 ("Valles Marineris", "Conditions if", ["s1", "s2", "s3", "s4"]),
 ("Bassin d'Hellas", "Boucle while", ["w1", "w2", "w3", "w4", "w5"]),
 ("Olympus Mons", "Tout mélangé", ["x1", "x2", "x3", "x4", "x5", "x6", "x7"]),
]

CHAPITRES = [
 ("Premiers pas", "Instructions dans l'ordre, print.", ["b1", "b2", "b3", "b4", "b5", "p1", "p2", "p3"]),
 ("Variables", "Variables, input, calculs.", ["v1", "v2", "v3", "p4", "p5", "p6", "p7"]),
 ("Boucle for", "for et range.", ["f1", "f2", "f3", "f4", "p8", "p9", "p10", "p11", "v4", "f5", "p12", "v5", "f6"]),
 ("Conditions", "if, else, elif.", ["s1", "p13", "p14", "s2", "p15", "s3", "p16", "s4", "p17"]),
 ("Boucle while", "while.", ["w1", "w2", "p18", "w3", "p19", "p20", "w4", "p21", "w5"]),
 ("Fonctions", "def, paramètres, return.", ["e7", "e1", "e2", "e3", "e4", "e5", "e6"]),
 ("Expédition", "Batterie, tourbillons, ponts.", ["x1", "x2", "x3", "x4", "x5", "x6", "x7"]),
 ("Défis", "Plus difficile.", ["p22", "p23"]),
]
ENTRAINEMENT = [i for _, _, ids in CHAPITRES for i in ids]

# ---------- Correction des problèmes ----------
def normaliser(ligne):
    s = unicodedata.normalize("NFKD", str(ligne)).encode("ascii", "ignore").decode()
    s = " ".join(s.lower().split()).rstrip(" .!")
    return s

def meme_ligne(a, b):
    if normaliser(a) == normaliser(b):
        return True
    if "." not in str(a) + str(b):
        return False
    try:
        return abs(float(a) - float(b)) < 1e-6
    except ValueError:
        return False

class FinDonnees(Exception):
    pass

def probleme(niv, code):
    essais, erreur, titre, aides, sortie_ex = [], None, None, [], ""
    arbre = None
    try:
        objet = compile(code, "<eleve>", "exec")
        arbre = ast.parse(code, "<eleve>")
    except SyntaxError as e:
        return dict(essais=[], sortie="", image=None, entete=["Entrée", "Attendu", "Obtenu"], **echec_ecriture(code, e))
    refus = interdits(arbre)
    if refus:
        return dict(essais=[], sortie="", image=None, erreur=refus, titre=refus, aides=[])
    obtenus = []
    for k, (entree, attendu) in enumerate(niv["tests"]):
        file = list(entree)
        def lire(question=""):
            if not file:
                raise FinDonnees()
            return file.pop(0)
        env = {"__name__": "__main__", "input": lire}
        sortie = io.StringIO()
        try:
            with contextlib.redirect_stdout(sortie):
                exec(objet, env)
        except FinDonnees:
            d = diag(code, None, "Ton programme lit plus de données qu'il n'y en a.",
                     "Ici, l'entrée contient %d ligne(s) : compte tes input()." % len(entree))
            return dict(essais=essais, sortie=sortie.getvalue()[:3000], image=None, entete=["Entrée", "Attendu", "Obtenu"],
                        erreur=phrase(d), titre="Le programme demande une donnée de trop.", aides=[d])
        except Exception as e:
            d = diag_execution(code, e, env, Echec)
            a = conseils_input(code, arbre, niv, e) + [d]
            return dict(essais=essais, sortie=sortie.getvalue()[:3000], image=None, entete=["Entrée", "Attendu", "Obtenu"],
                        erreur=phrase(d), titre=ARRET + (" (entrée : %s)" % " / ".join(entree) if entree else ""), aides=a[:2])
        texte = sortie.getvalue()
        if k == 0:
            sortie_ex = texte
        lignes = [l for l in texte.split("\n") if l.strip()]
        ok = len(lignes) == len(attendu) and all(meme_ligne(a, b) for a, b in zip(lignes, attendu))
        obtenus.append(lignes)
        essais.append([" / ".join(entree) or "(aucune)", "\n".join(attendu), "\n".join(lignes) or "(rien)", ok])
    rates = [e for e in essais if not e[3]]
    if rates:
        erreur = titre = "%d test(s) sur %d ne donnent pas la bonne sortie (voir le tableau)." % (len(rates), len(essais))
        aides = conseils_sortie(code, arbre, niv, obtenus)
        if aides:
            erreur += " " + phrase(aides[0])
    return {"erreur": erreur, "titre": titre, "aides": aides[:2], "essais": essais, "sortie": sortie_ex[:3000], "image": None,
            "entete": ["Entrée", "Attendu", "Obtenu"]}

def appels_input(arbre):
    return [x for x in ast.walk(arbre) if isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id == "input"]

def input_nu(arbre):
    """Les input() qui ne sont pas dans int() ou float()."""
    proteges = set()
    for x in ast.walk(arbre):
        if isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id in ("int", "float"):
            for a in x.args:
                proteges.add(id(a))
    return [x for x in appels_input(arbre) if id(x) not in proteges]

def donnees_nombres(niv):
    return all(re.fullmatch(r"-?\d+(\.\d+)?", v) for e, _ in niv["tests"] for v in e) and any(e for e, _ in niv["tests"])

def conseils_input(code, arbre, niv, e):
    if isinstance(e, TypeError) and donnees_nombres(niv) and input_nu(arbre):
        x = input_nu(arbre)[0]
        return [diag(code, x.lineno, "input() donne toujours du texte, même si on tape un nombre.", "Pour obtenir un nombre, entoure-le de int( ).",
                     code.split("\n")[x.lineno - 1].replace("input()", "int(input())", 1))]
    return []

def conseils_sortie(code, arbre, niv, obtenus):
    lignes = code.split("\n")
    if all(not o for o in obtenus):
        return [diag(code, None, "Ton programme n'affiche rien.", "La réponse doit être affichée avec print(...).", "print(resultat)", True)]
    entrees = [e for e, _ in niv["tests"]]
    if entrees[0] and not appels_input(arbre):
        return [diag(code, None, "Ton programme ne lit pas les données.", "Les valeurs changent d'un test à l'autre : lis-les avec input() au lieu de les écrire dans le programme.", "n = int(input())", True)]
    if len(obtenus) > 1 and all(o == obtenus[0] for o in obtenus) and len({tuple(a) for _, a in niv["tests"]}) > 1:
        return [diag(code, None, "Ton programme affiche toujours la même chose, quelles que soient les données.", "Vérifie que tu utilises bien les variables lues avec input(), et non des nombres écrits à la main.")]
    if donnees_nombres(niv) and input_nu(arbre):
        x = input_nu(arbre)[0]
        return [diag(code, x.lineno, "input() donne du texte : \"5\" + \"5\" fait \"55\", pas 10.", "Pour un nombre, écris int(input()).", lignes[x.lineno - 1].replace("input()", "int(input())", 1))]
    for (e, attendu), o in zip(niv["tests"], obtenus):
        if len(o) == len(attendu) + 0 and o and len(attendu) == 1 and normaliser(attendu[0]) in normaliser(o[0]) and not meme_ligne(o[0], attendu[0]):
            return [diag(code, None, "Il y a du texte en trop autour de ta réponse.", "Affiche exactement ce que demande la sortie, sans phrase autour.", "print(resultat)")]
        if len(o) > len(attendu) and len(attendu) == 1:
            return [diag(code, None, "Ton programme affiche %d lignes au lieu d'une seule." % len(o), "Un print placé dans une boucle s'exécute à chaque tour : place-le après la boucle, sans décalage.")]
        if len(o) < len(attendu) and len(o) == 1 and len(attendu) > 1:
            return [diag(code, None, "Ton programme affiche une seule ligne au lieu de %d." % len(attendu), "Pour afficher à chaque tour, le print doit être dans la boucle (décalé).")]
    r = remarques(code, ["print", "input", "int", "float"])[:1]
    if r:
        return r
    ok = [meme_ligne_liste(o, a) for o, (_, a) in zip(obtenus, niv["tests"])]
    comparaisons = [x for x in ast.walk(arbre) if isinstance(x, ast.Compare) and any(isinstance(op, (ast.Lt, ast.LtE, ast.Gt, ast.GtE)) for op in x.ops)]
    if any(ok) and comparaisons:
        c = comparaisons[0]
        return [diag(code, c.lineno, "Certains tests réussissent, d'autres non : regarde l'entrée du test raté.",
                     "C'est souvent un cas limite (la valeur exacte de l'énoncé). Vérifie s'il faut < ou <=, > ou >=.")]
    return []

def meme_ligne_liste(o, a):
    return len(o) == len(a) and all(meme_ligne(x, y) for x, y in zip(o, a))

# ---------- Fonctions utiles : déduites des données de l'exercice, jamais de la solution affichée ----------
# (id, étiquette, texte inséré : ¦ marque la place du curseur, explication)
OUTILS = [
 ("avancer", "avancer()", "avancer()", "Avance d'une case."),
 ("gauche", "gauche()", "gauche()", "Tourne d'un quart de tour à gauche, sans changer de case."),
 ("droite", "droite()", "droite()", "Tourne d'un quart de tour à droite, sans changer de case."),
 ("ramasser", "ramasser()", "ramasser()", "Ramasse le cristal de la case."),
 ("cristal_ici", "cristal_ici()", "cristal_ici()", "True s'il y a un cristal sous le robot, sinon False."),
 ("obstacle_devant", "obstacle_devant()", "obstacle_devant()", "True si le robot ne peut pas avancer : rocher, porte ou tourbillon."),
 ("lire_balise", "lire_balise()", "lire_balise()", "Donne le nombre écrit sur la balise sous le robot."),
 ("transmettre", "transmettre(code)", "transmettre(¦)", "Envoie un nombre à la porte : si c'est le bon code, elle s'ouvre."),
 ("energie", "energie()", "energie()", "Donne le nombre de cases que la batterie permet encore."),
 ("recharger", "recharger()", "recharger()", "Recharge la batterie, seulement sur un panneau solaire."),
 ("attendre", "attendre()", "attendre()", "Le robot reste sur place un instant."),
 ("activer", "activer()", "activer()", "Actionne le levier sous le robot : le pont se déploie."),
 ("print", "print()", "print(¦)", "Affiche une ligne. Plusieurs valeurs séparées par des virgules s'affichent avec un espace."),
 ("input", "input()", "input()", "Lit la ligne de données suivante. Elle arrive toujours sous forme de texte."),
 ("int", "int()", "int(¦)", "Transforme un texte en nombre entier : int(input())."),
 ("float", "float()", "float(¦)", "Transforme un texte en nombre à virgule."),
 ("str", "str()", "str(¦)", "Transforme un nombre en texte, pour le coller à un autre texte avec +."),
 ("range", "range()", "range(¦)", "range(n) donne 0, 1, …, n - 1. range(a, b) va de a à b - 1."),
 ("len", "len()", "len(¦)", "Nombre d'éléments d'une liste : len([4, 7, 1]) vaut 3."),
 ("min", "min()", "min(¦)", "La plus petite des valeurs : min(300, 255) vaut 255."),
 ("max", "max()", "max(¦)", "La plus grande des valeurs : max(3, 8) vaut 8."),
 ("abs", "abs()", "abs(¦)", "Valeur absolue : abs(-4) vaut 4."),
 ("//", "//", " // ", "Division entière : 17 // 5 vaut 3."),
 ("%", "%", " % ", "Reste de la division : 17 % 5 vaut 2."),
 ("append", ".append()", ".append(¦)", "liste.append(x) ajoute x à la fin de la liste."),
 ("return", "return", "return ", "Renvoie le résultat et termine la fonction."),
]
APPELS = {o[0] for o in OUTILS if o[1].endswith(")")}

def outils_code(code):
    """Ce qu'utilise un programme (sert pour les problèmes, et pour vérifier les autres avec les corrigés)."""
    s = set()
    for x in ast.walk(ast.parse(code)):
        if isinstance(x, ast.Call) and isinstance(x.func, ast.Name):
            s.add(x.func.id)
        elif isinstance(x, ast.Call) and isinstance(x.func, ast.Attribute) and x.func.attr == "append":
            s.add("append")
        elif isinstance(x, ast.BinOp) and isinstance(x.op, (ast.FloorDiv, ast.Mod)):
            s.add("//" if isinstance(x.op, ast.FloorDiv) else "%")
        elif isinstance(x, ast.Return):
            s.add("return")
        elif isinstance(x, ast.Subscript) and isinstance(x.slice, ast.Constant):
            v = x.slice.value
            s.add("[%d]" % v if isinstance(v, int) else '["%s"]' % v)
    return s

def sans_accent(t):
    return unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()

def outils_robot(n):
    plans = [n["gen"](random.Random(g)) for g in range(12 if n.get("hasard") else 1)]
    varie = lambda f: len({f(p) for p in plans}) > 1
    tout = lambda f: any(f(p) for p in plans)
    longueur_inconnue = varie(lambda p: frozenset(p.sol)) and not tout(lambda p: p.balises)
    s = {"avancer"} | set().union(*(p.virages for p in plans))
    regles = {"ramasser": tout(lambda p: p.cristaux),
              "cristal_ici": varie(lambda p: len(p.cristaux)),  # nombre de cristaux imprévisible
              "obstacle_devant": tout(lambda p: p.devils) or longueur_inconnue,
              "lire_balise": tout(lambda p: p.balises),
              "transmettre": tout(lambda p: p.portes),
              "recharger": tout(lambda p: p.pads),
              "energie": tout(lambda p: p.pads) and varie(lambda p: frozenset(p.sol)),
              "attendre": tout(lambda p: p.devils),
              "activer": tout(lambda p: p.leviers),
              "return": any(r for _, r in n["defs"].values())}
    return s | {k for k, v in regles.items() if v}

def outils_texte(n):
    """Fonctions et images : ce que citent la consigne (sans l'introduction), l'aide et le programme de départ."""
    consigne = re.sub(r"^<p>.*?</p>", "", n["consigne"], count=1)
    t = html.unescape(re.sub(r"<[^>]+>", " ", consigne + " " + n["aide"] + " " + n["depart"][len(n.get("pre", "")):]))
    s = {"return"} | set(re.findall(r"\b(len|min|max|range|int|str|abs|float)\(", t))
    s |= {k for k, motif in [("//", r"//"), ("%", r"\w\s*%\s*\w"), ("append", r"\.append\(")] if re.search(motif, t)}
    s |= {"[%s]" % m for m in re.findall(r"\b\w+\[(\d+)\]", t)}
    cles = {k for args, _ in n["essais"] for a in args if isinstance(a, list) for l in a if isinstance(l, dict) for k in l}
    mots = {m.rstrip("s") for m in re.findall(r"[a-z_]+", sans_accent(consigne + " " + n["aide"]))}
    s |= {'["%s"]' % k for k in cles if k in mots or '["%s"]' % k in t}
    return s

def outils_de(ident):
    n = EXOS[ident]
    if n["type"] == "robot":
        s = outils_robot(n)
    elif n["type"] == "probleme":
        s = outils_code(n["solution"]) & APPELS | outils_code(n["solution"]) & {"//", "%"}
    else:
        s = outils_texte(n)
    l = [[e, i, x] for k, e, i, x in OUTILS if k in s and k != "return"]
    for nom, (nb, _) in n.get("defs", {}).items():
        l.append([en_tete(n, nom, nb)[4:-1], nom + ("(¦)" if nb else "()"), "Ta fonction : l'appeler la fait travailler."])
    l += [[k, k, "Élément numéro %s d'une liste, par exemple table%s (on compte à partir de 0)." % (k[1:-1], k)] for k in sorted(s) if k[1:-1].isdigit()]
    l += [[k, k, "Lit la case « %s » d'une ligne du tableau, par exemple ville%s." % (k[2:-2], k)] for k in sorted(s) if k.startswith('["')]
    if "return" in s:
        l.append(["return", "return ", OUTILS[-1][3]])
    return l

# ---------- Catalogue et fiche ----------
def catalogue():
    t = lambda i: {"id": i, "titre": EXOS[i]["titre"], "type": EXOS[i]["type"]}
    return json.dumps({"tds": [dict(num=d["num"], titre=d["titre"], but=d["but"], debut=d["debut"], fin=d["fin"], exos=[dict(t(i), points=p, minutes=m) for i, p, m in d["exos"]]) for d in TDS],
                       "entrainement": [t(i) for i in ENTRAINEMENT],
                       "chapitres": [dict(titre=a, but=b, exos=[t(i) for i in ids]) for a, b, ids in CHAPITRES],
                       "zones": [dict(titre=a, notion=n, exos=[t(i) for i in ids]) for a, n, ids in ZONES]})

def fiche(ident, graine):
    n = EXOS[ident]
    d = {k: n.get(k) for k in ("type", "titre", "consigne", "depart", "lignes", "aide", "solution", "memo", "histoire", "fin")}
    if n.get("solution") and n["type"] == "robot":
        d["objectif"] = nb_lignes(n["solution"])
    d["outils"] = outils_de(ident)
    if n["type"] == "robot":
        d["monde"] = Monde(n["gen"](random.Random(graine))).depart
    if n["type"] == "image":
        L_, H, img = scene(); d["scene"] = {"l": L_, "h": H, "pixels": img}
    return json.dumps(d)
