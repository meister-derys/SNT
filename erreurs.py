# Messages d'erreur qui guident la correction : où, quoi, comment, et la bonne écriture.
import ast, builtins, difflib, keyword, re, traceback

MOTS = ["def", "return", "for", "while", "if", "elif", "else", "in", "range", "print", "and", "or", "not"]
FRANCAIS = {"si": "if", "sinon": "else", "sinonsi": "elif", "pour": "for", "tantque": "while",
            "retourner": "return", "retourne": "return", "renvoyer": "return", "renvoie": "return",
            "fonction": "def", "function": "def", "define": "def", "definir": "def", "définir": "def", "déf": "def"}
USUELS = ["print", "range", "len", "str", "int", "float", "list", "min", "max", "sum", "abs", "round", "True", "False", "None"]


def diag(code, ligne, quoi, comment, exemple=None, ajout=False):
    """ajout : l'exemple est une ligne à ajouter, pas une version corrigée de la ligne fautive."""
    lignes = code.split("\n")
    extrait = lignes[ligne - 1] if ligne and 0 < ligne <= len(lignes) else None
    return {"ligne": ligne if extrait is not None else None, "code": extrait, "quoi": quoi, "comment": comment, "exemple": exemple, "ajout": ajout}


def phrase(d):
    return ("Ligne %d : " % d["ligne"] if d["ligne"] else "") + d["quoi"] + " " + d["comment"]


def nettoyee(ligne):
    """La ligne sans son commentaire et avec les textes entre guillemets vidés."""
    s, q, res = ligne, None, ""
    for c in s:
        if q:
            if c == q:
                q = None
                res += c
            continue
        if c in "\"'":
            q = c
        elif c == "#":
            break
        res += c
    return res.rstrip()


def retrait(ligne):
    return len(ligne) - len(ligne.lstrip(" "))


def precedente(lignes, i):
    """Indice (à partir de 0) de la ligne de programme qui précède l'indice i."""
    for k in range(min(i, len(lignes)) - 1, -1, -1):
        if nettoyee(lignes[k]).strip():
            return k
    return None


# ---------- Lignes mal écrites ----------
def entete_def(code, n, brut, s):
    ind = " " * retrait(brut)
    reste = s.strip()[3:]
    if reste and reste[0] not in " (":
        return diag(code, n, "Il manque un espace après def.", "Laisse un espace entre def et le nom de la fonction.", ind + "def " + reste.strip())
    reste = reste.strip()
    avant, ouvre, apres = reste.partition("(")
    if not ouvre:
        avant = avant.rstrip(":; ").strip()
        if "," in avant:
            mots = [p for p in re.split(r"[,\s]+", avant) if p]
            return diag(code, n, "Il manque les parenthèses autour des paramètres.", "Les paramètres s'écrivent entre ( ), séparés par des virgules.",
                        "%sdef %s(%s):" % (ind, mots[0], ", ".join(mots[1:])))
    nom = avant.strip()
    propre = re.sub(r"[^\w]+", "_", nom).strip("_") or "ma_fonction"
    if propre[0].isdigit():
        propre = "f_" + propre
    if "(" in s and ")" in s:
        dedans = apres.rsplit(")", 1)[0] if ")" in apres else apres
    else:
        dedans = apres.rstrip(":) ")
    params = [p for p in re.split(r"[,;\s]+", dedans.strip()) if p]
    bons = [p if re.fullmatch(r"[^\W\d]\w*(=.+)?", p) else "abcdefgh"[k % 8] for k, p in enumerate(params)]
    modele = "%sdef %s(%s):" % (ind, propre, ", ".join(bons))
    if not nom:
        return diag(code, n, "Ta fonction n'a pas de nom.", "Écris le nom juste après def, puis les parenthèses et les deux-points.", modele)
    if nom[0].isdigit():
        return diag(code, n, "Un nom de fonction ne commence pas par un chiffre.", "Commence le nom par une lettre.", modele)
    if re.search(r"\s", nom):
        return diag(code, n, "Il y a un espace dans le nom de la fonction.", "Un nom s'écrit en un seul mot : remplace l'espace par _.", modele)
    if not re.fullmatch(r"\w+", nom):
        return diag(code, n, "Le nom « %s » contient un caractère interdit." % nom, "Un nom ne contient que des lettres, des chiffres et _.", modele)
    if not ouvre:
        return diag(code, n, "Il manque les parenthèses après le nom de la fonction.", "Elles sont obligatoires, même sans paramètre.", modele)
    if ")" not in apres:
        return diag(code, n, "La parenthèse des paramètres n'est pas fermée.", "Ajoute ) avant les deux-points.", modele)
    brutes = [p.strip() for p in dedans.split(",") if p.strip()]
    for p in brutes:
        base = p.split("=")[0].strip()
        if re.fullmatch(r"-?[\d.]+|[\"'].*[\"']", base):
            return diag(code, n, "Dans la ligne def, on n'écrit pas de valeur (%s)." % base,
                        "Écris des noms de paramètres. Les valeurs se donnent quand on appelle la fonction : %s(%s)." % (propre, base), modele)
        if re.search(r"\s", base):
            return diag(code, n, "Il manque une virgule entre les paramètres.", "Sépare les paramètres par des virgules.", modele)
    queue = apres.rsplit(")", 1)[1].strip()
    if queue == "" or (queue[0] != ":" and not queue.startswith("->")):
        return diag(code, n, "Il manque les deux-points à la fin de la ligne def.", "Une ligne def se termine toujours par « : ».", modele)
    return None


