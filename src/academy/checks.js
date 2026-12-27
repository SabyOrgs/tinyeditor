/**
 * TinyCodeCamp challenge check runner.
 * Copyright (C) 2026 TinyCodeCamp. Licensed under GPL-3.0, like the rest of this editor.
 *
 * Runs a check definition against a COPY of the project in a second, headless VM.
 * Time and randomness are virtual, so results are fast and repeatable.
 */
import VM from 'scratch-vm';
import Renderer from 'scratch-render';
import {BitmapAdapter} from '@turbowarp/scratch-svg-renderer';
import dispatch from 'scratch-vm/src/dispatch/central-dispatch';
import {limitExtensions} from './extensions';

const FRAME_MS = 1000 / 30;
const norm = s => String(s === null || typeof s === 'undefined' ? '' : s).trim().toLowerCase();

/** Deterministic random numbers (mulberry32). */
const makeRandom = seed => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

// ---------------------------------------------------------------- static checks

/** Only blocks attached to a hat or a "define" count, not loose ones. */
const reachable = target => {
    const out = [];
    const blocks = target.blocks || {};
    const walk = (id, ancestors) => {
        let current = id;
        while (current) {
            const b = blocks[current];
            if (!b || Array.isArray(b)) return;
            out.push({id: current, block: b, ancestors});
            const nested = ancestors.concat(b.opcode);
            for (const input of Object.values(b.inputs || {})) {
                for (const part of input.slice(1)) {
                    if (typeof part === 'string') walk(part, nested);
                }
            }
            current = b.next;
        }
    };
    for (const [id, b] of Object.entries(blocks)) {
        if (Array.isArray(b) || !b.topLevel) continue;
        const isHat = /^event_when|^control_start_as_clone$|^procedures_definition/.test(b.opcode) ||
            /_when/.test(b.opcode);
        if (isHat) walk(id, []);
    }
    return out;
};

const pickTargets = (project, name) => project.targets.filter(t => {
    if (!name || name === '*') return true;
    if (norm(name) === 'stage') return t.isStage;
    return !t.isStage && norm(t.name) === norm(name);
});

const staticCheck = (project, c) => {
    const targets = pickTargets(project, c.sprite);
    const all = targets.reduce((acc, t) => acc.concat(reachable(t)), []);
    const wanted = [].concat(c.opcode || []);
    const matches = all.filter(x => wanted.includes(x.block.opcode));
    switch (c.type) {
    case 'block_used':
        return matches.length > 0;
    case 'block_count':
        return matches.length >= (c.min || 1) && matches.length <= (c.max || Infinity);
    case 'block_inside':
        return matches.some(x => x.ancestors.some(a => [].concat(c.inside).includes(a)));
    case 'sprite_exists':
        return targets.length > 0;
    case 'sprite_count':
        return project.targets.filter(t => !t.isStage).length >= c.min;
    case 'costume_count':
        return targets.some(t => t.costumes.length >= c.min);
    case 'variable_exists':
        return project.targets.some(t => Object.values(t.variables || {}).some(v => norm(v[0]) === norm(c.name)));
    case 'variable_count':
        return project.targets.reduce((n, t) => n + Object.keys(t.variables || {}).length, 0) >= c.min;
    case 'list_exists':
        return project.targets.some(t => Object.values(t.lists || {}).some(v => norm(v[0]) === norm(c.name)));
    case 'list_count':
        return project.targets.reduce((n, t) => n + Object.keys(t.lists || {}).length, 0) >= c.min;
    case 'broadcast_matched': {
        const sent = new Set();
        const heard = new Set();
        for (const t of project.targets) {
            for (const {block} of reachable(t)) {
                if (/^event_broadcast/.test(block.opcode)) {
                    const input = block.inputs.BROADCAST_INPUT;
                    if (input && Array.isArray(input[1])) sent.add(norm(input[1][1]));
                }
                if (block.opcode === 'event_whenbroadcastreceived') heard.add(norm(block.fields.BROADCAST_OPTION[0]));
            }
        }
        return [...sent].filter(s => heard.has(s)).length >= (c.min || 1);
    }
    default:
        throw new Error(`Unknown check type: ${c.type}`);
    }
};

// ---------------------------------------------------------------- live run

class Runner {
    constructor (buffer, options) {
        this.buffer = buffer;
        this.options = options;
        this.records = {};
        this.tracks = {};
        this.ran = {};
        this.question = null;
    }

