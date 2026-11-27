"""Petit langage pour dessiner les salles par coordonnées (x = colonne 0..31, y = ligne 0..17).

Les fichiers tools/salles/mondeN.py génèrent src/data/rooms/wN.ts.
Repères : un sol en ligne y donne une position debout en ligne y-1 ; un saut monte d'au plus 3 lignes.
"""
import json

COLS, ROWS = 32, 18


class Room:
    def __init__(self, name, **extras):
        self.name = name
        self.g = [['.'] * COLS for _ in range(ROWS)]
        self.extras = extras
        self.fill(0, 0, 31, 0, '#')
        self.fill(0, 0, 0, 17, '#')
        self.fill(31, 0, 31, 17, '#')

    def fill(self, x0, y0, x1, y1, ch='#'):
        for y in range(min(y0, y1), max(y0, y1) + 1):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                if 0 <= x < COLS and 0 <= y < ROWS:
                    self.g[y][x] = ch
        return self

    def put(self, x, y, ch):
        self.g[y][x] = ch
        return self

    def h(self, x0, x1, y, ch='#'):
        return self.fill(x0, y, x1, y, ch)

    def v(self, x, y0, y1, ch='#'):
        return self.fill(x, y0, x, y1, ch)

    def floor(self, x0, x1, y, depth=17, spikes=False):
        """Sol plein de la ligne y jusqu'en bas."""
        self.fill(x0, y, x1, depth, '#')
        return self

    def pit(self, x0, x1, y=16):
        """Fosse à pointes : vide jusqu'à la ligne y, pointes en y (le bas reste plein)."""
        self.fill(x0, 1, x1, 17, '.')
        self.fill(x0, y, x1, y, '^')
        self.fill(x0, y + 1, x1, 17, '#')
        return self

    def ascii(self, text):
        rows = [r for r in text.split('\n') if r.strip()]
        assert len(rows) == ROWS, (self.name, len(rows))
        for y, r in enumerate(rows):
            if r == '#':
                r = '#' + '.' * 30 + '#'
            assert len(r) == COLS, (self.name, y, len(r), r)
            self.g[y] = list(r)
        return self

    def ts(self):
        rows = '\n'.join(''.join(r) for r in self.g)
        ex = ''
        if self.extras:
            ex = ', ' + json.dumps(self.extras).replace('"', '')
        return f"  room({json.dumps(self.name, ensure_ascii=False).replace(chr(39), chr(92) + chr(39)).replace(chr(34), chr(39))}, `\n{rows}\n`{ex}),\n"


def write(world, rooms, title):
    for r in rooms:
        flat = ''.join(''.join(x) for x in r.g)
        assert flat.count('P') == 1, (r.name, 'P')
        assert flat.count('E') == 1, (r.name, 'E')
        assert flat.count('G') <= 1, (r.name, 'G')
    body = ''.join(r.ts() for r in rooms)
    src = (f"import {{ room }} from './helpers';\nimport type {{ RoomDef }} from '../room';\n\n"
           f"/** Monde {world} : {title}. Fichier généré par tools/salles/monde{world}.py. */\n"
           f"export const W{world}: RoomDef[] = [\n{body}];\n")
    open(f'src/data/rooms/w{world}.ts', 'w').write(src)
    print(f'w{world}.ts : {len(rooms)} salles')