def ligne_fautive(code, i):
    lignes = code.split("\n")
    if i is None or not 0 <= i < len(lignes):
        return None
    brut = lignes[i]
    s = nettoyee(brut)
    t = s.strip()
    if not t:
        return None
    n, ind = i + 1, " " * retrait(brut)
    m = re.match(r"([^\W\d]+)", t)
    mot = m.group(1) if m else ""
    reste = t[len(mot):]

    if mot and mot != mot.lower() and mot.lower() in MOTS and not keyword.iskeyword(mot):
        return diag(code, n, "Python distingue les majuscules : « %s » n'est pas reconnu." % mot,
                    "Écris %s en minuscules." % mot.lower(), ind + mot.lower() + brut.strip()[len(mot):])
    if t.lower().startswith("tant que"):
        return diag(code, n, "Python ne parle pas français ici.", "« tant que » s'écrit while.", ind + "while" + brut.strip()[8:])
    if mot.lower() in FRANCAIS:
        bon = FRANCAIS[mot.lower()]
        return diag(code, n, "« %s » n'est pas un mot de Python." % mot, "Écris %s à la place." % bon, ind + bon + brut.strip()[len(mot):])
    if mot and not keyword.iskeyword(mot) and re.match(r"\s+[^\W\d]\w*\s*\(.*\)\s*:$", reste):
        return diag(code, n, "Pour créer une fonction, le mot-clé est def.", "Remplace « %s » par def." % mot, ind + "def" + reste)
    if mot and not keyword.iskeyword(mot) and mot not in USUELS and re.match(r"\s+[^=\s(.\[]", reste):
        proche = difflib.get_close_matches(mot, ["def", "return", "for", "while", "if", "elif", "else"], 1, 0.6)
        if proche:
            return diag(code, n, "« %s » ressemble à une faute de frappe." % mot, "Tu voulais sans doute écrire %s." % proche[0], ind + proche[0] + brut.strip()[len(mot):])

    if t.startswith("def") and (mot == "def" or re.match(r"def\w*\s*\(", t) or re.match(r"def\w+\s*\(.*:$", t)):
        return entete_def(code, n, brut, s)

    texte = brut.strip()
    sans_deux_points = texte.split("#")[0].rstrip().rstrip(";.")
    ouvertes = s.count("(") - s.count(")")

    if mot == "for":
        r = re.match(r"for\s+(\w+)\s+(?:in\s+)?range\s*[\[ ]?\s*([^():\[\]]+?)\s*[\]]?\s*:?$", t)
        seul = re.match(r"for\s+(\w+)\s+(\w+)\s*:?$", t)
        if " in " not in t and seul and seul.group(2) != "range":
            return diag(code, n, "Dans une boucle for, il manque le mot in.", "La forme est : for variable in liste:", "%sfor %s in %s:" % (ind, seul.group(1), seul.group(2)))
        if " in " not in t:
            return diag(code, n, "Dans une boucle for, il manque le mot in.", "La forme est : for variable in range(nombre):",
                        ind + ("for %s in range(%s):" % (r.group(1), r.group(2)) if r else "for i in range(5):"))
        if re.search(r"\brange\b(?!\s*\()", t) or "range[" in t:
            return diag(code, n, "range doit être suivi de parenthèses.", "Mets le nombre de tours entre ( ).",
                        ind + ("for %s in range(%s):" % (r.group(1), r.group(2)) if r else "for i in range(5):"))
        if ouvertes == 0 and not t.endswith(":"):
            return diag(code, n, "Il manque les deux-points à la fin de la boucle.", "Une ligne for se termine par « : ».", ind + sans_deux_points + ":")

    if mot == "else":
        if re.match(r"else\s+if\b", t):
            return diag(code, n, "En Python, « else if » s'écrit en un seul mot.", "Utilise elif.", ind + re.sub(r"^else\s+if", "elif", texte))
        cond = t[4:].strip().rstrip(":").strip()
        if cond and not t[4:].strip().startswith(":"):
            return diag(code, n, "else ne prend pas de condition.", "Pour tester une autre condition, utilise elif. Sinon, écris seulement else:",
                        "%selif %s:\n%selse:" % (ind, cond.strip("()"), ind))
        if not t.endswith(":") and ":" not in t:
            return diag(code, n, "Il manque les deux-points après else.", "Écris else:", ind + "else:")

    if mot in ("if", "elif", "while"):
        cond = re.sub(r"^(if|elif|while)", "", texte.split("#")[0]).strip().rstrip(":").strip()
        for faux, bon in (("=>", ">="), ("=<", "<="), ("<>", "!=")):
            if faux in s:
                return diag(code, n, "« %s » n'existe pas." % faux, "Écris %s." % bon, ind + sans_deux_points.replace(faux, bon).rstrip(":") + ":")
        if re.search(r"(?<![=<>!:+\-*/])=(?!=)", s) and ouvertes == 0:
            nouveau = re.sub(r"(?<![=<>!:+\-*/])=(?!=)", "==", cond)
            return diag(code, n, "Un seul signe = sert à donner une valeur.", "Pour comparer deux valeurs, écris ==.", "%s%s %s:" % (ind, mot, nouveau))
        if re.search(r"\bthen\b", t):
            return diag(code, n, "Le mot then n'existe pas en Python.", "La condition se termine simplement par « : ».", "%s%s %s:" % (ind, mot, re.sub(r"\s*\bthen\b", "", cond)))
        if ouvertes == 0 and ":" not in t:
            return diag(code, n, "Il manque les deux-points à la fin de la ligne %s." % mot, "Cette ligne se termine par « : ».", "%s%s %s:" % (ind, mot, cond))

    if re.search(r"[\w\])]\s*(\+\+|--)\s*$", s):
        v = re.match(r"\s*(\w+)", s)
        v = v.group(1) if v else "n"
        signe = "+" if "++" in s else "-"
        return diag(code, n, "%s%s n'existe pas en Python." % (signe, signe), "Pour ajouter ou enlever 1, réécris la variable.", "%s%s = %s %s 1" % (ind, v, v, signe))
    for faux, bon in (("×", "*"), ("÷", "/"), ("−", "-"), ("–", "-"), ("—", "-"), ("≤", "<="), ("≥", ">="), ("≠", "!=")):
        if faux in s:
            return diag(code, n, "Python ne connaît pas le symbole « %s »." % faux, "Utilise %s." % bon, brut.replace(faux, bon))
    m = re.search(r"([\w\])]+)\s+[xX]\s+([\w(]+)", s)
    if m and not re.match(r"\s*(for|def)\b", s):
        fixe = brut
        while re.search(r"([\w\])]+)\s+[xX]\s+([\w(]+)", fixe):
            fixe = re.sub(r"([\w\])]+)\s+[xX]\s+([\w(]+)", r"\1 * \2", fixe, 1)
        return diag(code, n, "La lettre x ne veut pas dire « multiplié par ».", "La multiplication s'écrit avec *.", fixe)
    m = re.match(r"(\s*print\()\s*([^\W\d][\w'’]*(?:\s+[^\W\d][\w'’]*)+)\s*\)\s*$", s)
    if m and not any(k in m.group(2).split() for k in ("and", "or", "not", "in", "is", "if", "else")):
        return diag(code, n, "Il manque des guillemets autour du texte.", "Un texte à afficher s'écrit entre guillemets ; sans guillemets, Python cherche des variables.",
                    '%s"%s")' % (m.group(1), m.group(2)))
    m = re.search(r"(?<![\w.])(\d+)([a-df-hik-zA-DF-HIK-Z]\w*|\()", s)
    if m:
        return diag(code, n, "Il manque un signe entre %s et la suite." % m.group(1), "La multiplication s'écrit toujours avec *.",
                    brut.replace(m.group(0), m.group(1) + " * " + m.group(2), 1))
    if re.match(r"\s*return\s*=", s):
        return diag(code, n, "return n'est pas une variable.", "Écris return suivi de la valeur, sans =.", ind + re.sub(r"return\s*=\s*", "return ", texte))
    return None


