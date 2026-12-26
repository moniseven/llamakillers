// holidays.js: the calendar dress-up. One theme is picked by today's date; ?holiday=<id> shows
// any of them, ?holiday=none switches it off.
//   hat     file in img/, its box in the base picture's units [x, y, w, h] (his eyes are at y 236)
//   bulbs   colours of the lights strung along the banner
//   air     what falls or drifts: [kind, count, fall speed, sway, size, colours, share in front of him]
//   sky     what goes off in the sky now and then
//   drop    how far he steps down in wide windows so the hat fits (62 unless given)
//   tint    laid over the painting
// Each hat exists twice: painted for the painted scenes, modelled (img/hero3d-<name>.webp) for the opening one.
const R = Math.random;
const easter = (y) => { const a = y % 19, b = y / 100 | 0, c = y % 100, d = b / 4 | 0, e = b % 4, g = (8 * b + 13) / 25 | 0, h = (19 * a + b - d - g + 15) % 30, i = c / 4 | 0, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 19 * l) / 433 | 0, n = (h + l - 7 * m + 90) / 25 | 0; return new Date(y, n - 1, (h + l - 7 * m + 33 * n + 19) % 32); };
const thanks = (y) => new Date(y, 10, 1 + (11 - new Date(y, 10, 1).getDay()) % 7 + 21);   // fourth Thursday of November
const near = (d, day, before, after) => { const n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - day) / 864e5); return n >= -before && n <= after; };
const md = (d) => (d.getMonth() + 1) * 100 + d.getDate();
const RED = [.92, .16, .12], GREEN = [.16, .62, .24], GOLD = [1, .74, .24], BLUE = [.22, .46, .95], WHITE = [1, .97, .90], PINK = [1, .42, .58], ORANGE = [1, .48, .10], PURPLE = [.56, .26, .80];

export const HOLIDAYS = [
  { id: 'newyear', name: 'New Year', on: (d) => md(d) >= 1230 || md(d) <= 102, hat: ['hat-party', 936, -65, 160, 202], bulbs: [GOLD, WHITE], air: ['confetti', 70, .10, .5, 5.5, [GOLD, WHITE, [.75, .75, .80]], .25], sky: { every: 1.1, colours: [GOLD, WHITE, RED, BLUE] }, tint: [1, 1, 1.02] },
  { id: 'xmas', name: 'Christmas', on: (d) => md(d) >= 1201 && md(d) < 1230, hat: ['hat-santa', 858, 28, 353, 331], bulbs: [RED, GREEN, GOLD, BLUE], air: ['snow', 150, .11, .35, 3.4, [WHITE], .22], tint: [.97, 1, 1.05] },
  { id: 'valentine', name: "Valentine's Day", on: (d) => md(d) >= 210 && md(d) <= 215, hat: ['hat-heartband', 820, -48, 371, 418], bulbs: [PINK, RED], air: ['heart', 34, -.07, .5, 9, [PINK, RED], .3], tint: [1.04, .98, 1] },
  { id: 'patrick', name: "St Patrick's Day", on: (d) => md(d) >= 315 && md(d) <= 318, hat: ['hat-lucky', 816, -25, 360, 350], bulbs: [GREEN, GOLD], air: ['clover', 40, .08, .5, 8, [GREEN, [.30, .72, .30]], .25], tint: [.97, 1.04, .97] },
  { id: 'easter', name: 'Easter', on: (d) => near(d, easter(d.getFullYear()), 3, 1), drop: 86, hat: ['hat-bunny', 852, -62, 308, 408], bulbs: [PINK, [.55, .80, 1], [1, .90, .45], [.62, .86, .50]], air: ['confetti', 60, .06, .7, 6, [[1, .78, .86], WHITE, [1, .93, .70]], .25], tint: [1.02, 1.01, 1] },
  { id: 'july4', name: 'Independence Day', on: (d) => md(d) >= 702 && md(d) <= 705, hat: ['hat-sam', 866, -52, 258, 264], bulbs: [RED, WHITE, BLUE], air: ['confetti', 44, .09, .5, 5.5, [RED, WHITE, BLUE], .25], sky: { every: .8, colours: [RED, WHITE, BLUE] }, tint: [1, 1, 1] },
  { id: 'halloween', name: 'Halloween', on: (d) => md(d) >= 1020 && md(d) <= 1101, drop: 90, hat: ['hat-witch', 822, -62, 346, 279], bulbs: [ORANGE, PURPLE], air: ['bat', 15, -.012, 1.6, 24, [[.05, .04, .06]], .2], tint: [1.03, .92, 1.02] },
  { id: 'thanksgiving', name: 'Thanksgiving', on: (d) => near(d, thanks(d.getFullYear()), 3, 1), hat: ['hat-pilgrim', 828, -27, 346, 240], bulbs: [ORANGE, GOLD, RED], air: ['leaf', 40, .08, .8, 8, [[.85, .38, .10], [.92, .62, .16], [.66, .20, .10]], .3], tint: [1.04, .99, .93] },
];
export const today = (d = new Date()) => HOLIDAYS.find((h) => h.on(d)) || null;
