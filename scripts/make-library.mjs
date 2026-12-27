/**
 * Draws the TinyCodeCamp sprite, backdrop and sound library from code. Every file is original work.
 * Usage: node scripts/make-library.mjs
 */
import {createHash} from 'node:crypto';
import {mkdirSync, rmSync, writeFileSync} from 'node:fs';

const OUT = 'static/library';
rmSync(OUT, {recursive: true, force: true});
mkdirSync(OUT, {recursive: true});

const C = {
    green: '#1F5D4C', ember: '#F26B3A', navy: '#1B2A41', cream: '#FFF6E5', sky: '#7CC6E8',
    brown: '#8A5A3C', dark: '#5A3825', tan: '#E9C9A1', grey: '#8D99A6', light: '#DDE3E8',
    gold: '#F7B731', red: '#D64545', pink: '#F4A6B7', leaf: '#4C9F70', white: '#FFFFFF', purple: '#7A5CA8'
};
const save = (text, ext) => {
    const md5 = createHash('md5').update(text).digest('hex');
    writeFileSync(`${OUT}/${md5}.${ext}`, text);
    return md5;
};
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<g stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
const S = `stroke="${C.navy}" stroke-width="2.5"`;
const el = (cx, cy, rx, ry, fill, extra = S) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const pt = (d, fill = 'none', extra = S) => `<path d="${d}" fill="${fill}" ${extra}/>`;
const rc = (x, y, w, h, r, fill, extra = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const none = 'stroke="none"';

const sprites = [];
const sprite = (name, tags, w, h, costumes, sounds = ['Pop']) => sprites.push({name, tags, w, h, costumes, sounds});

// ------------------------------------------------------------------ animals: one body plan, many species
const animal = o => pose => {
    const {fur, belly, ear, tail = '', mask = '', nose = C.navy, feet = fur, w = 24} = o;
    const step = {a: [0, 0], b: [6, -6], jump: [-5, 5], happy: [0, 0]}[pose];
    const armUp = pose === 'happy' || pose === 'jump';
    const legs = [[38 + step[0], 104], [62 + step[1], 104]]
        .map(([x, y]) => el(x, y, 10, 6, feet)).join('');
    const arms = armUp ?
        pt('M28 66 Q12 52 14 40', 'none', `stroke="${fur}" stroke-width="9"`) + pt('M72 66 Q88 52 86 40', 'none', `stroke="${fur}" stroke-width="9"`) :
        pt(`M28 68 Q${18 - step[0]} 78 ${22 + step[0]} 88`, 'none', `stroke="${fur}" stroke-width="9"`) +
        pt(`M72 68 Q${82 - step[1]} 78 ${78 + step[1]} 88`, 'none', `stroke="${fur}" stroke-width="9"`);
    const ears = {
        round: el(30, 17, 9, 9, fur) + el(70, 17, 9, 9, fur) + el(30, 18, 4, 4, belly, none) + el(70, 18, 4, 4, belly, none),
        point: pt('M24 26 L22 4 L42 16Z', fur) + pt('M76 26 L78 4 L58 16Z', fur),
        long: el(36, 6, 7, 20, fur) + el(64, 6, 7, 20, fur) + el(36, 6, 3, 14, C.pink, none) + el(64, 6, 3, 14, C.pink, none),
        small: el(26, 24, 6, 6, fur) + el(74, 24, 6, 6, fur),
        eyes: el(34, 12, 10, 10, fur) + el(66, 12, 10, 10, fur),
        none: '',
        antler: pt('M34 16 Q26 4 18 6 M30 8 L28 0 M66 16 Q74 4 82 6 M70 8 L72 0', 'none', `stroke="${C.dark}" stroke-width="4"`) + el(22, 24, 9, 5, fur) + el(78, 24, 9, 5, fur)
    }[ear];
    const eye = pose === 'happy' ?
        pt('M36 36 Q40 30 44 36 M56 36 Q60 30 64 36', 'none', `stroke="${C.navy}" stroke-width="3"`) :
        el(40, 35, 3.6, 4.6, C.navy, none) + el(60, 35, 3.6, 4.6, C.navy, none) + el(41, 33, 1.3, 1.3, C.white, none) + el(61, 33, 1.3, 1.3, C.white, none);
    const face = o.beak ?
        pt('M44 42 L56 42 L50 52Z', C.gold) :
        el(50, 46, 12, 9, belly, none) + el(50, 42, 4, 3, nose, none) + pt('M50 45 Q46 51 42 48 M50 45 Q54 51 58 48', 'none', `stroke="${C.navy}" stroke-width="2"`);
    return svg(100, 116, `<g transform="translate(0,6)">${tail}${legs}${arms}${el(50, 78, w, 27, fur)}${el(50, 82, w - 9, 19, belly, none)}` +
        `${ears}${el(50, 34, 29, 25, fur)}${mask}${eye}${face}${o.extra || ''}</g>`);
};
const kinds = [
    ['Otter', {fur: '#9B6B4A', belly: '#F0DCC0', ear: 'small', tail: pt('M66 92 Q96 104 94 78', 'none', 'stroke="#7E5439" stroke-width="11"')}],
    ['Owl', {fur: '#7D6A8C', belly: '#EADFF0', ear: 'point', beak: true, feet: C.gold, mask: el(39, 35, 11, 11, C.white) + el(61, 35, 11, 11, C.white)}],
    ['Red Panda', {fur: '#C65A2E', belly: '#FFF1E0', ear: 'round', feet: C.dark, tail: pt('M66 92 Q98 100 92 70', 'none', 'stroke="#C65A2E" stroke-width="13"') + pt('M88 90 L96 84 M90 78 L98 76', 'none', 'stroke="#FFF1E0" stroke-width="4"'), mask: el(34, 40, 8, 6, C.cream, none) + el(66, 40, 8, 6, C.cream, none)}],
    ['Bear', {fur: '#7A4E2D', belly: '#D9B48A', ear: 'round', w: 28}],
    ['Fox', {fur: '#E8772E', belly: '#FFF6E5', ear: 'point', feet: C.dark, tail: pt('M66 94 Q100 100 94 68', 'none', 'stroke="#E8772E" stroke-width="14"') + pt('M94 72 L94 66', 'none', 'stroke="#FFF6E5" stroke-width="12"')}],
    ['Rabbit', {fur: '#CFC6BD', belly: '#FFFFFF', ear: 'long', nose: C.pink}],
    ['Raccoon', {fur: '#8A929B', belly: '#E3E7EA', ear: 'round', mask: el(38, 35, 11, 7, C.navy, none) + el(62, 35, 11, 7, C.navy, none) + el(40, 35, 5, 5, C.white, none) + el(60, 35, 5, 5, C.white, none), tail: pt('M66 92 Q98 98 90 70', 'none', 'stroke="#8A929B" stroke-width="12"') + pt('M84 93 L90 86 M89 80 L96 78', 'none', 'stroke="#1B2A41" stroke-width="4"')}],
    ['Frog', {fur: '#5BAE5E', belly: '#DDF2C4', ear: 'eyes', nose: '#3C7E41'}],
    ['Deer', {fur: '#B98050', belly: '#F6E3C8', ear: 'antler', feet: C.dark}],
    ['Hedgehog', {fur: '#A98467', belly: '#F2E2CE', ear: 'small', tail: pt('M22 96 L10 88 L18 80 L6 70 L18 64 L8 52 L22 48 L78 48 L92 52 L82 64 L94 70 L82 80 L90 88 L78 96Z', '#5E4636')}],
    ['Beaver', {fur: '#80552F', belly: '#D8B083', ear: 'small', tail: el(82, 94, 16, 9, '#4A3323'), extra: rc(46, 51, 8, 7, 1, C.white)}],
    ['Squirrel', {fur: '#B5622B', belly: '#F8E4CC', ear: 'point', tail: pt('M68 96 Q106 96 96 54 Q84 34 78 56 Q84 74 66 82Z', '#B5622B')}],
    ['Duck', {fur: '#F7D358', belly: '#FFF3C4', ear: 'none', beak: true, feet: C.ember}],
    ['Wolf', {fur: '#6E7B88', belly: '#D8DFE5', ear: 'point', tail: pt('M66 94 Q96 98 92 74', 'none', 'stroke="#6E7B88" stroke-width="12"')}]
];
for (const [name, o] of kinds) {
    const draw = animal(o);
    sprite(name, ['animals'], 100, 116, ['a', 'b', 'jump', 'happy'].map(p => [p, draw(p)]), ['Pop', 'Hop']);
}

const fly = (up, glow) => svg(64, 60, (glow ? el(32, 40, 18, 16, '#FFF2A8', 'stroke="none" opacity="0.75"') : '') +
    el(18, up ? 16 : 26, 13, up ? 9 : 6, '#DFF3FB') + el(46, up ? 16 : 26, 13, up ? 9 : 6, '#DFF3FB') +
    el(32, 40, 9, 12, glow ? '#FFE45C' : '#B8A24A') + el(32, 24, 10, 9, C.navy) + el(28, 23, 2.4, 3, C.white, none) + el(36, 23, 2.4, 3, C.white, none));
sprite('Firefly', ['animals'], 64, 60, [['glow', fly(true, true)], ['dim', fly(false, false)], ['glow low', fly(false, true)]], ['Sparkle']);
const bat = up => svg(110, 60, pt(up ? 'M50 34 Q30 0 6 8 Q18 22 14 34 Q34 28 50 42Z' : 'M50 34 Q28 30 8 50 Q22 46 28 56 Q36 44 50 44Z', C.purple) +
    pt(up ? 'M60 34 Q80 0 104 8 Q92 22 96 34 Q76 28 60 42Z' : 'M60 34 Q82 30 102 50 Q88 46 82 56 Q74 44 60 44Z', C.purple) + el(55, 36, 14, 15, '#5C4385') +
    pt('M46 24 L44 12 L54 20Z M64 24 L66 12 L56 20Z', '#5C4385') + el(50, 34, 2.6, 3, C.white, none) + el(60, 34, 2.6, 3, C.white, none) + pt('M50 42 Q55 46 60 42', 'none', `stroke="${C.white}" stroke-width="2"`));
sprite('Bat', ['animals'], 110, 60, [['up', bat(true)], ['down', bat(false)]], ['Hop']);
const fish = (f, dy) => svg(84, 52, pt(`M58 26 L80 ${10 + dy} L80 ${42 - dy}Z`, f) + el(36, 26, 30, 18, f) + el(22, 22, 4, 5, C.navy, none) + pt('M12 32 Q18 36 22 32') + pt('M42 14 Q50 26 42 38', 'none', `stroke="${C.white}" stroke-width="3"`));
sprite('Fish', ['animals'], 84, 52, [['a', fish(C.ember, 0)], ['b', fish(C.ember, 6)], ['blue', fish(C.sky, 0)]], ['Splash']);
const butter = (c, k) => svg(90, 70, `<g transform="translate(45 0) scale(${k} 1) translate(-45 0)">${el(24, 24, 19, 17, c)}${el(66, 24, 19, 17, c)}${el(28, 50, 14, 13, C.gold)}${el(62, 50, 14, 13, C.gold)}</g>${el(45, 36, 5, 24, C.navy)}`);
sprite('Butterfly', ['animals'], 90, 70, [['open', butter(C.sky, 1)], ['closing', butter(C.sky, 0.6)]], ['Pop']);

// ------------------------------------------------------------------ things
const flame = (k, tilt) => pt(`M50 ${70 - 60 * k} Q${74 + tilt} ${50} 66 78 Q50 92 34 78 Q${26 + tilt} 50 50 ${70 - 60 * k}Z`, C.ember) + pt(`M50 ${76 - 34 * k} Q${62 + tilt} 66 58 80 Q50 86 42 80 Q${38 + tilt} 66 50 ${76 - 34 * k}Z`, C.gold, none);
const logs = pt('M20 92 L80 78 M20 78 L80 92', 'none', `stroke="${C.dark}" stroke-width="11"`);
sprite('Campfire', ['camp'], 100, 100, [['one', svg(100, 100, logs + flame(1, 4))], ['two', svg(100, 100, logs + flame(0.85, -6))], ['three', svg(100, 100, logs + flame(0.95, 8))], ['out', svg(100, 100, logs)]], ['Crackle']);
const tent = open => svg(130, 100, pt('M65 8 L124 92 L6 92Z', C.ember) + pt('M65 8 L92 92 L38 92Z', open ? C.navy : '#D9582A') + (open ? pt('M65 8 L46 92 L30 92Z', C.cream) : pt('M65 8 L65 92')) + pt('M65 8 L65 0'));
sprite('Tent', ['camp'], 130, 100, [['closed', tent(false)], ['open', tent(true)]], ['Zip']);
const two = (name, tags, w, h, a, b, sounds, names = ['a', 'b']) => sprite(name, tags, w, h, [[names[0], svg(w, h, a)], [names[1], svg(w, h, b)]], sounds);
two('Marshmallow', ['camp', 'food'], 48, 48, rc(8, 10, 32, 28, 9, C.white) + pt('M12 18 Q24 24 36 18', 'none', `stroke="${C.light}" stroke-width="3"`), rc(8, 10, 32, 28, 9, C.tan) + pt('M12 18 Q24 24 36 18', 'none', `stroke="${C.brown}" stroke-width="3"`), ['Pop'], ['white', 'toasted']);
const acorn = c => pt('M10 24 Q24 60 38 24Z', c) + pt('M6 24 Q24 -2 42 24Z', C.dark) + pt('M24 10 L24 3');
two('Acorn', ['forest'], 48, 56, acorn('#C98B4B'), acorn(C.gold), ['Pop'], ['brown', 'golden']);
const star = (n, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const q = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${(n + q * Math.cos(a)).toFixed(1)} ${(n + q * Math.sin(a)).toFixed(1)} `; } return `${d}Z`; };
two('Star', ['sky'], 60, 60, pt(star(30, 26), C.gold), pt(star(30, 20), '#FFE58A'), ['Sparkle'], ['big', 'small']);
two('Moon', ['sky'], 70, 70, el(35, 35, 28, 28, '#F5EFCB') + el(26, 28, 5, 5, '#DDD3A0', none) + el(44, 42, 7, 7, '#DDD3A0', none), pt('M44 8 A28 28 0 1 0 60 48 A24 24 0 0 1 44 8Z', '#F5EFCB'), ['Night Owl'], ['full', 'crescent']);
const rays = k => Array.from({length: 8}, (_, i) => { const a = (i + k) * Math.PI / 4; return `M${45 + 28 * Math.cos(a)} ${45 + 28 * Math.sin(a)} L${45 + 40 * Math.cos(a)} ${45 + 40 * Math.sin(a)}`; }).join(' ');
two('Sun', ['sky'], 90, 90, pt(rays(0), 'none', `stroke="${C.gold}" stroke-width="6"`) + el(45, 45, 22, 22, C.gold), pt(rays(0.5), 'none', `stroke="${C.gold}" stroke-width="6"`) + el(45, 45, 22, 22, C.gold), ['Sparkle']);
const cloud = c => pt('M26 56 Q4 54 10 38 Q14 26 30 30 Q36 8 58 14 Q74 16 76 32 Q100 28 98 46 Q96 58 80 56Z', c);
two('Cloud', ['sky'], 108, 64, cloud(C.white), cloud('#A9B4C0'), ['Wind'], ['white', 'storm']);
const tree = (c, k) => rc(44, 84, 14, 34, 3, C.brown) + pt(`M51 4 L${84 + k} 46 L18 46Z`, c) + pt(`M51 28 L${92 + k} 88 L10 88Z`, c);
two('Pine Tree', ['forest'], 104, 122, tree(C.green, 0), tree(C.green, 5), ['Wind']);
const oak = c => rc(46, 66, 16, 46, 3, C.brown) + el(34, 48, 26, 24, c) + el(74, 48, 26, 24, c) + el(54, 32, 30, 28, c);
two('Oak Tree', ['forest'], 108, 116, oak(C.leaf), oak('#E08A3C'), ['Wind'], ['summer', 'autumn']);
const rock = pt('M8 48 L16 20 L38 8 L62 18 L72 48Z', C.grey) + pt('M38 8 L34 28 L16 20 M34 28 L50 48');
two('Rock', ['forest'], 80, 56, rock, pt('M8 48 L20 26 L34 36 L30 48Z M40 48 L46 24 L66 30 L72 48Z', C.grey), ['Thud'], ['whole', 'broken']);
const shroom = c => rc(22, 32, 16, 24, 6, C.cream) + pt('M4 34 Q8 4 30 4 Q52 4 56 34Z', c) + el(20, 20, 5, 5, C.white, none) + el(38, 16, 4, 4, C.white, none) + el(44, 28, 3, 3, C.white, none);
two('Mushroom', ['forest'], 60, 60, shroom(C.red), shroom(C.purple), ['Pop'], ['red', 'purple']);
const flower = c => pt('M30 40 L30 74', 'none', `stroke="${C.leaf}" stroke-width="5"`) + [0, 72, 144, 216, 288].map(d => `<ellipse cx="30" cy="14" rx="9" ry="13" fill="${c}" ${S} transform="rotate(${d} 30 28)"/>`).join('') + el(30, 28, 8, 8, C.gold);
two('Flower', ['forest'], 60, 78, flower(C.pink), flower(C.sky), ['Pop'], ['pink', 'blue']);
const pack = o => rc(14, 22, 56, 58, 14, C.green) + pt('M26 22 Q42 0 58 22') + rc(24, 48, 36, 24, 6, C.leaf) + (o ? pt('M14 32 Q42 4 70 32Z', C.navy) : pt('M14 34 L70 34'));
two('Backpack', ['camp'], 84, 86, pack(false), pack(true), ['Zip'], ['closed', 'open']);
const lantern = on => (on ? el(32, 44, 30, 30, '#FFF2A8', 'stroke="none" opacity="0.6"') : '') + pt('M18 22 Q32 2 46 22') + rc(16, 22, 32, 8, 3, C.navy) + rc(20, 30, 24, 30, 4, on ? C.gold : C.light) + rc(14, 60, 36, 9, 3, C.navy);
two('Lantern', ['camp'], 64, 76, lantern(false), lantern(true), ['Click'], ['off', 'on']);
const chest = o => rc(8, 34, 74, 38, 4, C.brown) + (o ? pt('M8 30 L16 6 L74 6 L82 30Z', C.dark) + el(30, 34, 8, 6, C.gold) + el(48, 32, 9, 7, C.gold) + el(62, 35, 7, 5, C.gold) : pt('M8 36 Q8 14 24 14 L66 14 Q82 14 82 36Z', C.dark)) + rc(39, 40, 12, 14, 3, C.gold);
two('Chest', ['adventure'], 90, 78, chest(false), chest(true), ['Unlock'], ['closed', 'open']);
const key = c => el(18, 20, 13, 13, c) + el(18, 20, 5, 5, C.cream) + pt('M31 20 L64 20 M54 20 L54 30 M62 20 L62 32', 'none', `stroke="${C.navy}" stroke-width="9"`) + pt('M31 20 L64 20 M54 20 L54 29 M62 20 L62 31', 'none', `stroke="${c}" stroke-width="4.5"`);
two('Key', ['adventure'], 72, 40, key(C.gold), key(C.light), ['Sparkle'], ['gold', 'silver']);
const door = o => rc(6, 6, 58, 94, 6, C.dark) + (o ? rc(12, 12, 46, 88, 3, C.navy) + pt('M12 12 L26 22 L26 94 L12 100Z', C.brown) : rc(12, 12, 46, 88, 3, C.brown) + el(49, 58, 4, 4, C.gold));
two('Door', ['adventure'], 70, 104, door(false), door(true), ['Unlock'], ['closed', 'open']);
const flag = (c, k) => pt('M12 98 L12 6', 'none', `stroke="${C.dark}" stroke-width="6"`) + pt(`M14 10 Q${34} ${10 + k} 62 14 Q50 26 62 40 Q34 ${44 + k} 14 40Z`, c);
two('Flag', ['adventure'], 68, 102, flag(C.ember, -6), flag(C.ember, 8), ['Cheer']);
const plat = c => rc(3, 10, 134, 20, 5, C.brown) + rc(3, 4, 134, 11, 5, c);
two('Platform', ['adventure'], 140, 34, plat(C.leaf), plat(C.light), ['Thud'], ['grass', 'snow']);
two('Ground', ['adventure'], 480, 44, rc(-4, 12, 488, 40, 0, C.brown, none) + rc(-4, 4, 488, 14, 0, C.leaf, none), rc(-4, 12, 488, 40, 0, C.grey, none) + rc(-4, 4, 488, 14, 0, C.white, none), ['Thud'], ['grass', 'snow']);
two('Wall', ['adventure'], 34, 140, rc(3, 3, 28, 134, 4, C.grey) + pt('M3 36 L31 36 M3 70 L31 70 M3 104 L31 104'), rc(3, 3, 28, 134, 4, C.brown) + pt('M3 36 L31 36 M3 70 L31 70 M3 104 L31 104'), ['Thud'], ['stone', 'wood']);
const lava = k => pt(`M2 30 L2 14 Q18 ${4 + k} 34 14 T66 14 T98 14 T130 14 L130 30Z`, C.red) + pt(`M8 22 Q22 ${14 + k} 36 22 M70 22 Q84 ${14 + k} 98 22`, 'none', `stroke="${C.gold}" stroke-width="3"`);
two('Lava', ['adventure'], 132, 34, lava(0), lava(6), ['Sizzle']);
two('Ball', ['games'], 50, 50, el(25, 25, 21, 21, C.ember) + pt('M6 20 Q25 34 44 20'), el(25, 25, 21, 21, C.sky) + pt('M6 20 Q25 34 44 20'), ['Boing'], ['orange', 'blue']);
two('Paddle', ['games'], 110, 24, rc(4, 4, 102, 16, 8, C.green), rc(4, 4, 102, 16, 8, C.ember), ['Boing'], ['green', 'orange']);
two('Basket', ['games'], 90, 64, pt('M8 20 L82 20 L70 58 L20 58Z', C.tan) + pt('M14 34 L76 34 M18 46 L72 46 M32 20 L36 58 M58 20 L54 58') + pt('M20 20 Q45 -12 70 20'), pt('M8 20 L82 20 L70 58 L20 58Z', C.gold) + pt('M14 34 L76 34 M18 46 L72 46') + pt('M20 20 Q45 -12 70 20'), ['Pop']);
const ship = f => pt('M35 4 Q56 26 52 62 L18 62 Q14 26 35 4Z', C.light) + el(35, 32, 9, 9, C.sky) + pt('M18 46 L4 70 L20 62Z M52 46 L66 70 L50 62Z', C.ember) + (f ? pt('M26 64 L35 86 L44 64Z', C.gold) : '');
two('Rocket', ['games'], 70, 90, ship(false), ship(true), ['Zap'], ['still', 'flying']);
two('Spark', ['games'], 20, 32, el(10, 16, 6, 13, C.gold), el(10, 16, 6, 13, C.sky), ['Zap'], ['gold', 'blue']);
two('Particle', ['games'], 16, 16, el(8, 8, 6, 6, C.gold, none), el(8, 8, 6, 6, C.ember, none), ['Pop'], ['gold', 'orange']);
const heart = c => pt('M30 52 Q2 30 8 16 Q18 0 30 16 Q42 0 52 16 Q58 30 30 52Z', c);
two('Heart', ['games'], 60, 58, heart(C.red), heart(C.light), ['Pop'], ['full', 'empty']);
const ghost = k => pt(`M10 78 L10 34 Q12 6 38 6 Q64 6 66 34 L66 78 L${56 + k} 68 L47 78 L38 68 L29 78 L${20 + k} 68Z`, C.white) + el(29, 34, 4, 6, C.navy, none) + el(47, 34, 4, 6, C.navy, none) + el(38, 48, 5, 4, C.navy, none);
two('Ghost', ['adventure'], 76, 84, ghost(0), ghost(5), ['Night Owl']);
const drum = h => rc(10, 26, 70, 42, 6, C.red) + el(45, 26, 35, 12, C.cream) + pt('M12 40 L28 66 L45 40 L62 66 L78 40') + (h ? pt('M20 2 L40 22 M72 2 L52 22', 'none', `stroke="${C.dark}" stroke-width="5"`) : pt('M6 6 L24 12 M84 6 L66 12', 'none', `stroke="${C.dark}" stroke-width="5"`));
two('Drum', ['music'], 90, 74, drum(false), drum(true), ['Drum Hit'], ['still', 'hit']);
const guitar = c => el(34, 78, 26, 24, c) + el(34, 50, 19, 18, c) + el(34, 68, 9, 9, C.navy) + rc(29, 2, 10, 56, 2, C.dark) + pt('M32 6 L32 90 M36 6 L36 90', 'none', `stroke="${C.cream}" stroke-width="1"`);
two('Guitar', ['music'], 68, 106, guitar('#D98B45'), guitar(C.sky), ['Strum'], ['wood', 'blue']);
const pianoKey = c => rc(4, 4, 38, 92, 5, c);
two('Piano Key', ['music'], 46, 100, pianoKey(C.white), pianoKey(C.gold), ['Note'], ['up', 'down']);
const note = c => el(18, 50, 13, 10, c) + pt('M30 48 L30 8 Q46 10 46 26', 'none', `stroke="${C.navy}" stroke-width="5"`);
two('Note', ['music'], 54, 64, note(C.navy), note(C.ember), ['Note'], ['dark', 'orange']);
const pencil = c => pt('M6 58 L10 42 L46 6 L58 18 L22 54Z', c) + pt('M6 58 L10 42 L22 54Z', C.tan);
two('Pencil', ['art'], 64, 64, pencil(C.gold), pencil(C.sky), ['Click'], ['yellow', 'blue']);
two('Paint Dot', ['art'], 40, 40, el(20, 20, 16, 16, C.ember), el(20, 20, 16, 16, C.sky), ['Pop'], ['orange', 'blue']);
const btn = (c, t) => rc(4, 4, 122, 44, 14, c) + t;
sprite('Button', ['games'], 130, 52, [
    ['play', svg(130, 52, btn(C.ember, pt('M54 14 L80 26 L54 38Z', C.cream)))], ['help', svg(130, 52, btn(C.sky, pt('M56 20 Q58 11 66 12 Q76 14 72 23 Q66 26 66 31 M66 38 L66 38.5', 'none', `stroke="${C.navy}" stroke-width="5"`)))],
    ['back', svg(130, 52, btn(C.cream, pt('M74 14 L52 26 L74 38', 'none', `stroke="${C.navy}" stroke-width="5"`)))], ['sound on', svg(130, 52, btn(C.leaf, pt('M50 21 L50 31 L58 31 L68 39 L68 13 L58 21Z', C.cream) + pt('M74 19 Q80 26 74 33')))],
    ['sound off', svg(130, 52, btn(C.grey, pt('M50 21 L50 31 L58 31 L68 39 L68 13 L58 21Z', C.cream) + pt('M74 19 L84 33 M84 19 L74 33')))]
], ['Click']);
const arrow = c => pt('M6 24 L36 24 L36 8 L62 32 L36 56 L36 40 L6 40Z', c);
two('Arrow', ['games'], 68, 64, arrow(C.ember), arrow(C.sky), ['Click'], ['orange', 'blue']);
const canoe = k => pt(`M4 ${22 + k} Q60 ${66 + k} 116 ${22 + k} Q60 ${36 + k} 4 ${22 + k}Z`, C.red) + pt(`M40 4 L70 ${46 + k}`, 'none', `stroke="${C.dark}" stroke-width="5"`);
two('Canoe', ['camp'], 120, 62, canoe(0), canoe(4), ['Splash']);
const dice = n => { const p = {1: [[30, 30]], 2: [[18, 18], [42, 42]], 3: [[18, 18], [30, 30], [42, 42]], 4: [[18, 18], [42, 18], [18, 42], [42, 42]], 5: [[18, 18], [42, 18], [30, 30], [18, 42], [42, 42]], 6: [[18, 16], [42, 16], [18, 30], [42, 30], [18, 44], [42, 44]]}[n]; return svg(60, 60, rc(4, 4, 52, 52, 10, C.white) + p.map(([x, y]) => el(x, y, 4.5, 4.5, C.navy, none)).join('')); };
sprite('Dice', ['games'], 60, 60, [1, 2, 3, 4, 5, 6].map(n => [`${n}`, dice(n)]), ['Click']);
two('Bar', ['art'], 34, 100, rc(3, 3, 28, 94, 3, C.sky), rc(3, 3, 28, 94, 3, C.ember), ['Pop'], ['blue', 'orange']);
two('Map', ['adventure'], 90, 70, pt('M6 10 L32 4 L58 12 L84 6 L84 58 L58 66 L32 58 L6 64Z', C.tan) + pt('M18 48 Q30 30 44 40 T72 22', 'none', `stroke="${C.red}" stroke-width="3" stroke-dasharray="4 6"`), pt('M6 10 L32 4 L58 12 L84 6 L84 58 L58 66 L32 58 L6 64Z', C.tan) + pt('M62 18 L74 30 M74 18 L62 30', 'none', `stroke="${C.red}" stroke-width="4"`), ['Click']);

// ------------------------------------------------------------------ backdrops, 480 x 360
const scene = b => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">${b}</svg>`;
const f = (d, c) => `<path d="${d}" fill="${c}"/>`;
const bg = c => `<rect width="480" height="360" fill="${c}"/>`;
const pines = (y, c, n = 9) => Array.from({length: n}, (_, i) => { const x = i * 480 / (n - 1); const h = 70 + (i * 37 % 40); return f(`M${x} ${y - h} L${x + 30} ${y} L${x - 30} ${y}Z`, c); }).join('');
const dots = (n, c, r, top = 200) => Array.from({length: n}, (_, i) => `<circle cx="${(i * 97 + 31) % 480}" cy="${(i * 61 + 17) % top}" r="${r}" fill="${c}"/>`).join('');
const hill = (y, c) => f(`M0 ${y} Q120 ${y - 50} 240 ${y} T480 ${y} L480 360 L0 360Z`, c);
const backdrops = [
    ['Camp Day', bg('#BFE6F5') + hill(230, '#8CC79B') + pines(250, C.green) + f('M0 250 H480 V360 H0Z', C.leaf)],
    ['Camp Night', bg('#16233A') + dots(40, C.cream, 1.6) + '<circle cx="400" cy="70" r="28" fill="#F5EFCB"/>' + pines(250, '#0E3A33') + f('M0 250 H480 V360 H0Z', '#1C4A3D')],
    ['Sunset', bg('#F9B27C') + f('M0 120 H480 V230 H0Z', '#F28B5B') + '<circle cx="240" cy="220" r="50" fill="#FFE08A"/>' + hill(240, '#7A3F5C') + pines(270, '#4A2744') + f('M0 270 H480 V360 H0Z', '#3A2038')],
    ['Forest', bg('#CFE8D5') + pines(200, '#7FB596', 11) + pines(270, '#3F8465') + f('M0 270 H480 V360 H0Z', '#6B8F4E')],
    ['Lake', bg('#C9ECF7') + hill(180, '#7DB58F') + f('M0 190 H480 V360 H0Z', '#4FA3C7') + f('M60 230 h80 v4 h-80Z M260 270 h110 v4 h-110Z M130 320 h90 v4 h-90Z', '#A8DBEE')],
    ['Mountain', bg('#D6ECF5') + f('M60 260 L190 70 L320 260Z', '#7D8FA0') + f('M190 70 L230 128 L200 118 L176 134 L152 126Z', '#fff') + f('M230 260 L350 110 L470 260Z', '#94A5B4') + f('M0 255 H480 V360 H0Z', C.leaf)],
    ['Cave', bg('#2B2535') + f('M0 0 H480 V60 L420 100 L360 50 L300 110 L230 50 L170 120 L100 55 L40 105 L0 60Z', '#1A1622') + f('M0 300 Q240 260 480 300 V360 H0Z', '#1A1622')],
    ['Meadow', bg('#D9F2FA') + hill(200, '#A8D58B') + hill(260, '#86C06C') + dots(24, C.pink, 4, 360).replace(/cy="(\d+)"/g, (_, n) => `cy="${270 + n % 80}"`)],
    ['Snow', bg('#DCE9F2') + hill(230, '#F4F9FC') + pines(250, '#7FA3A8') + f('M0 250 H480 V360 H0Z', '#fff') + dots(40, '#fff', 3, 240)],
    ['Beach', bg('#BDE9F7') + f('M0 180 H480 V260 H0Z', '#45A7C9') + f('M0 250 Q240 225 480 250 V360 H0Z', '#F3DDA9')],
    ['Space', bg('#0D1324') + dots(80, '#fff', 1.4, 360) + '<circle cx="390" cy="90" r="42" fill="#C96F4A"/><ellipse cx="390" cy="90" rx="68" ry="10" fill="none" stroke="#E8C39E" stroke-width="5"/>'],
    ['Lodge', bg('#A9744B') + Array.from({length: 7}, (_, i) => `<rect y="${i * 38}" width="480" height="3" fill="#7F5334"/>`).join('') + '<rect x="180" y="60" width="120" height="100" fill="#8FCBE4" stroke="#5A3825" stroke-width="8"/>' + f('M0 265 H480 V360 H0Z', '#7F5334')],
    ['Stage Lights', bg('#2A1E3F') + f('M100 0 L30 290 H200Z', '#ffffff22') + f('M380 0 L280 290 H450Z', '#ffffff22') + f('M0 290 H480 V360 H0Z', '#6B4A34')],
    ['River', bg('#CDEBF3') + hill(170, '#8CC79B') + f('M0 180 H480 V360 H0Z', '#7DBB73') + f('M200 180 Q260 240 180 300 T220 360 H340 Q280 320 330 270 T260 180Z', '#4FA3C7')],
    ['Bridge', bg('#CDEBF3') + f('M0 220 H120 V360 H0Z M360 220 H480 V360 H360Z', '#7DBB73') + f('M120 300 H360 V360 H120Z', '#4FA3C7') + '<path d="M120 220 Q240 260 360 220" fill="none" stroke="#5A3825" stroke-width="12"/>'],
    ['Desert', bg('#FBE3B5') + '<circle cx="90" cy="70" r="30" fill="#F7B731"/>' + hill(240, '#E5B56F') + hill(290, '#D39C53')],
    ['Rainy Day', bg('#8FA3B3') + Array.from({length: 50}, (_, i) => `<path d="M${(i * 83) % 480} ${(i * 47) % 260} l-6 18" stroke="#DCE9F2" stroke-width="2"/>`).join('') + f('M0 260 H480 V360 H0Z', '#5F7F63')],
    ['Paper', bg('#FFFDF6') + Array.from({length: 11}, (_, i) => `<rect y="${30 + i * 30}" width="480" height="1.5" fill="#D9E6EE"/>`).join('')],
    ['Grid', bg('#FFFDF6') + Array.from({length: 23}, (_, i) => `<path d="M${20 + i * 20} 0 V360" stroke="#E2E8EC" stroke-width="1"/>`).join('') + Array.from({length: 17}, (_, i) => `<path d="M0 ${20 + i * 20} H480" stroke="#E2E8EC" stroke-width="1"/>`).join('') + '<path d="M240 0 V360 M0 180 H480" stroke="#1B2A41" stroke-width="2"/>'],
    ['Plain Cream', bg(C.cream)], ['Plain Sky', bg(C.sky)], ['Plain Navy', bg(C.navy)],
    ['Title', bg(C.green) + pines(330, '#174A3C') + '<rect x="70" y="90" width="340" height="110" rx="18" fill="#FFF6E5"/>' + f('M0 330 H480 V360 H0Z', '#174A3C')],
    ['You Win', bg(C.gold) + dots(40, '#fff', 5, 360) + '<path d="M170 110 H310 V170 Q310 230 240 230 Q170 230 170 170Z M225 230 H255 V265 H290 V282 H190 V265 H225Z" fill="#F26B3A"/>'],
    ['Game Over', bg(C.navy) + '<path d="M170 130 L220 180 M220 130 L170 180 M260 130 L310 180 M310 130 L260 180 M180 250 Q240 205 300 250" stroke="#FFF6E5" stroke-width="12" fill="none"/>'],
    ['Help', bg('#D9F2FA') + '<rect x="60" y="50" width="360" height="260" rx="18" fill="#FFFDF6"/>']
];

// ------------------------------------------------------------------ sounds, 22050 Hz mono 16-bit WAV
const RATE = 22050;
const wav = (seconds, fn) => {
    const n = Math.floor(seconds * RATE);
    const b = Buffer.alloc(44 + n * 2);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28);
    b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) {
        const t = i / RATE;
        const edge = Math.min(1, i / 60, (n - i) / 200);
        b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, fn(t, i) * edge)) * 26000), 44 + i * 2);
    }
    return b;
};
let noiseState = 1;
const noise = () => { noiseState = (noiseState * 16807) % 2147483647; return noiseState / 1073741823.5 - 1; };
const sin = (hz, t) => Math.sin(2 * Math.PI * hz * t);
const env = (t, k) => Math.exp(-t * k);
const sweep = (a, b, d) => t => Math.sin(2 * Math.PI * (a * t + (b - a) * t * t / (2 * d)));
const tune = (notes, len, k = 5) => t => { const i = Math.min(notes.length - 1, Math.floor(t / len)); const u = t - i * len; return (sin(notes[i], u) * 0.6 + sin(notes[i] * 2, u) * 0.2) * env(u, k); };
let low = 0;
const soft = a => { low += (noise() - low) * a; return low; };
const sounds = [
    ['Pop', ['effects'], 0.12, t => sweep(700, 250, 0.12)(t) * env(t, 25)], ['Hop', ['effects'], 0.22, t => sweep(260, 620, 0.22)(t) * env(t, 8) * 0.8],
    ['Jump', ['effects'], 0.3, t => sweep(220, 880, 0.3)(t) * env(t, 6) * 0.8], ['Boing', ['effects'], 0.45, t => sin(180 + 60 * Math.sin(t * 50), t) * env(t, 6)],
    ['Sparkle', ['effects'], 0.6, tune([1047, 1319, 1568, 2093], 0.1, 7)], ['Coin', ['effects'], 0.4, tune([988, 1319], 0.09, 6)],
    ['Zap', ['effects'], 0.25, t => sweep(1400, 200, 0.25)(t) * env(t, 9)], ['Thud', ['effects'], 0.3, t => (sin(80, t) + noise() * 0.15) * env(t, 16)],
    ['Click', ['effects'], 0.05, t => noise() * env(t, 90)], ['Splash', ['nature'], 0.7, t => soft(0.4) * env(t, 5) * 2], ['Sizzle', ['nature'], 0.8, t => noise() * env(t, 4) * 0.4],
    ['Whoosh', ['effects'], 0.5, t => soft(0.25) * Math.sin(Math.PI * t / 0.5) * 2], ['Zip', ['effects'], 0.3, t => noise() * Math.abs(sin(40, t)) * 0.4], ['Unlock', ['effects'], 0.5, t => (t < 0.1 ? noise() * 0.4 : sin(660, t) * env(t - 0.1, 8))],
    ['Oops', ['effects'], 0.6, t => sweep(420, 140, 0.6)(t) * 0.7], ['Hurt', ['effects'], 0.35, t => sweep(500, 160, 0.35)(t) * Math.sign(sin(30, t)) * 0.5], ['Explosion', ['effects'], 0.9, t => soft(0.18) * env(t, 4) * 3],
    ['Cheer', ['music'], 1, tune([523, 659, 784, 1047], 0.15, 3)], ['Win', ['music'], 1.4, tune([523, 523, 784, 659, 1047], 0.2, 2.5)], ['Lose', ['music'], 1.2, tune([392, 349, 311, 262], 0.28, 2.5)],
    ['Level Up', ['music'], 0.8, tune([440, 554, 659, 880], 0.14, 4)], ['Alert', ['effects'], 0.4, tune([880, 880], 0.18, 9)], ['Tick', ['effects'], 0.06, t => sin(1200, t) * env(t, 60)], ['Bell', ['music'], 1.6, t => (sin(660, t) * 0.5 + sin(1660, t) * 0.25 + sin(2540, t) * 0.15) * env(t, 2.8)],
    ['Night Owl', ['nature'], 1.1, t => (t < 0.35 || (t > 0.5 && t < 1.0)) ? sin(330 - 40 * t, t) * 0.7 : 0], ['Cricket', ['nature'], 1, t => sin(4200, t) * (sin(24, t) > 0 ? 0.3 : 0) * (t % 0.5 < 0.3 ? 1 : 0)], ['Crackle', ['nature'], 1.5, () => (noise() > 0.995 ? noise() : 0) + soft(0.05) * 0.8],
    ['Wind', ['nature'], 2, t => soft(0.04) * (1.6 + Math.sin(t * 3)) * 1.5], ['Rain', ['nature'], 2, () => noise() * 0.16], ['River', ['nature'], 2, t => soft(0.2) * (0.7 + 0.2 * Math.sin(t * 9))], ['Bird', ['nature'], 0.7, t => sin(2400 + 700 * Math.sin(t * 40), t) * (t % 0.25 < 0.15 ? 0.4 : 0)],
    ['Footstep', ['effects'], 0.14, t => soft(0.3) * env(t, 30) * 3], ['Drum Hit', ['music'], 0.35, t => (sin(150 * env(t, 6) + 50, t) + noise() * 0.12) * env(t, 10)], ['Snare', ['music'], 0.25, t => (noise() * 0.6 + sin(190, t) * 0.4) * env(t, 16)], ['Hi Hat', ['music'], 0.1, t => noise() * env(t, 50) * 0.5],
    ['Strum', ['music'], 1.2, t => [196, 247, 294, 392].reduce((s, h, i) => s + (t > i * 0.03 ? sin(h, t) * env(t - i * 0.03, 3.5) : 0), 0) * 0.28], ['Note', ['music'], 0.7, t => (sin(523, t) * 0.7 + sin(1046, t) * 0.2) * env(t, 4)], ['Bass', ['music'], 0.6, t => Math.tanh(sin(98, t) * 2) * env(t, 4) * 0.7],
    ['Camp Song', ['music'], 4, tune([392, 440, 494, 392, 392, 440, 494, 392, 494, 523, 587, 587, 494, 523, 587, 587], 0.25, 4)], ['Adventure Loop', ['music'], 4, t => tune([262, 330, 392, 330, 294, 349, 440, 349], 0.25, 4)(t % 2) * 0.7 + sin(t % 1 < 0.5 ? 131 : 147, t) * 0.2],
    ['Calm Loop', ['music'], 4, t => tune([330, 392, 440, 392], 0.5, 2)(t % 2) * 0.6], ['Laser', ['effects'], 0.2, t => Math.sign(sweep(1800, 300, 0.2)(t)) * env(t, 12) * 0.35]
];