# ---------- Erreurs d'écriture ----------
def diag_syntaxe(code, e):
    lignes = code.split("\n")
    n = e.lineno or len(lignes)
    n = max(1, min(n, len(lignes)))
    i, msg = n - 1, e.msg or ""
    brut = lignes[i]
    ind = " " * retrait(brut)

    if isinstance(e, TabError):
        return diag(code, n, "Les décalages mélangent des tabulations et des espaces.", "Efface le début de la ligne et utilise le bouton →| .")
    if isinstance(e, IndentationError):
        m = re.search(r"expected an indented block.*?on line (\d+)", msg)
        if m:
            k = int(m.group(1))
            tete = lignes[k - 1]
            base = " " * (retrait(tete) + 4)
            suite = next((l for l in lignes[k:] if nettoyee(l).strip()), None)
            if tete.strip().startswith("def"):
                quoi = "La fonction écrite ligne %d est vide, ou ses lignes ne sont pas décalées." % k
            else:
                quoi = "Après la ligne %d, qui finit par « : », il n'y a aucune ligne décalée." % k
            comment = "Les instructions qui appartiennent à ce bloc commencent 4 espaces plus à droite (bouton →| )."
            if suite is None or retrait(suite) <= retrait(tete):
                if any(l.strip().startswith("#") for l in lignes[k:k + 2]):
                    comment += " Un commentaire (#) ne compte pas comme une instruction."
            corps = suite.strip() if suite is not None and suite.strip() != tete.strip() else "..."
            d = diag(code, k, quoi, comment, "%s\n%s%s" % (tete.rstrip(), base, corps))
            return d
        if "unexpected indent" in msg:
            p = precedente(lignes, i)
            bon = " " * (retrait(lignes[p]) if p is not None else 0)
            return diag(code, n, "Cette ligne est trop décalée vers la droite.",
                        "On ne décale que sous une ligne qui finit par « : ». Aligne-la avec la ligne au-dessus (bouton |← ).", bon + brut.strip())
        p = precedente(lignes, i)
        bon = " " * (retrait(lignes[p]) if p is not None else 0)
        return diag(code, n, "Le décalage de cette ligne (%d espaces) ne correspond à aucun bloc." % retrait(brut),
                    "Aligne-la exactement avec les autres lignes du même bloc : 0, 4, 8 espaces...", bon + brut.strip())

    t = nettoyee(brut).strip()
    entete = re.match(r"(def|for|if|elif|while|else)\b", t, re.I)
    if entete:
        d = ligne_fautive(code, i)
        if d:
            return d
    if "'return' outside function" in msg:
        return diag(code, n, "Ce return n'est pas à l'intérieur d'une fonction.",
                    "return ne s'utilise que dans une fonction : décale la ligne sous le def, au même niveau que les autres lignes de la fonction.",
                    "    " + brut.strip())
    if "never closed" in msg:
        o = re.search(r"'(.)'", msg)
        o = o.group(1) if o else "("
        f = {"(": ")", "[": "]", "{": "}"}.get(o, ")")
        s = brut.split("#")[0].rstrip()
        fixe = (s[:-1].rstrip() + f + ":") if s.endswith(":") else s + f
        if s.endswith(("+", "-", "*", "/", ",", "=", o)):
            fixe = None
        return diag(code, n, "Le signe %s ouvert sur cette ligne n'est jamais fermé." % o, "Chaque %s doit avoir son %s." % (o, f), fixe)
    if "unmatched" in msg or "does not match" in msg:
        fixe, s = None, brut.rstrip()
        for o, f in ("()", "[]"):
            if nettoyee(s).count(f) > nettoyee(s).count(o):
                k = s.rfind(f)
                fixe = s[:k] + s[k + 1:]
                break
        return diag(code, n, "Les parenthèses ou crochets ne vont pas par paires.", "Compte les ( et les ) , les [ et les ] : il doit y en avoir autant, bien emboîtés.", fixe)
    if "unterminated" in msg and "string" in msg:
        q = '"' if brut.count('"') % 2 else "'"
        s = brut.rstrip()
        fixe = (s[:-1] + q + ")") if s.endswith(")") else s + q
        return diag(code, n, "Un texte est ouvert par un guillemet mais jamais fermé.", "Ferme le texte avec le même guillemet : %s" % q, fixe)
    d = ligne_fautive(code, i)
    if d:
        return d
    if "invalid character" in msg:
        return diag(code, n, "Un caractère de cette ligne n'est pas compris par Python.", "Efface-le et retape-le avec le clavier. Les signes autorisés sont + - * / = < > ( ) [ ] : , .")
    if "print" in msg and "parentheses" in msg:
        return diag(code, n, "print a besoin de parenthèses.", "Mets ce que tu veux afficher entre ( ).", "%sprint(%s)" % (ind, brut.strip()[5:].strip()))
    if "'=='" in msg or "cannot assign" in msg:
        return diag(code, n, "Le signe = est mal utilisé.", "À gauche de = on met un nom de variable (resultat = ...). Pour comparer, écris ==.")
    p = precedente(lignes, i)
    if p is not None:
        d = ligne_fautive(code, p)
        if d:
            return d
    if t.startswith(("else", "elif")):
        return diag(code, n, "Ce %s ne suit pas un if." % t[:4], "Il doit être aligné exactement avec son if, juste après les lignes décalées du if.")
    if "comma" in msg:
        return diag(code, n, "Il manque un signe entre deux éléments.", "Cherche une virgule, un signe (+ - * /) ou des guillemets oubliés.")
    if "decimal literal" in msg:
        return diag(code, n, "Un chiffre est collé à des lettres.", "Un nom ne commence pas par un chiffre, et la multiplication s'écrit avec *.")
    return diag(code, n, "Python n'arrive pas à lire cette ligne.",
                "Vérifie, dans l'ordre : les parenthèses par paires, les guillemets par paires, les « : » après def, if, for, while, et les virgules.")


