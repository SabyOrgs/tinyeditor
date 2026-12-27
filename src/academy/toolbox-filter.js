/**
 * Shows only the blocks a lesson allows, and adds the "Camp Blocks" category.
 * Copyright (C) 2026 TinyCodeCamp. GPL-3.0.
 */
const state = {allowed: null, assembled: []};

const setToolboxOptions = ({allowed, assembled}) => {
    state.allowed = allowed && allowed.length ? new Set(allowed) : null;
    state.assembled = assembled || [];
};

const getAssembled = () => state.assembled;

const escape = s => String(s).replace(/[<>&"']/g, c => `&#${c.charCodeAt(0)};`);

const filterToolbox = xml => {
    if (!state.allowed && !state.assembled.length) return xml;
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const root = doc.documentElement;
    if (state.allowed) {
        for (const category of [...root.querySelectorAll('category')]) {
            // Variables and My Blocks fill themselves; the lesson turns them on by name.
            const custom = category.getAttribute('custom');
            const id = category.getAttribute('id');
            if (custom) {
                const key = custom === 'PROCEDURE' ? 'my_blocks' : 'variables';
                if (!state.allowed.has(key)) category.remove();
                continue;
            }
            for (const child of [...category.children]) {
                if (child.tagName === 'block' && !state.allowed.has(child.getAttribute('type')) &&
                    !state.allowed.has(`${id}_*`)) child.remove();
            }
            if (!category.querySelector('block')) category.remove();
        }
        // Tidy separators left between removed categories.
        let previousWasGap = true;
        for (const child of [...root.children]) {
            const gap = child.tagName === 'sep';
            if (gap && previousWasGap) child.remove();
            else previousWasGap = gap;
        }
    }
    let out = new XMLSerializer().serializeToString(root);
    if (state.assembled.length) {
        const buttons = state.assembled
            .map((b, i) => `<button text="Add: ${escape(b.name)}" callbackKey="CAMP_BLOCK_${i}"></button>`)
            .join('');
        out = out.replace(/<\/xml>\s*$/, `<sep gap="36"/><category name="Camp Blocks" id="campBlocks" ` +
            `colour="#F26B3A" secondaryColour="#C94F22">${buttons}</category></xml>`);
    }
    return out;
};

export {setToolboxOptions, getAssembled, filterToolbox};
