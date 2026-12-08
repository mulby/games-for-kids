// Thimbleton storylines. Life events and little adventures live here as data, so a new story pack is
// just another object added to PACKS. The engine (life.html) starts a story when its trigger fits,
// then plays its steps. Players never steer a story directly: when a step needs something, the mice
// show its picture (with a star) until the players plan it and the mice build it.
//
// A story:
//   id       a unique name
//   trigger  when it can start (the mice involved must not be busy with another story). One of:
//              pair:  ({ a, b, friend, ...world }) => true     any two mice
//              mouse: ({ m, ...world }) => true               any one mouse
//              near:  { thing: 'flower', r: 2, test: ({ m, thing, ...world }) => true }
//                     a mouse wanders close to a built thing (test is optional)
//              spot:  [x, z]  a glowing star on the map: it starts when a player's cursor wanders onto it
//              world: (world) => true                         something about the whole hedgerow
//            cast: how many mice take part, for spot and world triggers (default 2)
//   once     'cast' (default): once for these same mice. 'ever': once a game.
//   again    days before the same cast can have it again (leave out for never)
//   steps    played in order. A step can have:
//              need:  a thing the mice need built (bed, house, plot, larder, barrel, bench, toy,
//                     flower, arch, cradle, blanket). They show its picture until it exists.
//              where: 'home' or 'spot': the needed thing must be near the first mouse's home, or the star
//              free:  true: nobody may live in it yet (for houses)
//              at:    go somewhere instead: 'home', 'spot', 'thing' (what a near trigger found), or a thing kind
//              party: true (or a number): friends come along
//              show:  pictures the mice show while the step plays (heart, ring, baby, star, or any thing kind)
//              anim:  'dance', 'hop' or 'sit'
//              wait:  seconds the step plays once everyone has arrived
//              then:  (life, run) => { ... }  what happens. run.cast and run.guests are mice, run.thing the thing.
//
// world: hour(), night(), day(), weather(), food(), friend(a, b), mice(), things(kind), residents(house), kidsOf(m)
// life (in then): all of world, and addFriend(a, b, n), befriendAll(mice, n), coupleUp(a, b), marry(a, b),
//   moveIn(mice, house), baby(a, b, cradle), hearts(mice), feed(mice), takeFood(n), place(kind, [x, z])
// A mouse has: age ('baby' | 'kid' | 'adult'), job ('farm' | 'build'), partner, married, home, parents,
//   needs { food, sleep, fun, social } from 0 to 1, and mood from 0 to 1.

const adult = m => m.age === 'adult';

const life = {
  id: 'life',
  stories: [
    { // good friends who spend time somewhere cozy become sweethearts
      id: 'sweethearts',
      trigger: { pair: ({ a, b, friend }) => friend >= 60 && adult(a) && adult(b) && !a.partner && !b.partner },
      steps: [
        { need: 'bench', show: ['heart'], anim: 'sit', wait: 4, then: (life, r) => life.coupleUp(r.cast[0], r.cast[1]) },
      ],
    },
    { // sweethearts who are very close get married under an arch, with friends watching
      id: 'wedding',
      trigger: { pair: ({ a, b, friend }) => a.partner === b && !a.married && friend >= 75 },
      steps: [
        { need: 'arch', show: ['ring', 'heart'], party: true, anim: 'dance', wait: 6, then: (life, r) => life.marry(r.cast[0], r.cast[1]) },
      ],
    },
    { // a married couple who live apart want a house of their own
      id: 'moving-in',
      trigger: { pair: ({ a, b }) => a.married && a.partner === b && (!a.home || a.home !== b.home) },
      steps: [
        { need: 'house', free: true, show: ['house', 'heart'], anim: 'hop', wait: 2, then: (life, r) => life.moveIn(r.cast, r.thing) },
      ],
    },
    { // a married couple at home wish for a baby: a cradle by the house, and a basket arrives
      id: 'baby',
      trigger: { pair: ({ a, b, kidsOf }) => a.married && a.partner === b && a.home && a.home === b.home && kidsOf(a).length < 2 },
      again: 1,
      steps: [
        { need: 'cradle', where: 'home', show: ['cradle', 'heart'], anim: 'hop', wait: 3, then: (life, r) => life.baby(r.cast[0], r.cast[1], r.thing) },
      ],
    },
    { // a grown-up child still living with their parents wants a place of their own
      id: 'own-home',
      trigger: { mouse: ({ m }) => adult(m) && m.parents && m.home && m.parents.some(p => p.home === m.home) },
      steps: [
        { need: 'house', free: true, show: ['house', 'star'], anim: 'hop', wait: 2, then: (life, r) => life.moveIn(r.cast, r.thing) },
      ],
    },
  ],
};

const tales = {
  id: 'hedgerow-tales',
  stories: [
    { // a star in the brambles: wander onto it and some mice plan a picnic there
      id: 'picnic',
      trigger: { spot: [-11, 8.5], cast: 3 },
      once: 'ever',
      steps: [
        { need: 'blanket', where: 'spot', show: ['blanket', 'heart'], party: true, anim: 'sit', wait: 6,
          then: (life, r) => { const all = [...r.cast, ...r.guests]; life.feed(all); life.befriendAll(all, 15); life.hearts(all); } },
      ],
    },
    { // three or more flowers in the hedgerow: a mouse who wanders by one starts a flower dance
      id: 'flower-dance',
      trigger: { near: { thing: 'flower', r: 2, test: ({ things }) => things('flower').length >= 3 } },
      once: 'ever',
      steps: [
        { at: 'thing', party: 4, show: ['flower', 'heart'], anim: 'dance', wait: 5,
          then: (life, r) => { const all = [...r.cast, ...r.guests]; life.befriendAll(all, 10); life.hearts(all); } },
      ],
    },
    { // a full larder: everyone gathers there for a harvest feast
      id: 'harvest-feast',
      trigger: { world: ({ food, night }) => food() >= 14 && !night(), cast: 2 },
      once: 'cast', again: 2,
      steps: [
        { at: 'larder', party: 6, show: ['plot', 'heart'], anim: 'dance', wait: 6,
          then: (life, r) => { const all = [...r.cast, ...r.guests]; life.takeFood(4); life.feed(all); life.befriendAll(all, 8); life.hearts(all); } },
      ],
    },
  ],
};

export default [life, tales];
