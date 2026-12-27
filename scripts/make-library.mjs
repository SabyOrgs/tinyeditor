// Compile named, editable Pixel Camp artwork to the content-addressed Scratch library.
// Run from the editor root with node scripts/make-library.mjs.
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const OUT = 'static/library';
mkdirSync(OUT, {recursive: true});
const {sprites, backdrops} = JSON.parse(readFileSync('scripts/catalog.json', 'utf8'));
const save = (bytes, ext) => {
    const id = createHash('md5').update(bytes).digest('hex');
    writeFileSync(OUT + '/' + id + '.' + ext, bytes);
    return id;
};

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
const costume = (name, key) => {
    const base = 'scripts/pixel-camp/' + key;
    const dataFormat = existsSync(base + '.svg') ? 'svg' : 'png';
    const data = readFileSync(base + '.' + dataFormat);
    const assetId = save(data, dataFormat);
    const bitmapResolution = dataFormat === 'svg' ? 1 : 2;
    const [width, height] = dataFormat === 'svg' ?
        data.toString().match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number) :
        [data.readUInt32BE(16), data.readUInt32BE(20)];
    return {assetId, name, bitmapResolution, md5ext: assetId + '.' + dataFormat, dataFormat,
        rotationCenterX: width / 2, rotationCenterY: height / 2};
};
const spriteList = sprites.map(([name, tags, poses, audio]) => ({
    name, tags, isStage: false, variables: {},
    costumes: poses.map(pose => costume(pose, name + '-' + pose)),
    sounds: audio.map(id => {
        const {tags: ignored, ...sound} = soundIndex[id];
        return sound;
    }), blocks: {}
}));
const costumeList = spriteList.flatMap(s => s.costumes.map(c => ({...c, name: s.name + ' ' + c.name, tags: s.tags})));
const backdropList = backdrops.map(name => ({
    ...costume(name, name), tags: [existsSync('scripts/pixel-camp/' + name + '.png') ? 'outdoors' : 'studio']
}));
for (const [file, list] of Object.entries({sprites: spriteList, costumes: costumeList, backdrops: backdropList, sounds: soundList})) {
    writeFileSync('src/lib/libraries/' + file + '.json', JSON.stringify(list, null, 1));
}
console.log(spriteList.length, 'sprites', costumeList.length, 'costumes', backdropList.length, 'backdrops', soundList.length, 'sounds');

const {tags: backdropTags, ...scene} = backdropList.find(b => b.name === 'Camp Day');
const otter = spriteList.find(s => s.name === 'Otter').costumes[0];
writeFileSync('src/lib/default-project/art.json', JSON.stringify({scene, otter}, null, 4) + '\n');
