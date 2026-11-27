# Remplace le contenu d'une salle dans un fichier de monde : python3 tools/edit.py <fichier> <nom> < lignes
import re, sys
p, name = sys.argv[1], sys.argv[2]
rows = [l.rstrip('\n') for l in sys.stdin if l.strip()]
bad = [(i, r, len(r)) for i, r in enumerate(rows) if len(r) != 32]
if bad or len(rows) != 18:
    print('ERREUR', name, len(rows), 'lignes', bad); sys.exit(1)
s = open(p).read()
pat = re.compile(r"(room\('" + re.escape(name) + r"', `\n)(.*?)(\n`)", re.S)
m = pat.search(s)
if not m: print('introuvable', name); sys.exit(1)
s = s[:m.start(2)] + "\n".join(rows) + s[m.end(2):]
open(p, 'w').write(s)