# ---------- Étude du programme ----------
def fonctions_de(arbre):
    return {f.name: f for f in ast.walk(arbre) if isinstance(f, ast.FunctionDef)}


def noms_crees(arbre):
    noms = set()
    for x in ast.walk(arbre):
        if isinstance(x, ast.Name) and isinstance(x.ctx, ast.Store):
            noms.add(x.id)
        elif isinstance(x, ast.FunctionDef):
            noms.add(x.name)
            noms.update(a.arg for a in x.args.args)
    return noms


def a_un_return(f):
    return any(isinstance(x, ast.Return) and x.value is not None for x in ast.walk(f))


def exemple_appel(f):
    return "%s(%s)" % (f.name, ", ".join("..." for _ in f.args.args))


def retours_dans_boucle(f):
    res = []

    def voir(noeuds, dans_boucle):
        for x in noeuds:
            if isinstance(x, ast.Return) and dans_boucle:
                res.append(x)
            elif isinstance(x, (ast.For, ast.While)):
                voir(x.body, True)
                voir(x.orelse, dans_boucle)
            elif isinstance(x, ast.If):
                pass
    voir(f.body, False)
    return res


def remarques(code, externes=(), attendues=None, renvoient=(), doit_appeler=False):
    """Pièges que Python accepte sans rien dire. attendues : fonctions demandées."""
    try:
        arbre = ast.parse(code)
    except (SyntaxError, ValueError):
        return []
    fs, res = fonctions_de(arbre), []
    connues = set(fs) | set(externes)
    lignes = code.split("\n")
    for x in ast.walk(arbre):
        if not isinstance(x, ast.Expr):
            continue
        v = x.value
        if isinstance(v, ast.Name) and v.id in connues:
            res.append(diag(code, x.lineno, "« %s » sans parenthèses ne fait rien." % v.id, "Pour appeler une fonction, ajoute les parenthèses.",
                            lignes[x.lineno - 1].replace(v.id, v.id + "()", 1)))
        elif isinstance(v, ast.Compare) and isinstance(v.ops[0], ast.Eq):
            res.append(diag(code, x.lineno, "Cette ligne compare, mais ne change rien.", "Pour donner une valeur à une variable, utilise un seul =.",
                            lignes[x.lineno - 1].replace("==", "=", 1)))
    appels = {}
    for x in ast.walk(arbre):
        if isinstance(x, ast.Call) and isinstance(x.func, ast.Name):
            appels.setdefault(x.func.id, []).append(x)
    for nom, f in fs.items():
        if attendues is not None and nom not in attendues:
            continue
        corps = [b for b in f.body if not (isinstance(b, ast.Expr) and isinstance(b.value, ast.Constant))]
        if all(isinstance(b, ast.Pass) for b in corps):
            res.append(diag(code, f.lineno, "La fonction %s ne fait encore rien : elle ne contient que pass." % nom, "Remplace pass par tes instructions, décalées sous le def."))
            continue
        dedans = [a for a in ast.walk(f) if isinstance(a, ast.Call) and isinstance(a.func, ast.Name) and a.func.id == nom]
        if dedans:
            res.append(diag(code, dedans[0].lineno, "La fonction %s s'appelle elle-même." % nom,
                            "L'appel doit être en dehors de la fonction : colle la ligne à gauche.", lignes[dedans[0].lineno - 1].strip()))
        if nom in renvoient:
            if not a_un_return(f):
                p = next((a for a in ast.walk(f) if isinstance(a, ast.Call) and isinstance(a.func, ast.Name) and a.func.id == "print"), None)
                if p:
                    res.append(diag(code, p.lineno, "print affiche le résultat, mais la fonction ne le renvoie pas.", "Utilise return pour que la fonction donne sa réponse.",
                                    re.sub(r"print\s*\((.*)\)", r"return \1", lignes[p.lineno - 1])))
                else:
                    res.append(diag(code, f.lineno, "La fonction %s n'a pas de return." % nom, "Termine la fonction par return suivi du résultat (décalé sous le def)."))
            for r in retours_dans_boucle(f):
                res.append(diag(code, r.lineno, "Ce return est à l'intérieur de la boucle : la fonction s'arrête dès le premier tour.",
                                "Aligne return avec le mot for ou while, pour qu'il s'exécute après la boucle.", " " * (f.col_offset + 4) + lignes[r.lineno - 1].strip()))
        if doit_appeler and attendues is not None and nom not in appels:
            res.append(diag(code, f.lineno, "Tu as écrit la fonction %s, mais rien ne l'appelle." % nom,
                            "def prépare la fonction ; pour la faire travailler, écris son nom avec les parenthèses, collé à gauche.", exemple_appel(f), True))
    return res


