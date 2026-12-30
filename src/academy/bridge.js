/**
 * Talks to the page that embeds the editor. The editor holds no login, cookie or child identity.
 * Copyright (C) 2026 TinyCodeCamp. GPL-3.0.
 *
 * Message shape: {v: 1, id, type, payload}
 */
import {getIsShowingProject} from '../reducers/project-state';
import {setProjectUnchanged} from '../reducers/project-changed';
import {setPlayer, setFullScreen} from '../reducers/mode';
import storage from '../lib/storage';
import {projectModel, questionGap} from './model-checks';
import runChecks from './checks';
import {setApprovedCode, toExtensionURL, lockedSecurityManager, limitExtensions, BUILT_IN} from './extensions';
import {setToolboxOptions, getAssembled} from './toolbox-filter';

const VERSION = process.env.ACADEMY_COMMIT || 'development';

class Bridge {
    constructor () {
        this.host = window.parent;
        this.hostOrigin = null;
        this.quiet = true;
        this.lastActivity = 0;
        this.changeTimer = null;
        this.changes = 0;
        this.told = 0;
    }

    /** The host page's origin must be on the build-time list. */
    allowed (origin) {
        const list = (process.env.ACADEMY_HOSTS || '').split(',').map(s => s.trim()).filter(Boolean);
        return list.includes(origin);
    }

    start (vm, store) {
        if (this.vm) return;
        this.vm = vm;
        this.store = store;
        limitExtensions(vm);
        window.addEventListener('message', e => this.receive(e));
        vm.on('PROJECT_CHANGED', () => this.changed());
        for (const name of ['pointerdown', 'keydown']) {
            window.addEventListener(name, () => {
                this.lastActivity = Date.now();
            }, {capture: true, passive: true});
        }
        setInterval(() => {
            const active = Date.now() - this.lastActivity < 60000;
            if (active) this.send('activity', {active});
        }, 30000);
        const unsubscribe = store.subscribe(() => {
            if (getIsShowingProject(store.getState().scratchGui.projectState.loadingState)) {
                unsubscribe();
                this.announce();
            }
        });
        if (getIsShowingProject(store.getState().scratchGui.projectState.loadingState)) this.announce();
    }

    announce () {
        if (this.announced) return;
        this.announced = true;
        // No secrets here, so it is safe to announce to whichever page embeds us.
        if (this.host !== window) this.host.postMessage({v: 1, type: 'ready', payload: {version: VERSION}}, '*');
    }

    send (type, payload = {}, id = null, transfer = []) {
        if (!this.hostOrigin) return;
        this.host.postMessage({v: 1, id, type, payload}, this.hostOrigin, transfer);
    }

    /** The first change is told at once, so the page never says "Saved" while one is waiting. The rest are grouped. */
    changed () {
        if (this.quiet) return;
        this.changes++;
        if (!this.changeTimer) this.tellChanges();
    }

    tellChanges () {
        this.changeTimer = null;
        if (this.told === this.changes) return;
        this.told = this.changes;
        this.send('changed', {changes: this.changes});
        this.changeTimer = setTimeout(() => this.tellChanges(), 250);
    }

    async receive (event) {
        if (event.source !== this.host || !this.allowed(event.origin)) return;
        const message = event.data;
        if (!message || message.v !== 1 || typeof message.type !== 'string') return;
        this.hostOrigin = event.origin;
        const {id, type, payload = {}} = message;
        try {
            switch (type) {
            case 'load': await this.load(payload); this.send('loaded', {}, id); break;
            case 'export': await this.exportProject(id); break;
            case 'run_checks': await this.check(payload, id); break;
            case 'join_answer': {
                const joined = await this.joinAnswer(payload);
                this.send('answer_joined', {joined}, id);
                break;
            }
            case 'export_blocks': this.send('exported_blocks', {blocks: this.ownBlocks()}, id); break;
            case 'control': this.control(payload.action); break;
            case 'panel': window.dispatchEvent(new CustomEvent('academy-panel', {detail: payload.name})); break;
            default: break;
            }
        } catch (e) {
            const reason = String((e && e.message) || e);
            this.send(type === 'load' ? 'load_failed' : 'failed', {reason, request: type}, id);
        }
    }

    async load ({project, allowedBlocks, extensions = [], customBlocks = [], tab}) {
        this.quiet = true;
        const {vm} = this;
        vm.stopAll();
        const scripts = customBlocks.filter(b => b.kind === 'javascript');
        setApprovedCode(scripts.map(b => b.code));
        setToolboxOptions({
            allowed: allowedBlocks,
            assembled: customBlocks.filter(b => b.kind === 'assembled')
        });
        await vm.loadProject(project);
        for (const extension of extensions) {
            if (BUILT_IN.includes(extension) && !vm.extensionManager.isExtensionLoaded(extension)) {
                vm.extensionManager.loadExtensionIdSync(extension);
            }
        }
        for (const block of scripts) {
            const url = toExtensionURL(block.code);
            const present = Object.values(vm.extensionManager.workerURLs || {}).includes(url);
            if (block.palette !== false && !present) await vm.extensionManager.loadExtensionURL(url);
        }
        // Lessons talk about the character that has code, so open that one.
        const size = target => Object.keys(target.blocks._blocks).length;
        const [main] = vm.runtime.targets.filter(t => t.isOriginal && !t.isStage).sort((a, b) => size(b) - size(a));
        if (main && size(main)) vm.setEditingTarget(main.id);
        vm.renderer.draw();
        vm.refreshWorkspace();
        this.store.dispatch(setProjectUnchanged());
        if (tab) window.dispatchEvent(new CustomEvent('academy-panel', {detail: tab}));
        // Loading fires change events of its own; start listening once they have passed.
        await new Promise(resolve => setTimeout(resolve, 400));
        this.quiet = false;
    }

