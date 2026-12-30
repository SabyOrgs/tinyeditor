/** TinyCodeCamp static project checks. GPL-3.0. */
export const norm = s => String(s === null || typeof s === 'undefined' ? '' : s).trim().toLowerCase();

// TurboWarp normally shortens IDs during export. A suggested edit needs the original workspace IDs.
export const projectModel = vm => JSON.parse(vm.toJSON(undefined, {allowOptimization: false}));

/** Only blocks attached to a hat or a "define" count, not loose ones. */
const reachable = (target, start) => {
    const seen = new Set();
    const out = [];
    const blocks = target.blocks || {};
    const walk = (id, ancestors) => {
        let current = id;
        while (current && !seen.has(current)) {
            seen.add(current);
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
    if (start) {
        walk(start, []);
        return out;
    }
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

export const staticCheck = (project, c) => {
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

/** Follow the outer stack only. A question inside a branch is not an attachment point. */
const tail = (blocks, id) => {
    const seen = new Set();
    while (blocks[id] && blocks[id].next) {
        if (seen.has(id)) return null;
        seen.add(id);
        id = blocks[id].next;
    }
    return blocks[id] ? id : null;
};

const isAsk = block => block.opcode === 'sensing_askandwait';

/** A branch leading to another question comes before the final answer. Never guess between peers. */
export const questionGap = (project, sprite) => {
    const gaps = [];
    for (const target of pickTargets(project, sprite)) {
        const {blocks} = target;
        const ends = reachable(target).filter(({block}) => isAsk(block) && !block.next);
        if (ends.length !== 1) continue;
        const continuing = [];
        const final = [];
        const endings = [];
        for (const [id, block] of Object.entries(blocks)) {
            if (!block.topLevel || !['control_if', 'control_if_else'].includes(block.opcode)) continue;
            const condition = block.inputs.CONDITION;
            if (!condition || typeof condition[1] !== 'string') continue;
            const last = tail(blocks, id);
            if (!last) continue;
            if (reachable(target, condition[1]).some(x => x.block.opcode === 'sensing_answer')) {
                (isAsk(blocks[last]) ? continuing : final).push({id, last});
            } else if (!block.next && block.opcode === 'control_if_else' &&
                ['SUBSTACK', 'SUBSTACK2'].every(name => {
                    const input = block.inputs[name];
                    return input && typeof input[1] === 'string' &&
                        reachable(target, input[1]).some(x => x.block.opcode === 'looks_switchbackdropto');
                })) {
                endings.push({id, last});
            }
        }
        if (continuing.length > 1 || final.length > 1 || !(continuing.length || final.length)) continue;
        const parts = continuing.concat(final);
        if (final.length && endings.length === 1 && blocks[final[0].last].opcode === 'control_if') {
            parts.push(endings[0]);
        }
        const links = parts.map(({id}, i) => ({from: i ? parts[i - 1].last : ends[0].id, to: id}));
        gaps.push({sprite: target.name, links});
    }
    return gaps.length === 1 ? gaps[0] : null;
};