    async open () {
        this.vm = new VM();
        limitExtensions(this.vm);
        this.canvas = document.createElement('canvas');
        this.vm.attachRenderer(new Renderer(this.canvas));
        this.vm.attachStorage(this.options.storage);
        // Without this, a project with a PNG or JPG picture cannot be opened for checking.
        this.vm.attachV2BitmapAdapter(new BitmapAdapter());
        this.vm.setCompatibilityMode(true);
        // The interpreter sends every block through its primitive, so blocks can be counted.
        this.vm.setCompilerOptions({enabled: false});
        this.vm.extensionManager.securityManager = this.options.securityManager;
        const runtime = this.vm.runtime;
        const original = runtime.getOpcodeFunction.bind(runtime);
        runtime.getOpcodeFunction = opcode => {
            const bubble = {looks_sayforsecs: 'looks_say', looks_thinkforsecs: 'looks_think'}[opcode];
            const fn = bubble ? this.timedBubble(original(bubble)) : original(opcode);
            if (!fn) return fn;
            return (args, util, info) => {
                // Blocks that take time are called again every frame. Only their first call counts.
                if (!util || !util.stackTimerNeedsInit || util.stackTimerNeedsInit()) {
                    this.ran[opcode] = (this.ran[opcode] || 0) + 1;
                }
                // A visible sprite asks through its bubble, so the event itself has no text.
                if (opcode === 'sensing_askandwait') this.asked = String(args.QUESTION);
                return fn(args, util, info);
            };
        };
        runtime.on('QUESTION', q => {
            this.question = q;
        });
        await this.vm.loadProject(this.buffer.slice(0));
        await this.picturesReady();
        runtime.currentStepTime = FRAME_MS;
        this.async = Object.keys(this.vm.extensionManager.workerURLs || {}).length > 0;
    }

    /** The usual timed bubbles use a browser timer, which would ignore the virtual clock. */
    timedBubble (say) {
        return (args, util) => {
            if (util.stackTimerNeedsInit()) {
                say(args, util);
                util.startStackTimer(Math.max(0, 1000 * Number(args.SECS)) || 0);
                util.yield();
            } else if (util.stackTimerFinished()) {
                say({MESSAGE: ''}, util);
            } else {
                util.yield();
            }
        };
    }

    /** Vector pictures decode in the background. Touching is only right once they are there. */
    async picturesReady () {
        const until = Date.now() + 5000;
        const waiting = () => (this.vm.renderer._allSkins || [])
            .some(s => s && s._svgImage && s._svgImageLoaded === false);
        while (waiting() && Date.now() < until) await new Promise(resolve => setTimeout(resolve, 10));
    }

    close () {
        try {
            this.vm.stopAll();
            const gl = this.vm.renderer && this.vm.renderer.gl;
            const lose = gl && gl.getExtension('WEBGL_lose_context');
            if (lose) lose.loseContext();
        } catch (e) {
            // The copy is thrown away, so a failed clean-up is harmless.
        }
    }

    /** Swap the clock and random source while the copy runs. */
    install (seed) {
        this.realNow = Date.now;
        this.realRandom = Math.random;
        this.clock = this.realNow.call(Date);
        this.deadline = this.clock + (this.options.timeout || 15000);
        // Each reading moves time slightly, so loops that never redraw still end their frame.
        Date.now = () => {
            this.clock += 0.05;
            return this.clock;
        };
        Math.random = makeRandom(seed);
    }

    uninstall () {
        Date.now = this.realNow;
        Math.random = this.realRandom;
    }

    async frame () {
        if (this.realNow.call(Date) > this.deadline) throw new Error('timeout');
        this.clock += FRAME_MS;
        this.vm.runtime._step();
        this.sample();
        if (this.async) {
            await new Promise(resolve => setTimeout(resolve, 0));
        } else {
            await null;
        }
    }

    async frames (ms) {
        const end = this.clock + ms;
        do {
            await this.frame();
        } while (this.clock < end);
    }

    sample () {
        for (const t of Object.values(this.tracks)) {
            const v = this.get(t.what);
            if (t.values.length === 0 || t.values[t.values.length - 1] !== v) t.values.push(v);
        }
    }

    target (name) {
        const targets = this.vm.runtime.targets;
        if (norm(name) === 'stage') return targets.find(t => t.isStage);
        return targets.find(t => !t.isStage && t.isOriginal && norm(t.sprite.name) === norm(name));
    }

    clones (name) {
        return this.vm.runtime.targets.filter(t => !t.isStage && !t.isOriginal &&
            (!name || name === '*' || norm(t.sprite.name) === norm(name)));
    }

    variable (name, spriteName, type) {
        const pools = spriteName ? [this.target(spriteName)] : this.vm.runtime.targets;
        for (const t of pools) {
            if (!t) continue;
            for (const v of Object.values(t.variables)) {
                if (v.type === type && norm(v.name) === norm(name)) return v;
            }
        }
        return null;
    }

