import sys; sys.path.insert(0, 'tools/salles')
from dsl import Room, write

rooms = []

def pit(r, x0, x1):
    r.fill(x0, 16, x1, 16, '^'); r.fill(x0, 17, x1, 17)

r = Room('Premier tic', metronome=120)
r.fill(1, 15, 5, 17); pit(r, 6, 25)
for x, c in ((7, 'A'), (12, 'B'), (17, 'A'), (22, 'B')):
    r.h(x, x + 2, 14, c)
r.fill(26, 15, 30, 17); r.put(28, 14, 'E')
r.put(13, 11, 'G')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Contretemps', metronome=90)
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.h(5, 7, 13, 'A'); r.h(9, 11, 11, 'B'); r.h(13, 15, 9, 'A'); r.h(17, 19, 7, 'B')
r.fill(22, 6, 30, 6); r.put(27, 5, 'E')
r.put(11, 8, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Le couloir qui claque', metronome=60)
r.fill(1, 15, 30, 17); r.fill(1, 1, 30, 9)
for i, x in enumerate((8, 12, 16, 20, 24)):
    r.v(x, 10, 14, 'A' if i % 2 == 0 else 'B')
r.fill(27, 6, 28, 9, '.'); r.put(27, 7, 'G'); r.put(28, 11, '#')
r.put(29, 14, 'E')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Valse', metronome=100)
r.fill(1, 1, 8, 17); r.fill(9, 15, 22, 17)
r.v(9, 3, 14); r.v(22, 6, 14); r.fill(23, 6, 30, 17)
r.h(10, 15, 13, 'A'); r.h(16, 21, 11, 'B'); r.h(10, 15, 9, 'A'); r.h(16, 21, 7, 'B'); r.h(10, 14, 5, 'A')
r.fill(22, 5, 30, 5); r.put(28, 4, 'E')
r.put(11, 4, 'G')
r.put(19, 14, 'P')
rooms.append(r)

r = Room('Les marches du temps', metronome=75)
r.fill(1, 15, 3, 17); pit(r, 4, 25)
for i, (x, y) in enumerate(((5, 14), (8, 13), (11, 12), (14, 11), (17, 10), (20, 9), (23, 8))):
    r.h(x, x + 1, y, 'A' if i % 2 == 0 else 'B')
r.fill(26, 8, 30, 17); r.put(28, 7, 'E')
r.put(17, 7, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Grande aiguille', metronome=120)
r.fill(1, 15, 30, 17); r.fill(1, 1, 12, 13); r.fill(17, 4, 30, 13)
r.v(13, 4, 13, 'A'); r.v(16, 4, 13, 'B')
r.h(11, 12, 8, '.'); r.put(11, 8, 'G')
r.fill(17, 3, 30, 3); r.put(28, 2, 'E')
r.put(3, 14, 'P')
rooms.append(r)

r = Room('Syncope', metronome=60)
r.fill(1, 13, 4, 17); pit(r, 5, 25)
r.h(6, 8, 13, 'A'); r.h(10, 12, 13, 'B'); r.h(14, 16, 12, 'A'); r.h(18, 20, 11, 'B'); r.h(22, 24, 12, 'A')
r.fill(26, 13, 30, 17); r.put(28, 12, 'E')
r.put(19, 8, 'G')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('Le pendule', metronome=90)
r.fill(1, 15, 8, 17); pit(r, 9, 30)
r.put(6, 14, 'S'); r.h(2, 5, 8, 'B')
r.h(10, 13, 7, 'A'); r.h(16, 19, 7, 'B')
r.fill(22, 6, 30, 6); r.put(28, 5, 'E')
r.put(3, 4, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Crescendo', metronome=75)
r.fill(1, 13, 4, 17); pit(r, 5, 26)
r.fill(1, 1, 30, 8); r.h(5, 26, 9, 'v')
for i, x in enumerate(range(5, 27, 2)):
    r.h(x, x + 1, 13, 'A' if (i // 1) % 2 == 0 else 'B')
r.put(16, 15, 'B'); r.put(16, 14, 'G')
r.fill(27, 13, 30, 17); r.put(29, 12, 'E')
r.put(2, 12, 'P')
rooms.append(r)

r = Room('Minuit', metronome=60)
r.fill(1, 15, 4, 17); pit(r, 5, 30)
r.h(1, 30, 1, 'v')
r.h(6, 8, 13, 'A'); r.h(10, 12, 11, 'B'); r.h(6, 8, 9, 'A'); r.h(10, 12, 7, 'B')
r.h(15, 17, 6, 'A'); r.h(20, 22, 7, 'B')
r.fill(25, 6, 30, 6); r.put(28, 5, 'E')
r.put(4, 6, 'G')
r.put(2, 14, 'P')
rooms.append(r)

r = Room('Face cachée : contre la montre', metronome=45)
r.fill(1, 13, 4, 17); pit(r, 5, 26)
r.fill(1, 1, 30, 9); r.h(5, 26, 10, 'v')
for i, x in enumerate((6, 9, 12, 15, 18, 21, 24)):
    r.h(x, x + 1, 13, 'A' if i % 2 == 0 else 'B')
r.put(14, 12, 'G')
r.fill(27, 13, 30, 17); r.put(29, 12, 'E')
r.put(2, 12, 'P')
rooms.append(r)

write(6, rooms, 'Le Carillon')
