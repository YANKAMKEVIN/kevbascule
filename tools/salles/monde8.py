import sys; sys.path.insert(0, 'tools/salles')
from dsl import Room, write

rooms = []

def pit(r, x0, x1):
    r.fill(x0, 16, x1, 16, '^'); r.fill(x0, 17, x1, 17)

def m(x, y, w, dx, dy, period, offset=0):
    d = dict(x=x, y=y, w=w, dx=dx, dy=dy, period=period)
    if offset:
        d['offset'] = offset
    return d

def w(x, y, wd, ht, fx=0, fy=0):
    return dict(x=x, y=y, w=wd, h=ht, fx=fx, fy=fy)

r = Room('Premier quart')
r.fill(1, 15, 5, 17); pit(r, 6, 26)
r.h(6, 10, 15, '~'); r.h(12, 14, 15, '#'); r.put(13, 14, 'S')
r.h(15, 19, 7, 'A'); r.h(22, 25, 9, 'B')
r.fill(27, 10, 30, 17); r.put(29, 9, 'E')
r.put(17, 4, 'G')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Engrenages', movers=[m(5, 13, 3, 8, 0, 200, 160)])
r.fill(1, 13, 4, 17); pit(r, 5, 23)
r.v(17, 7, 12, 'A'); r.h(18, 21, 12, 'B')
r.fill(24, 10, 30, 17); r.put(28, 9, 'E')
r.put(19, 8, 'G')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('Rouages et vent', winds=[w(14, 3, 3, 12, fy=-0.30)])
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.h(6, 8, 13, '~'); r.h(10, 12, 11, '~')
r.fill(18, 4, 30, 4); r.put(28, 3, 'E')
r.put(15, 1, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room("Métronome d'or", metronome=90, movers=[m(5, 13, 3, 14, 0, 240, 200)])
r.fill(1, 13, 4, 17); pit(r, 5, 22)
r.v(11, 9, 12, 'A'); r.v(16, 9, 12, 'B')
r.fill(23, 13, 30, 17); r.put(28, 12, 'E')
r.put(14, 10, 'G')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('La grande roue', movers=[m(5, 12, 2, 0, -6, 200, 170), m(10, 6, 3, 6, 0, 200, 100)])
r.fill(1, 12, 4, 17); pit(r, 5, 30)
r.fill(22, 6, 30, 6); r.put(28, 5, 'E')
r.put(24, 5, 'S'); r.put(24, 2, 'G')
r.put(2, 11, 'P')
rooms.append(r)

r = Room('Fonderie céleste', winds=[w(5, 6, 20, 7, fx=0.6)])
r.fill(1, 13, 4, 17); pit(r, 5, 24)
r.h(5, 24, 5, 'v'); r.fill(5, 1, 24, 4)
r.h(7, 9, 13, '~'); r.h(13, 15, 12, '~'); r.h(19, 21, 13, '~')
r.fill(25, 13, 30, 17); r.put(28, 12, 'E')
r.put(14, 8, 'G')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('Carillon des vents', metronome=75, winds=[w(6, 3, 3, 12, fy=-0.30)])
r.fill(1, 15, 5, 17); pit(r, 6, 30)
r.h(5, 9, 8, 'A'); r.h(10, 14, 4, 'B'); r.h(16, 19, 5, 'A')
r.fill(22, 4, 30, 4); r.put(28, 3, 'E')
r.fill(1, 6, 4, 6); r.put(2, 5, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Pendule et ressort', metronome=60)
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.h(6, 8, 15, '~'); r.h(10, 10, 15, '#'); r.put(10, 14, 'S')
r.h(12, 15, 7, 'A'); r.h(18, 21, 7, 'B')
r.fill(24, 7, 30, 7); r.put(28, 6, 'E')
r.put(13, 4, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Le fléau', metronome=80, movers=[m(4, 13, 3, 20, 0, 320, 280)])
r.fill(1, 13, 3, 17); pit(r, 4, 27)
r.v(10, 10, 12, 'A'); r.v(16, 10, 12, 'B'); r.v(22, 10, 12, 'A')
r.fill(28, 13, 30, 17); r.put(29, 12, 'E')
r.put(16, 8, 'G')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('Le Grand Cadran', movers=[m(4, 14, 3, 6, 0, 180, 140)])
r.fill(1, 15, 3, 17); pit(r, 4, 30)
r.h(13, 15, 15, '#'); r.put(14, 14, 'S')
r.h(12, 16, 8, 'A'); r.h(18, 21, 7, 'B'); r.h(23, 25, 7, '~')
r.fill(27, 5, 30, 5); r.put(29, 4, 'E')
r.put(19, 3, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Face cachée : douze coups', metronome=50, winds=[w(5, 4, 3, 11, fy=-0.32)])
r.fill(1, 15, 3, 17); pit(r, 4, 30)
r.fill(8, 1, 26, 1); r.h(8, 26, 2, 'v')
r.h(9, 11, 6, 'A'); r.h(14, 16, 6, 'B'); r.h(19, 21, 6, 'A'); r.h(24, 25, 6, 'B')
r.fill(27, 6, 30, 6); r.put(28, 5, 'E')
r.put(15, 4, 'G')
r.put(2, 14, 'P')
rooms.append(r)

write(8, rooms, 'Le Grand Cadran')