    snapshot () {
        return new Promise(resolve => {
            const timer = setTimeout(() => resolve(null), 2000);
            this.vm.renderer.requestSnapshot(url => {
                clearTimeout(timer);
                resolve(url);
            });
            this.vm.renderer.draw();
        });
    }

    async exportProject (id) {
        // The project is read right here, so it holds every change up to this number and none after it.
        const saving = this.vm.saveProjectSb3('arraybuffer');
        const changes = this.changes;
        this.told = changes;
        clearTimeout(this.changeTimer);
        this.changeTimer = null;
        const project = await saving;
        const thumbnail = await this.snapshot();
        this.send('exported', {project, thumbnail, changes}, id, [project]);
    }

    /** Every "define" script in the project, for admins who build blocks from other blocks. */
    ownBlocks () {
        const found = [];
        for (const target of this.vm.runtime.targets) {
            if (!target.isOriginal) continue;
            const all = target.blocks._blocks;
            for (const start of Object.values(all)) {
                if (start.opcode !== 'procedures_definition') continue;
                const blocks = [];
                const collect = id => {
                    const block = all[id];
                    if (!block || blocks.includes(block)) return;
                    blocks.push(block);
                    for (const input of Object.values(block.inputs)) {
                        collect(input.block);
                        collect(input.shadow);
                    }
                    collect(block.next);
                };
                collect(start.id);
                const prototype = blocks.find(b => b.opcode === 'procedures_prototype');
                found.push({name: prototype ? prototype.mutation.proccode : '', blocks: JSON.parse(JSON.stringify(blocks))});
            }
        }
        return found;
    }

    /** Validate the entire suggestion before making one undoable workspace edit. */
    async joinAnswer ({sprite, links}) {
        const vm = this.vm;
        const target = vm.editingTarget;
        const gap = questionGap(projectModel(vm), sprite);
        if (!gap || !target || target.getName() !== sprite || !Array.isArray(links) ||
            gap.links.length !== links.length ||
            gap.links.some(({from, to}, i) => links[i].from !== from || links[i].to !== to)) return false;
        const Blockly = window.ScratchBlocks;
        const ws = Blockly && Blockly.getMainWorkspace();
        if (!ws || ws.isDragging()) return false;
        const pairs = gap.links.map(({from, to}) => [ws.getBlockById(from), ws.getBlockById(to)]);
        if (pairs.some(([a, b]) => !a || !b || !a.nextConnection || !b.previousConnection ||
            a.getNextBlock() || b.getParent())) return false;
        const group = Blockly.Events.getGroup();
        Blockly.Events.setGroup(true);
        try {
            for (const [a, b] of pairs) a.nextConnection.connect(b.previousConnection);
        } finally {
            Blockly.Events.setGroup(group);
        }
        // Blockly delivers all moves to the VM on its next event flush.
        await new Promise(resolve => setTimeout(resolve, 0));
        return gap.links.every(({from, to}) => target.blocks.getBlock(from).next === to);
    }

    async check (definition, id) {
        const {vm} = this;
        vm.stopAll();
        // Static rules inspect exactly the graph the green flag runs. Only playback needs a second VM.
        const project = projectModel(vm);
        const buffer = definition.checks.some(c => c.type === 'run') ? await vm.saveProjectSb3('arraybuffer') : null;
        const results = await runChecks(buffer, definition, {
            project,
            storage,
            securityManager: lockedSecurityManager,
            pause: () => vm.quit(),
            resume: () => vm.start()
        });
        this.send('check_result', {results, passed: results.every(r => r.passed)}, id);
    }

    control (action) {
        if (action === 'start') {
            this.vm.start();
            this.vm.greenFlag();
        } else if (action === 'stop') {
            this.vm.stopAll();
        } else if (action === 'fullscreen') {
            this.store.dispatch(setFullScreen(true));
        } else if (action === 'edit') {
            this.store.dispatch(setPlayer(false));
        }
    }

    addAssembled (index) {
        const block = getAssembled()[index];
        const target = this.vm.editingTarget;
        if (!block || !target) return;
        // New ids each time, so adding a block twice never clashes.
        const ids = {};
        const fresh = old => (ids[old] = ids[old] || `camp${Math.random().toString(36).slice(2, 12)}`);
        const blocks = JSON.parse(JSON.stringify(block.blocks));
        blocks.forEach(b => {
            b.id = fresh(b.id);
            if (b.next) b.next = fresh(b.next);
            if (b.parent) b.parent = fresh(b.parent);
            for (const input of Object.values(b.inputs || {})) {
                if (input.block) input.block = fresh(input.block);
                if (input.shadow) input.shadow = fresh(input.shadow);
            }
        });
        this.vm.shareBlocksToTarget(blocks, target.id).then(() => this.vm.refreshWorkspace());
    }
}

const bridge = new Bridge();
// Lets the automated lesson tests reach the runner without a host page.
if (process.env.ACADEMY_TEST) window.academyTest = {runChecks, storage, lockedSecurityManager, bridge};

export default bridge;
