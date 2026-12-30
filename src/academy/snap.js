/**
 * Lets the pointer choose where a dragged block goes. Copyright (C) 2026 TinyCodeCamp. GPL-3.0.
 *
 * scratch-blocks measures only from the left edge of the dragged block. A child who holds a block by its middle and
 * points at a hole then misses it, or replaces the block around the hole. Here the place under the pointer comes first,
 * and the old rule decides the rest.
 */
const PATCHED = Symbol('academy-snap');
/** How far outside a hole the pointer may be, in workspace units. */
const SLOP = 6;

const install = Blockly => {
    const manager = Blockly.InsertionMarkerManager.prototype;
    const dragger = Blockly.BlockDragger.prototype;
    if (manager[PATCHED]) return;
    manager[PATCHED] = true;

    const isHole = connection => connection.type === Blockly.INPUT_VALUE && !connection.targetConnection &&
        connection.getOutputShape() === Blockly.OUTPUT_SHAPE_HEXAGONAL;

    /** Every connection of one type that the local connection may join, whatever the distance. */
    const choices = (local, type) => local.sourceBlock_.workspace.connectionDBList[type].connections_
        .filter(c => Blockly.draggingConnections_.indexOf(c) === -1 && local.isConnectionAllowed(c, Infinity));

    const nearest = (list, distance) => list.reduce((best, connection) => {
        const d = distance(connection);
        return d < best.d ? {connection, d} : best;
    }, {connection: null, d: Infinity}).connection;

    /** A pointer against a box that starts at (x, y) and grows towards the end of the line. */
    const inside = (pointer, block, x, y, width, height) => {
        const dx = block.RTL ? x - pointer.x : pointer.x - x;
        return dx >= -SLOP && dx <= width + SLOP && pointer.y >= y - SLOP && pointer.y <= y + height + SLOP;
    };

    const holeUnderPointer = (holes, pointer) => {
        const width = Blockly.BlockSvg.INPUT_SHAPE_HEXAGONAL_WIDTH;
        const height = Blockly.BlockSvg.INPUT_SHAPE_HEIGHT;
        return nearest(
            holes.filter(c => inside(pointer, c.sourceBlock_, c.x_, c.y_ - (height / 2), width, height)),
            c => Math.hypot(Math.abs(pointer.x - c.x_) - (width / 2), pointer.y - c.y_)
        );
    };

    const onOval = (connection, pointer) => {
        const block = connection.targetBlock();
        return Boolean(block) && block.isShadow() && inside(pointer, block, connection.x_,
            connection.y_ - (block.height / 2), block.width, block.height);
    };

    /** Boolean blocks: the hole under the pointer, then the closest empty hole, and only then a replacement. */
    const forBoolean = (local, dxy, pointer, usual) => {
        const holes = choices(local, Blockly.INPUT_VALUE).filter(isHole);
        const pointed = holeUnderPointer(holes, pointer);
        if (pointed) return pointed;
        // Both the pointer and the left edge ask for this oval.
        if (usual && onOval(usual, pointer)) return null;
        const distance = c => Math.hypot(local.x_ + dxy.x - c.x_, local.y_ + dxy.y - c.y_);
        return nearest(holes.filter(c => distance(c) <= Blockly.SNAP_RADIUS), distance);
    };

    /**
     * The grey preview pushes the blocks below it down, so places move away while a block is dragged past others.
     * Answers how far a connection was pushed, to measure as if there was no preview.
     */
    const pushed = current => {
        const marker = current && current.targetBlock();
        if (!marker || !marker.isInsertionMarker() || marker.previousConnection !== current.targetConnection) return () => 0;
        const alone = current !== current.sourceBlock_.nextConnection && !marker.getNextBlock();
        const size = marker.nextConnection ? marker.nextConnection.y_ - marker.previousConnection.y_ : marker.height;
        const growth = alone ? Math.max(0, size - Blockly.BlockSvg.MIN_STATEMENT_INPUT_HEIGHT) : size;
        const root = marker.getRootBlock();
        return c => (c.y_ > current.y_ && c.sourceBlock_.getRootBlock() === root ? growth : 0);
    };

    /** Stack blocks: the empty mouth under the pointer, then the closest place. */
    const forStack = (local, dxy, pointer, current, radius) => {
        const push = pushed(current);
        const top = local.y_ + dxy.y;
        const places = choices(local, Blockly.NEXT_STATEMENT);
        const mouths = places.filter(c => c !== c.sourceBlock_.nextConnection && !c.isConnectedToNonInsertionMarker());
        const under = (c, y, height) => {
            // A tall block can be held far below its top. Then the pointer says nothing about where the top belongs.
            if (Math.abs(top - y) > Blockly.SNAP_RADIUS) return false;
            const block = c.sourceBlock_;
            const left = block.getRelativeToSurfaceXY().x;
            return inside(pointer, block, c.x_, y, block.width - Math.abs(c.x_ - left), height);
        };
        const empty = Blockly.BlockSvg.MIN_STATEMENT_INPUT_HEIGHT;
        const middle = c => Math.abs(pointer.y - c.y_ - (empty / 2));
        // First where the mouths are without the preview, then where they are seen now.
        const pointed = nearest(mouths.filter(c => under(c, c.y_ - push(c), empty)), c => Math.abs(pointer.y - c.y_ + push(c) - (empty / 2))) ||
            nearest(mouths.filter(c => under(c, c.y_, c.targetBlock() ? c.targetBlock().height : empty)), middle);
        if (pointed) return {closest: pointed, local, radius: 0};
        // A palette block can be grabbed far from its notch. Aim at the seam below the
        // indicated block, even when the dragged notch is nearer the seam above it.
        const seams = places.filter(c => c === c.sourceBlock_.nextConnection);
        const below = y => nearest(seams.filter(c => {
            const block = c.sourceBlock_;
            const x = block.getRelativeToSurfaceXY().x;
            const depth = c.isConnectedToNonInsertionMarker() ? 16 : 32;
            return inside(pointer, block, x, y(c), block.width, depth);
        }), c => Math.abs(pointer.y - y(c)));
        const seam = below(c => c.y_ - push(c)) || below(c => c.y_);
        if (seam) return {closest: seam, local, radius: 0, seam: true};
        const distance = c => Math.hypot(local.x_ + dxy.x - c.x_, top - c.y_ + push(c));
        const closest = nearest(places.filter(c => distance(c) <= radius), distance);
        return closest && {closest, local, radius: distance(closest)};
    };

    /** Hats: the stack whose first block is below the hat and in line with the pointer. */
    const forHat = (local, dxy, pointer) => {
        const drop = c => Math.abs(local.y_ + dxy.y - c.y_);
        return nearest(
            choices(local, Blockly.PREVIOUS_STATEMENT).filter(c => {
                if (drop(c) > Blockly.SNAP_RADIUS) return false;
                const block = c.sourceBlock_;
                const x = block.getRelativeToSurfaceXY().x;
                const dx = block.RTL ? x - pointer.x : pointer.x - x;
                return dx >= -SLOP && dx <= block.width + SLOP;
            }),
            drop
        );
    };

    const dragBlock = dragger.dragBlock;
    dragger.dragBlock = function (e, delta) {
        const matrix = this.workspace_.getCanvas().getScreenCTM();
        this.draggedConnectionManager_.academyPointer_ = matrix ?
            new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()) : null;
        return dragBlock.call(this, e, delta);
    };

    // Blockly normally keeps the old preview when the dragged notch is still near it.
    const updatePreview = manager.shouldUpdatePreviews_;
    manager.shouldUpdatePreviews_ = function (candidate, dxy) {
        if (candidate.seam && candidate.closest !== this.closestConnection_) return true;
        return updatePreview.call(this, candidate, dxy);
    };

    const getCandidate = manager.getCandidate_;
    manager.getCandidate_ = function (dxy) {
        const usual = getCandidate.call(this, dxy);
        const pointer = this.academyPointer_;
        const block = this.topBlock_;
        if (!pointer) return usual;
        let local = null;
        let closest = null;
        if (block.outputConnection) {
            if (block.getOutputShape() === Blockly.OUTPUT_SHAPE_HEXAGONAL) {
                local = block.outputConnection;
                closest = forBoolean(local, dxy, pointer, usual.closest);
            }
        } else if (block.previousConnection) {
            local = block.previousConnection;
            const place = forStack(local, dxy, pointer, this.closestConnection_, this.getStartRadius_());
            // The other ends of the stack can still be closer, as when a C-block goes around blocks.
            return place && (place.seam || usual.local === local || !usual.closest || place.radius < usual.radius) ? place : usual;
        } else if (block.nextConnection && !usual.closest) {
            local = block.lastConnectionInStack();
            closest = local && forHat(local, dxy, pointer);
        }
        // A radius of 0 beats the place that is previewed now.
        return closest ? {closest, local, radius: 0} : usual;
    };
};

export default install;
