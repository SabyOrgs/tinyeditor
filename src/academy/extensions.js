/**
 * Which extensions may exist, and the lock-down for custom JavaScript blocks.
 * Copyright (C) 2026 TinyCodeCamp. GPL-3.0.
 */
const BUILT_IN = ['pen', 'music'];

/** Extension code approved for this project. Exact text match, supplied by the host page. */
const approved = new Set();

const toExtensionURL = code => `data:application/javascript;charset=utf-8,${encodeURIComponent(code)}`;

const setApprovedCode = list => {
    approved.clear();
    for (const code of list) approved.add(toExtensionURL(code));
};

const no = () => Promise.resolve(false);

/** Everything is refused except running approved code inside a sandboxed iframe. */
const lockedSecurityManager = {
    getSandboxMode: () => Promise.resolve('iframe'),
    canLoadExtensionFromProject: url => Promise.resolve(approved.has(url)),
    rewriteExtensionURL: url => Promise.resolve(url),
    canFetch: no,
    canOpenWindow: no,
    canRedirect: no,
    canRecordAudio: no,
    canRecordVideo: no,
    canReadClipboard: no,
    canNotify: no,
    canGeolocate: no,
    canEmbed: no,
    canDownload: no
};

const limitExtensions = vm => {
    const manager = vm.extensionManager;
    for (const id of Object.keys(manager.builtinExtensions)) {
        if (!BUILT_IN.includes(id)) delete manager.builtinExtensions[id];
    }
    const load = manager.loadExtensionURL.bind(manager);
    manager.loadExtensionURL = url => {
        if (BUILT_IN.includes(url) || approved.has(url)) return load(url);
        return Promise.reject(new Error('This block is not available here.'));
    };
};

export {BUILT_IN, approved, setApprovedCode, toExtensionURL, lockedSecurityManager, limitExtensions};