// ------------------------------------------------------------------ write
const soundIndex = {};
const soundList = sounds.map(([name, tags, seconds, fn]) => {
    noiseState = 1; low = 0;
    const data = wav(seconds, fn);
    const md5 = save(data, 'wav');
    return (soundIndex[name] = {name, tags, assetId: md5, dataFormat: 'wav', format: '', md5ext: `${md5}.wav`, sampleCount: (data.length - 44) / 2, rate: RATE});
});
const costume = (name, text, x, y) => {
    const md5 = save(text, 'svg');
    return {assetId: md5, name, bitmapResolution: 1, md5ext: `${md5}.svg`, dataFormat: 'svg', rotationCenterX: x, rotationCenterY: y};
};
const spriteList = sprites.map(s => ({
    name: s.name, tags: s.tags, isStage: false, variables: {},
    costumes: s.costumes.map(([n, t]) => costume(n, t, s.w / 2, s.h / 2)),
    sounds: s.sounds.map(n => { const {tags, ...rest} = soundIndex[n]; return rest; }), blocks: {}
}));
const costumeList = spriteList.flatMap(s => s.costumes.map(c => ({...c, name: `${s.name} ${c.name}`, tags: s.tags})));
const backdropList = backdrops.map(([name, b]) => ({...costume(name, scene(b), 240, 180), tags: ['outdoors']}));
const dir = 'src/lib/libraries';
for (const [file, list] of [['sprites', spriteList], ['costumes', costumeList], ['backdrops', backdropList], ['sounds', soundList]]) {
    writeFileSync(`${dir}/${file}.json`, JSON.stringify(list, null, 1));
}
writeFileSync('ASSETS.md', `# Library assets\n\nEvery sprite, backdrop and sound in \`static/library\` is original work, generated by \`scripts/make-library.mjs\`. Copyright (C) 2026 TinyCodeCamp, licensed under GPL-3.0 with this repository.\n\n${spriteList.length} sprites, ${costumeList.length} costumes, ${backdropList.length} backdrops, ${soundList.length} sounds.\n`);
console.log(spriteList.length, 'sprites', costumeList.length, 'costumes', backdropList.length, 'backdrops', soundList.length, 'sounds');
