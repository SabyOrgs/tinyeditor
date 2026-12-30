# TinyCodeCamp editor

The block-coding editor used by TinyCodeCamp. It is a modified copy of [TurboWarp/scratch-gui](https://github.com/TurboWarp/scratch-gui), taken at commit `0c3d0c23fbfda3d69ee9301851c527ea52c9b436`, and is licensed under GPL-3.0 (see `LICENSE`).

TinyCodeCamp is not affiliated with TurboWarp, Scratch, the Scratch Team or the Scratch Foundation.

## What was changed

- `src/academy/`: the page, message bridge, check runner, palette filter, custom blocks and phone layout.
- `src/academy/snap.js`: a dragged block goes to the hole, mouth or stack under the pointer. `scratch-blocks` alone measures from the block's left edge.
- The menu bar, extension gallery, cloud variables, packager, addons and every request to an outside host are gone. Only Pen and Music remain.
- The sprite, backdrop and sound libraries are replaced by original files made by `scripts/make-library.mjs`.

## Build

    npm ci
    NODE_ENV=production ACADEMY_HOSTS=https://your-site.example npx webpack

| Build variable | Meaning |
|---|---|
| `ACADEMY_HOSTS` | Comma-separated origins allowed to talk to the editor |
| `ACADEMY_REPOSITORY` | Public address of this repository, shown on `source.html` |
| `ACADEMY_COMMIT` | Deployed commit, shown on `source.html` |
| `ACADEMY_TEST` | `1` exposes test hooks. Never set in production |

At run time the container needs `ACADEMY_HOST`, the origin allowed to embed the editor.

## Messages

Every message is `{v: 1, id, type, payload}`. From the host: `load`, `export`, `export_blocks`, `run_checks`, `control`, `panel`. From the editor: `ready`, `loaded`, `load_failed`, `failed`, `changed`, `exported`, `exported_blocks`, `check_result`, `activity`.
