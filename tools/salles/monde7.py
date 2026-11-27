import sys; sys.path.insert(0, 'tools/salles')
from dsl import Room, write

rooms = []

def pit(r, x0, x1):
    r.fill(x0, 16, x1, 16, '^'); r.fill(x0, 17, x1, 17)

def w(x, y, wd, ht, fx=0, fy=0):
    d = dict(x=x, y=y, w=wd, h=ht)
    d['fx'] = fx; d['fy'] = fy
    return d

r = Room('Brise', winds=[w(9, 5, 3, 11, fy=-0.34), w(19, 4, 3, 12, fy=-0.34)])
r.fill(1, 15, 6, 17); pit(r, 7, 30)
r.h(13, 17, 9, '#')
r.fill(24, 7, 30, 7); r.put(28, 6, 'E')
r.put(10, 2, 'G')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Vent de face', winds=[w(7, 9, 20, 6, fx=-0.7)])
r.fill(1, 15, 30, 17)
for x0 in (11, 17, 22):
    r.h(x0, x0 + 1, 15, '.'); r.h(x0, x0 + 1, 16, '^')
r.fill(1, 1, 30, 8); r.put(14, 11, 'G')
r.put(29, 14, 'E')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Courant porteur', winds=[w(6, 8, 21, 7, fx=1.0)])
r.fill(1, 15, 5, 17); pit(r, 6, 26)
r.h(15, 16, 13, '#')
r.fill(27, 15, 30, 17); r.put(29, 14, 'E')
r.put(16, 9, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Cheminée de vent', winds=[w(14, 3, 4, 12, fy=-0.30)])
r.fill(1, 15, 30, 17)
r.fill(1, 5, 12, 14); r.v(13, 5, 14, '>')
r.fill(19, 7, 30, 14); r.v(18, 7, 14, '<')
r.fill(1, 4, 12, 4); r.put(3, 3, 'E')
r.fill(19, 6, 30, 6); r.put(25, 5, 'G')
r.put(15, 14, 'P')
rooms.append(r)

r = Room('Rafales', winds=[w(11, 5, 5, 6, fy=0.12), w(22, 5, 3, 10, fy=-0.30)])
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.h(7, 9, 13, '#'); r.h(12, 14, 11, '#'); r.h(17, 19, 10, '#')
r.fill(26, 4, 30, 4); r.put(28, 3, 'E')
r.put(13, 8, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Le soufflet', winds=[w(10, 2, 3, 13, fy=-0.30)])
r.fill(1, 15, 7, 17); pit(r, 8, 30)
r.h(9, 13, 7, 'A'); r.h(14, 17, 4, 'B')
r.fill(20, 3, 30, 3); r.put(28, 2, 'E')
r.fill(1, 6, 6, 6); r.put(3, 5, 'G')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Contre-courant', winds=[w(6, 6, 3, 9, fy=-0.30), w(9, 1, 20, 6, fx=-0.6)])
r.fill(1, 15, 5, 17); pit(r, 6, 30)
r.h(11, 13, 6, '#'); r.h(17, 19, 5, '#'); r.h(23, 25, 6, '#')
r.fill(27, 6, 30, 6); r.put(29, 5, 'E')
r.put(18, 2, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Tourbillon', winds=[w(6, 3, 3, 12, fy=-0.30)])
r.fill(1, 15, 30, 17); r.h(10, 21, 15, '^')
r.h(10, 21, 4, '#'); r.v(22, 5, 14)
r.put(15, 2, 'G')
r.put(28, 14, 'E')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Vents croisés', winds=[w(6, 8, 3, 7, fy=-0.30), w(13, 1, 13, 8, fx=0.7)])
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.h(10, 12, 9, '#'); r.h(16, 18, 8, '#')
r.v(30, 1, 5, '<')
r.fill(27, 6, 30, 6); r.put(28, 5, 'E')
r.put(13, 6, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room("L'œil du cyclone", winds=[w(6, 4, 3, 11, fy=-0.30), w(10, 1, 12, 7, fx=-0.5), w(22, 4, 3, 11, fy=-0.30)])
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.v(9, 1, 10, 'A')
r.h(12, 14, 7, 'B'); r.h(17, 19, 6, '#')
r.fill(26, 5, 30, 5); r.put(28, 4, 'E')
r.put(13, 4, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Face cachée : ouragan', winds=[w(5, 3, 3, 12, fy=-0.32), w(9, 2, 17, 7, fx=-0.8)])
r.fill(1, 15, 3, 17); pit(r, 4, 30)
r.h(4, 8, 1, 'v')
r.h(10, 11, 7, '#'); r.h(14, 15, 6, '#'); r.h(18, 19, 7, '#'); r.h(22, 23, 6, '#')
r.fill(26, 6, 30, 6); r.put(28, 5, 'E')
r.put(20, 3, 'G')
r.put(2, 14, 'P')
rooms.append(r)

write(7, rooms, "L'Observatoire des Vents")