    get (q) {
        if (q.math || q.digits) return this.value(q);
        if (q.stat) {
            const values = (this.tracks[q.of] || {values: []}).values;
            const numbers = values.map(Number).filter(n => !Number.isNaN(n));
            switch (q.stat) {
            case 'distinct': return new Set(values.filter(v => v !== '')).size;
            case 'changes': return Math.max(0, values.length - 1);
            case 'max': return Math.max(...numbers);
            case 'min': return Math.min(...numbers);
            case 'range': return Math.max(...numbers) - Math.min(...numbers);
            case 'joined': return values.join('|');
            default: throw new Error(`Unknown stat: ${q.stat}`);
            }
        }
        const p = q.property;
        if (p === 'variable') {
            const v = this.variable(q.name, q.sprite, '');
            return v ? v.value : null;
        }
        if (p === 'list_length') {
            const v = this.variable(q.name, q.sprite, 'list');
            return v ? v.value.length : null;
        }
        if (p === 'list_item') {
            const v = this.variable(q.name, q.sprite, 'list');
            return v ? v.value[Number(this.value(q.index)) - 1] : null;
        }
        if (p === 'ran') return [].concat(q.opcode).reduce((n, o) => n + (this.ran[o] || 0), 0);
        if (p === 'clones') return this.clones(q.sprite).length;
        if (p === 'question') return this.question === null ? '' : this.question || this.asked || '';
        if (p === 'backdrop') {
            const stage = this.target('stage');
            return stage.getCostumes()[stage.currentCostume].name;
        }
        const t = q.clone ? this.clones(q.sprite)[0] : this.target(q.sprite);
        if (!t) return null;
        switch (p) {
        case 'x': return t.x;
        case 'y': return t.y;
        case 'direction': return t.direction;
        case 'size': return t.size;
        case 'visible': return t.visible;
        case 'volume': return t.volume;
        case 'costume': return t.getCostumes()[t.currentCostume].name;
        case 'costume_number': return t.currentCostume + 1;
        case 'effect': return t.effects[q.name];
        case 'touching': return this.touching(t, q.other);
        case 'bubble': {
            const state = t.getCustomState('Scratch.looks');
            return state && state.text ? state.text : '';
        }
        default: throw new Error(`Unknown property: ${p}`);
        }
    }

    touching (t, other) {
        if (norm(other) === 'edge') return t.isTouchingEdge();
        const o = this.target(other);
        return o ? t.isTouchingSprite(o.sprite.name) : false;
    }

    value (v) {
        if (v === null || typeof v !== 'object') return v;
        if (v.ref) return Number(this.records[v.ref]) === this.records[v.ref] || v.plus ?
            Number(this.records[v.ref]) + (v.plus || 0) : this.records[v.ref];
        if (v.get) return this.get(v.get);
        if (v.math) {
            const [a, b] = [Number(this.value(v.a)), Number(this.value(v.b))];
            return {'+': a + b, '-': a - b, '*': a * b, '/': a / b, 'mod': ((a % b) + b) % b}[v.math];
        }
        if (v.digits) {
            // Pull the numbers out of a question such as "What is 4 x 6?"
            const found = String(this.value(v.digits)).match(/-?\d+(\.\d+)?/g) || [];
            return Number(found[v.index || 0]);
        }
        return v;
    }

    compare (left, op, right, tolerance = 0) {
        const [a, b] = [Number(left), Number(right)];
        const numeric = left !== '' && right !== '' && left !== null && right !== null &&
            typeof left !== 'boolean' && !Number.isNaN(a) && !Number.isNaN(b);
        switch (op) {
        case '>': return numeric && a > b;
        case '<': return numeric && a < b;
        case '>=': return numeric && a >= b;
        case '<=': return numeric && a <= b;
        case 'near': return numeric && Math.abs(a - b) <= tolerance;
        case '==': return numeric ? Math.abs(a - b) <= tolerance : norm(left) === norm(right);
        case '!=': return numeric ? Math.abs(a - b) > tolerance : norm(left) !== norm(right);
        case 'contains': return norm(left).includes(norm(right));
        default: throw new Error(`Unknown comparison: ${op}`);
        }
    }

    test (s) {
        return this.compare(this.get(s), s.op, this.value(s.value), s.tolerance);
    }

    key (key, isDown) {
        this.vm.postIOData('keyboard', {key, isDown});
    }

    mouse (data) {
        this.pointer = Object.assign({x: 0, y: 0, isDown: false}, this.pointer, data);
        this.vm.postIOData('mouse', {
            x: this.pointer.x + 240,
            y: 180 - this.pointer.y,
            canvasWidth: 480,
            canvasHeight: 360,
            isDown: this.pointer.isDown
        });
    }