def boucle_sans_fin(code):
    """Cherche la boucle while responsable d'un programme qui ne s'arrête pas."""
    try:
        arbre = ast.parse(code)
    except (SyntaxError, ValueError):
        return None
    lignes = code.split("\n")
    boucles = [x for x in ast.walk(arbre) if isinstance(x, ast.While)]
    if not boucles:
        return diag(code, None, "Le programme met trop de temps à répondre.", "Vérifie qu'une fonction ne s'appelle pas elle-même et que tes range() ne sont pas gigantesques.")
    for w in boucles:
        sorties = any(isinstance(x, (ast.Break, ast.Return)) for b in w.body for x in ast.walk(b))
        if isinstance(w.test, ast.Constant) and w.test.value and not sorties:
            return diag(code, w.lineno, "while True répète sans jamais s'arrêter.", "Remplace True par une condition qui finit par devenir fausse.")
        lus = {x.id for x in ast.walk(w.test) if isinstance(x, ast.Name) and not any(isinstance(c, ast.Call) and c.func is x for c in ast.walk(w.test))}
        ecrits = {x.id for b in w.body for x in ast.walk(b) if isinstance(x, ast.Name) and isinstance(x.ctx, ast.Store)}
        if lus and not (lus & ecrits) and not sorties:
            v = sorted(lus & noms_crees(arbre)) or sorted(lus)
            return diag(code, w.lineno, "La condition de cette boucle ne change jamais : aucune ligne de la boucle ne modifie %s." % ", ".join(v),
                        "Dans la boucle, fais évoluer la variable (en la gardant décalée sous le while).", "%s = %s + ..." % (v[0], v[0]), True)
    w = boucles[0]
    return diag(code, w.lineno, "Cette boucle while ne s'arrête pas.",
                "Demande-toi : quelle ligne de la boucle rapproche de la fin ? La condition « %s » doit finir par devenir fausse." % lignes[w.lineno - 1].strip()[5:].rstrip(":").strip())


