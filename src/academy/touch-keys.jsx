/**
 * On-screen keys for projects that listen to the keyboard. Copyright (C) 2026 TinyCodeCamp. GPL-3.0.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';
import VM from 'scratch-vm';

const NAMES = {'up arrow': 'ArrowUp', 'down arrow': 'ArrowDown', 'left arrow': 'ArrowLeft', 'right arrow': 'ArrowRight', 'space': ' '};
const LABEL = {'ArrowUp': '▲', 'ArrowDown': '▼', 'ArrowLeft': '◀', 'ArrowRight': '▶', ' ': 'Space'};
const SPOKEN = {'ArrowUp': 'Up', 'ArrowDown': 'Down', 'ArrowLeft': 'Left', 'ArrowRight': 'Right', ' ': 'Space'};

/** Every key the project mentions, so only useful buttons appear. */
const keysUsed = vm => {
    const found = new Set();
    for (const target of vm.runtime.targets) {
        for (const block of Object.values(target.blocks._blocks)) {
            const field = block.fields && block.fields.KEY_OPTION;
            if (field && !(block.shadow && !block.parent)) found.add(NAMES[field.value] || field.value);
        }
    }
    found.delete('any');
    return [...found];
};

class TouchKeys extends React.Component {
    constructor (props) {
        super(props);
        this.state = {keys: []};
        this.scan = this.scan.bind(this);
    }
    componentDidMount () {
        this.props.vm.on('PROJECT_RUN_START', this.scan);
        this.props.vm.on('targetsUpdate', this.scan);
        this.scan();
    }
    componentWillUnmount () {
        this.props.vm.off('PROJECT_RUN_START', this.scan);
        this.props.vm.off('targetsUpdate', this.scan);
    }
    scan () {
        const keys = keysUsed(this.props.vm);
        if (keys.join() !== this.state.keys.join()) this.setState({keys});
    }
    press (key, isDown) {
        return e => {
            e.preventDefault();
            this.props.vm.postIOData('keyboard', {key, isDown});
        };
    }
    renderKey (key) {
        return (
            <button
                aria-label={SPOKEN[key] || key}
                className={`academy-key academy-key-${(SPOKEN[key] || 'other').toLowerCase()}`}
                key={key}
                onContextMenu={this.press(key, false)}
                onPointerCancel={this.press(key, false)}
                onPointerDown={this.press(key, true)}
                onPointerLeave={this.press(key, false)}
                onPointerUp={this.press(key, false)}
            >{LABEL[key] || key.toUpperCase()}</button>
        );
    }
    render () {
        const {keys} = this.state;
        if (!keys.length || !window.matchMedia('(pointer: coarse)').matches) return null;
        const arrows = keys.filter(k => k.startsWith('Arrow'));
        const others = keys.filter(k => !k.startsWith('Arrow')).slice(0, 6);
        return (
            <div className="academy-keys">
                <div className="academy-arrows">{arrows.map(k => this.renderKey(k))}</div>
                <div className="academy-actions">{others.map(k => this.renderKey(k))}</div>
            </div>
        );
    }
}
TouchKeys.propTypes = {vm: PropTypes.instanceOf(VM)};

export default connect(state => ({vm: state.scratchGui.vm}))(TouchKeys);