    /** Returns false as soon as an expectation is not met. */
    async run (steps) {
        for (const s of steps) {
            switch (s.do) {
            case 'green_flag':
                this.question = null;
                this.vm.greenFlag();
                await this.frames(100);
                break;
            case 'stop': this.vm.stopAll(); await this.frame(); break;
            case 'wait_ms': await this.frames(s.ms); break;
            case 'key_down': this.key(s.key, true); await this.frame(); break;
            case 'key_up': this.key(s.key, false); await this.frame(); break;
            case 'key_press':
                this.key(s.key, true);
                await this.frames(s.ms || 100);
                this.key(s.key, false);
                await this.frames(60);
                break;
            case 'mouse_move': this.mouse({x: this.value(s.x), y: this.value(s.y)}); await this.frame(); break;
            case 'mouse_to_sprite': {
                const t = this.target(s.sprite);
                if (!t) return false;
                this.mouse({x: t.x, y: t.y});
                await this.frame();
                break;
            }
            case 'mouse_down': this.mouse({isDown: true}); await this.frame(); break;
            case 'mouse_up': this.mouse({isDown: false}); await this.frame(); break;
            case 'click_sprite': {
                const t = s.clone ? this.clones(s.sprite)[0] : this.target(s.sprite);
                if (!t) return false;
                this.vm.runtime.startHats(t.isStage ? 'event_whenstageclicked' : 'event_whenthisspriteclicked',
                    null, t);
                await this.frames(100);
                break;
            }
            case 'answer': {
                const until = this.clock + (s.timeout_ms || 6000);
                while (this.question === null && this.clock < until) await this.frame();
                if (this.question === null) {
                    if (s.optional) break;
                    return false;
                }
                const text = String(this.value(s.text));
                this.question = null;
                this.vm.runtime.emit('ANSWER', text);
                await this.frames(100);
                break;
            }
            case 'broadcast':
                this.vm.runtime.startHats('event_whenbroadcastreceived', {BROADCAST_OPTION: s.name});
                await this.frames(100);
                break;
            case 'set_variable': {
                const v = this.variable(s.name, s.sprite, '');
                if (!v) return false;
                v.value = this.value(s.value);
                break;
            }
            case 'goto': {
                const t = this.target(s.sprite);
                if (!t) return false;
                t.setXY(Number(this.value(s.x)), Number(this.value(s.y)));
                break;
            }
            case 'goto_sprite': {
                const [t, o] = [this.target(s.sprite), s.clone ? this.clones(s.to)[0] : this.target(s.to)];
                if (!t || !o) return false;
                t.setXY(o.x, o.y);
                break;
            }
            case 'record': this.records[s.as] = this.get(s); break;
            case 'track': this.tracks[s.as] = {what: s, values: []}; this.sample(); break;
            case 'reseed': Math.random = makeRandom(s.seed); break;
            case 'wait_until': {
                const until = this.clock + (s.timeout_ms || 5000);
                while (!this.test(s)) {
                    if (this.clock >= until) return false;
                    await this.frame();
                }
                break;
            }
            case 'repeat':
                for (let i = 0; i < s.times; i++) {
                    if (!await this.run(s.steps)) return false;
                }
                break;
            case 'expect': if (!this.test(s)) return false; break;
            default: throw new Error(`Unknown step: ${s.do}`);
            }
        }
        return true;
    }
}

/**
 * @param {ArrayBuffer} buffer The project file.
 * @param {object} definition Check definition.
 * @param {{storage: object, securityManager: object, pause: Function, resume: Function}} env Shared services.
 * @returns {Promise<Array<{id: string, passed: boolean, error: ?string}>>} One result per check, in order.
 */
const runChecks = async (buffer, definition, env) => {
    const results = [];
    let project = null;
    // Every VM shares one registry of extension services, and the newest VM takes it over.
    // Put the real project's services back afterwards, or its pen and music blocks would stop working.
    const services = Object.assign({}, dispatch.services);
    for (const check of definition.checks) {
        const result = {id: check.id, passed: false, error: null};
        let runner = null;
        let installed = false;
        try {
            runner = new Runner(buffer, {
                storage: env.storage,
                securityManager: env.securityManager,
                timeout: definition.timeout_ms
            });
            if (check.type === 'run' || !project) await runner.open();
            if (!project) project = JSON.parse(runner.vm.toJSON());
            if (check.type === 'run') {
                env.pause();
                runner.install(check.seed || 1);
                installed = true;
                result.passed = await runner.run(check.steps);
            } else {
                result.passed = staticCheck(project, check);
            }
        } catch (e) {
            result.error = String((e && e.message) || e);
        } finally {
            if (installed) {
                runner.uninstall();
                env.resume();
            }
            if (runner && runner.vm) runner.close();
            Object.assign(dispatch.services, services);
        }
        results.push(result);
    }
    return results;
};

export default runChecks;