def controler(code, curseur=None):
    """Vérifie pendant la saisie les lignes déjà terminées (avant celle du curseur)."""
    lignes = code.split("\n")
    if curseur:
        lignes = lignes[:curseur - 1]
    dernier = precedente(lignes, len(lignes))
    if dernier is None:
        return None
    if nettoyee(lignes[dernier]).endswith(":"):
        lignes = lignes[:dernier + 1] + [" " * (retrait(lignes[dernier]) + 4) + "pass"]
    partiel = "\n".join(lignes)
    try:
        compile(partiel, "<eleve>", "exec")
    except SyntaxError as e:
        return diag_syntaxe(partiel, e)
    except ValueError:
        return None
    return None


# ---------- Erreurs pendant l'exécution ----------
def diag_execution(code, e, env=None, Echec=None):
    env = env or {}
    ligne = None
    for f in traceback.extract_tb(e.__traceback__):
        if f.filename == "<eleve>":
            ligne = f.lineno
    try:
        arbre = ast.parse(code)
    except (SyntaxError, ValueError):
        arbre = ast.parse("")
    fs = fonctions_de(arbre)
    lignes = code.split("\n")
    brut = lignes[ligne - 1] if ligne and ligne <= len(lignes) else ""
    msg = str(e)
    sans_retour = [n for n, f in fs.items() if not a_un_return(f)]

    if Echec and isinstance(e, Echec):
        if "rocher" in msg:
            c = "Suis le robot sur la carte jusqu'au choc. Vérifie le nombre de répétitions et le sens du virage juste avant."
        elif "porte est fermée" in msg:
            c = "Avant d'avancer, appelle transmettre(...) avec le bon nombre."
        elif "cristal" in msg:
            c = "N'appelle ramasser() que sur une case avec un cristal (tu peux tester avec cristal_ici())."
        elif "balise" in msg:
            c = "lire_balise() ne marche que quand le robot est posé sur le rond jaune : vérifie ses déplacements."
        elif "None" in msg:
            c = "Ajoute return dans ta fonction."
        elif "Batterie" in msg:
            c = "Chaque pas consomme de l'énergie. Avant que la batterie soit vide, passe sur un panneau solaire et appelle recharger()."
        elif "tourbillon" in msg:
            c = "Avant d'avancer, regarde si la voie est libre : tant que obstacle_devant() est vrai, attendre()."
        elif "crevasse" in msg:
            c = "Il faut d'abord déployer le pont : va sur le levier et appelle activer()."
        elif "panneau" in msg or "levier" in msg:
            c = "Regarde sur la carte où se trouve le rover à ce moment-là : est-il bien sur la bonne case ?"
        elif "input()" in msg:
            c = "Enlève input(). Pour lire le nombre d'une balise, le robot utilise lire_balise() ; dans une fonction, la valeur arrive par les paramètres."
        elif "actions" in msg:
            c = "Regarde la condition de ta boucle while : elle doit finir par devenir fausse."
        else:
            c = "Compare le nombre que tu transmets avec la consigne."
        return diag(code, ligne, msg, c)

    if isinstance(e, UnboundLocalError):
        m = re.search(r"'(\w+)'", msg)
        v = m.group(1) if m else "variable"
        return diag(code, ligne, "Dans la fonction, %s est utilisée avant d'avoir reçu une valeur." % v,
                    "Donne-lui une valeur de départ au début de la fonction, avant la boucle.", "    %s = 0" % v, True)
    if isinstance(e, NameError):
        m = re.search(r"name '(\w+)'", msg)
        nom = m.group(1) if m else "?"
        connus = sorted(noms_crees(arbre) | set(k for k in env if not k.startswith("_")) | set(USUELS))
        quoi = "Python ne connaît pas « %s »." % nom
        speciaux = {"true": "True", "false": "False", "none": "None", "vrai": "True", "faux": "False"}
        if nom.lower() in speciaux:
            bon = speciaux[nom.lower()]
            return diag(code, ligne, quoi, "Écris %s, avec une majuscule." % bon, brut.replace(nom, bon))
        memes = [k for k in connus if k.lower() == nom.lower() and k != nom]
        if memes:
            return diag(code, ligne, quoi, "Les majuscules comptent : écris %s." % memes[0], brut.replace(nom, memes[0]))
        if nom in fs and ligne and fs[nom].lineno > ligne:
            return diag(code, ligne, "Tu appelles %s avant de l'avoir définie." % nom, "Place le bloc def %s au-dessus de cette ligne." % nom)
        for f in fs.values():
            locaux = {a.arg for a in f.args.args} | {x.id for x in ast.walk(f) if isinstance(x, ast.Name) and isinstance(x.ctx, ast.Store)}
            if nom in locaux and ligne and not f.lineno <= ligne <= f.end_lineno:
                return diag(code, ligne, "« %s » n'existe qu'à l'intérieur de la fonction %s." % (nom, f.name),
                            "Hors de la fonction, récupère son résultat : resultat = %s" % exemple_appel(f))
        proches = difflib.get_close_matches(nom, [k for k in connus if k != nom], 1, 0.7)
        if proches:
            return diag(code, ligne, quoi, "Faute de frappe ? Tu voulais sans doute écrire %s." % proches[0], re.sub(r"\b%s\b" % re.escape(nom), proches[0], brut))
        return diag(code, ligne, quoi, "Si c'est une variable, crée-la avant (%s = ...). Si c'est un texte, mets des guillemets : \"%s\". Sinon, vérifie l'orthographe." % (nom, nom))

    if isinstance(e, TypeError):
        m = re.search(r"(\w+)\(\) missing \d+ required positional arguments?: (.+)", msg)
        if m:
            nom, qui = m.group(1), m.group(2)
            if ligne is None:
                return diag(code, fs[nom].lineno if nom in fs else None, "Ta fonction %s a trop de paramètres." % nom, "Relis la consigne : combien de valeurs doit-elle recevoir ?")
            return diag(code, ligne, "L'appel de %s ne donne pas assez de valeurs (il manque %s)." % (nom, qui.replace("'", "")),
                        "Mets entre les parenthèses une valeur pour chaque paramètre.", exemple_appel(fs[nom]) if nom in fs else None)
        m = re.search(r"(\w+)\(\) takes (?:from \d+ to )?(\d+) positional arguments? but (\d+)", msg)
        if m:
            nom, a, b = m.group(1), int(m.group(2)), int(m.group(3))
            if ligne is None:
                return diag(code, fs[nom].lineno if nom in fs else None, "Ta fonction %s doit recevoir %d valeur(s), mais sa ligne def en prévoit %d." % (nom, b, a), "Ajoute les paramètres manquants entre les parenthèses du def.")
            return diag(code, ligne, "%s attend %d valeur(s), mais l'appel en donne %d." % (nom, a, b),
                        "Si la fonction doit recevoir cette valeur, ajoute un paramètre dans la ligne def. Sinon, retire-la de l'appel.")
        if "NoneType" in msg:
            c = "Une fonction sans return renvoie None."
            if sans_retour:
                c += " Vérifie la fonction %s : ajoute return." % sans_retour[0]
            return diag(code, ligne, "Une valeur vaut None (rien) sur cette ligne.", c)
        if re.search(r"'(function|builtin_function_or_method|method)'", msg):
            return diag(code, ligne, "Tu utilises le nom d'une fonction sans l'appeler.", "Ajoute les parenthèses après son nom : nom()")
        if "concatenate str" in msg or ("unsupported operand" in msg and "'str'" in msg) or "not supported between instances of 'str'" in msg:
            return diag(code, ligne, "Tu mélanges un texte et un nombre.", "Pour coller un nombre à un texte, convertis-le avec str(nombre). Pour calculer, enlève les guillemets autour du nombre.")
        if "'int' object is not iterable" in msg:
            return diag(code, ligne, "On ne peut pas parcourir un nombre.", "Pour répéter un nombre de fois, utilise range.", re.sub(r"\bin\s+(\w+)\s*:", r"in range(\1):", brut) or None)
        if re.search(r"'(int|str|float|list|tuple|dict)' object is not callable", msg):
            return diag(code, ligne, "Des parenthèses suivent quelque chose qui n'est pas une fonction.", "Il manque peut-être un * avant la parenthèse, ou une variable porte le même nom qu'une fonction.")
        if "indices must be integers" in msg:
            return diag(code, ligne, "Tu demandes une case par son nom à toute la liste.", "Prends d'abord une ligne du tableau, puis sa case : for ville in table: puis ville[\"nom\"].")
        if "'float' object cannot be interpreted" in msg:
            return diag(code, ligne, "Il faut un nombre entier ici.", "Utilise la division entière // au lieu de /.")
        if "len()" in msg:
            return diag(code, ligne, "len s'utilise sur une liste ou un texte.", "Vérifie ce que tu mets entre les parenthèses de len.")
        return diag(code, ligne, "Les types de valeurs ne vont pas ensemble.", "Vérifie ce que contient chaque variable de la ligne. (Message de Python : %s)" % msg)

    if isinstance(e, KeyError):
        cles = []
        for v in env.values():
            if isinstance(v, list) and v and isinstance(v[0], dict):
                cles = list(v[0])
        return diag(code, ligne, "La case %s n'existe pas." % msg, ("Les cases disponibles sont : %s. Écris le nom exactement, entre guillemets." % ", ".join(cles)) if cles else "Vérifie l'orthographe du nom de la case.")
    if isinstance(e, IndexError):
        return diag(code, ligne, "Tu demandes un élément qui n'existe pas dans la liste.", "La numérotation commence à 0 : le dernier élément a le numéro len(liste) - 1.")
    if isinstance(e, ZeroDivisionError):
        return diag(code, ligne, "Division par zéro.", "Vérifie le nombre par lequel tu divises : un compteur resté à 0 ?")
    if isinstance(e, AttributeError):
        if "'add'" in msg:
            return diag(code, ligne, "Pour ajouter à une liste, ce n'est pas add.", "Utilise append.", brut.replace(".add(", ".append("))
        return diag(code, ligne, "Le mot après le point n'existe pas.", "Vérifie son orthographe. Pour ajouter à une liste : liste.append(valeur). Pour lire une case : ville[\"nom\"].")
    if isinstance(e, RecursionError):
        return diag(code, ligne, "Une fonction s'appelle elle-même sans fin.", "Vérifie que l'appel de la fonction est collé à gauche, en dehors du def.")
    return diag(code, ligne, "%s : %s" % (type(e).__name__, msg), "Relis cette ligne et vérifie les valeurs qu'elle utilise.")
