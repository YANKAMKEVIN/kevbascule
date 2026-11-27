import sys; sys.path.insert(0, 'tools/salles')
from dsl import Room, write

rooms = []

def pit(r, x0=4, x1=30):
    r.fill(x0, 16, x1, 16, '^'); r.fill(x0, 17, x1, 17)

def m(x, y, w, dx, dy, period, offset=0):
    d = dict(x=x, y=y, w=w, dx=dx, dy=dy, period=period)
    if offset:
        d['offset'] = offset
    return d

r = Room('Le chariot', movers=[m(6, 13, 3, 16, 0, 240)])
r.fill(1, 13, 5, 17); pit(r, 6, 26)
r.fill(26, 13, 30, 17); r.put(28, 12, 'E')
r.put(16, 9, 'G'); r.h(14, 18, 7, '#')
r.put(3, 12, 'P')
rooms.append(r)

r = Room('Ascenseur', movers=[m(12, 14, 3, 0, -9, 240, 190)])
r.fill(1, 15, 11, 17); pit(r, 12, 30)
r.fill(17, 6, 30, 6); r.put(28, 5, 'E')
r.v(16, 7, 15, '#')
r.put(9, 6, 'G'); r.h(7, 10, 8, '=')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Correspondance', movers=[m(5, 12, 3, 8, 0, 200), m(17, 9, 3, 8, 0, 200, 100)])
r.fill(1, 12, 4, 17); pit(r, 5, 30)
r.h(14, 16, 12, '#')
r.fill(27, 9, 30, 17); r.put(29, 8, 'E')
r.put(20, 5, 'G'); r.h(18, 22, 3, '#'); r.h(18, 22, 4, 'v')
r.put(2, 11, 'P')
rooms.append(r)

r = Room('Aqueduc', movers=[m(5, 13, 3, 10, 0, 240), m(19, 10, 3, 0, -5, 160)])
r.fill(1, 13, 4, 17); pit(r, 5, 30)
r.v(13, 3, 12, 'A'); r.v(16, 6, 15, 'B')
r.fill(24, 5, 30, 5); r.put(28, 4, 'E')
r.put(14, 4, 'G'); r.h(12, 16, 2, 'v'); r.h(12, 16, 1, '#')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('Va-et-vient', movers=[m(4, 13, 4, 20, 0, 300)])
r.fill(1, 13, 3, 17); pit(r, 4, 26)
for x in (9, 15, 21):
    r.h(x, x + 1, 9, '#'); r.h(x, x + 1, 10, 'v')
r.fill(27, 13, 30, 17); r.put(29, 12, 'E')
r.put(12, 6, 'G'); r.h(11, 13, 8, '=')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('Les écluses', movers=[m(5, 15, 3, 0, -6, 180, 150), m(13, 9, 3, 0, -4, 180, 60), m(21, 12, 3, 0, -5, 180)])
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.v(9, 6, 15); r.v(17, 1, 8); r.v(17, 12, 15)
r.fill(25, 5, 30, 5); r.put(28, 4, 'E')
r.put(19, 10, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Clair de lune', movers=[m(8, 14, 3, 10, 0, 220, 180)])
r.fill(1, 15, 7, 17); pit(r, 8, 30)
r.put(5, 14, 'S'); r.h(1, 3, 8, '#'); r.h(4, 7, 4, 'A')
r.h(21, 23, 11, '#'); r.put(22, 10, 'S')
r.v(24, 1, 7, 'B')
r.fill(26, 5, 30, 5); r.put(28, 4, 'E')
r.put(2, 7, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Le canal', movers=[m(4, 14, 3, 22, 0, 360)])
r.fill(1, 14, 3, 17); pit(r, 4, 26)
r.h(8, 9, 11, '#'); r.h(8, 9, 12, 'v'); r.h(14, 16, 10, 'B'); r.h(14, 16, 11, 'v'); r.h(20, 21, 11, '#'); r.h(20, 21, 12, 'v')
r.v(18, 1, 7, 'A')
r.fill(27, 14, 30, 17); r.put(29, 13, 'E')
r.put(15, 6, 'G'); r.h(13, 17, 8, 'A')
r.put(2, 13, 'P')
rooms.append(r)

r = Room('Rendez-vous', movers=[m(5, 12, 2, 0, -6, 200), m(11, 6, 2, 0, 6, 200), m(17, 12, 2, 0, -6, 200), m(23, 6, 2, 0, 6, 200)])
r.fill(1, 12, 4, 17); pit(r, 5, 30)
r.h(1, 30, 1, 'v')
r.fill(27, 8, 30, 17); r.put(29, 7, 'E')
r.put(14, 3, 'G')
r.put(2, 11, 'P')
rooms.append(r)

r = Room('Le grand aqueduc', movers=[m(4, 14, 3, 8, 0, 200), m(15, 13, 2, 0, -7, 200, 100), m(19, 6, 3, 7, 0, 200)])
r.fill(1, 14, 3, 17); pit(r, 4, 30)
r.h(1, 30, 1, 'v')
r.v(13, 4, 15, 'A'); r.v(18, 8, 15, '#'); r.h(10, 12, 10, 'B')
r.fill(29, 5, 30, 5); r.put(30, 4, 'E')
r.put(11, 7, 'G')
r.put(2, 13, 'P')
rooms.append(r)

r = Room('Face cachée : marée haute', movers=[m(3, 14, 2, 6, 0, 120), m(12, 12, 2, 6, -3, 160), m(21, 8, 2, 0, 5, 120)])
r.fill(1, 14, 2, 17); pit(r, 3, 30)
r.h(1, 30, 1, 'v'); r.h(5, 9, 10, 'v'); r.h(5, 9, 9, '#'); r.h(14, 18, 7, 'v'); r.h(14, 18, 6, '#')
r.v(20, 9, 15, 'B'); r.fill(25, 5, 30, 5); r.put(28, 4, 'E')
r.put(16, 10, 'G')
r.put(1, 13, 'P')
rooms.append(r)

write(5, rooms, 'Les Aqueducs de Lune')
