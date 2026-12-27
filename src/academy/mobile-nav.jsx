/**
 * Bottom tabs and block drawer for small screens. Copyright (C) 2026 TinyCodeCamp. GPL-3.0.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';
import {activateTab, BLOCKS_TAB_INDEX, COSTUMES_TAB_INDEX, SOUNDS_TAB_INDEX} from '../reducers/editor-tab';
import {isPhone} from './layout';

const PANELS = [
    ['code', 'Code', 'M8 6 2 12l6 6M16 6l6 6-6 6'],
    ['stage', 'Stage', 'M7 4v16l13-8z'],
    ['sprites', 'Sprites', 'M12 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10M4 21c1-5 15-5 16 0'],
    ['costumes', 'Looks', 'M4 20l4-1L20 7l-3-3L5 16z'],
    ['sounds', 'Sounds', 'M4 9v6h4l6 5V4L8 9zM18 8c2 2 2 6 0 8']
];
const TAB = {code: BLOCKS_TAB_INDEX, costumes: COSTUMES_TAB_INDEX, sounds: SOUNDS_TAB_INDEX};

const workspace = () => window.ScratchBlocks && window.ScratchBlocks.getMainWorkspace();

class MobileNav extends React.Component {
    constructor (props) {
        super(props);
        this.state = {panel: 'code', drawer: false};
        this.show = this.show.bind(this);
        this.toggleDrawer = this.toggleDrawer.bind(this);
        this.handleRequest = e => this.show(e.detail);
        this.handleBlockEvent = this.handleBlockEvent.bind(this);
        this.refresh = () => this.applyDrawer();
    }
    componentDidMount () {
        window.addEventListener('academy-panel', this.handleRequest);
        window.addEventListener('resize', this.refresh);
        document.documentElement.dataset.panel = this.state.panel;
        // The workspace is rebuilt now and then, so keep it patched.
        this.timer = setInterval(() => this.attach(), 500);
    }
    componentDidUpdate () {
        document.documentElement.dataset.panel = this.state.panel;
        window.dispatchEvent(new Event('academy-relayout'));
    }
    componentWillUnmount () {
        clearInterval(this.timer);
        window.removeEventListener('academy-panel', this.handleRequest);
        window.removeEventListener('resize', this.refresh);
    }
    attach () {
        const ws = workspace();
        if (!ws || ws === this.ws || !ws.getFlyout || !ws.getFlyout()) return;
        this.ws = ws;
        const toolbox = ws.toolbox_;
        const flyout = ws.getFlyout();
        const hidden = () => isPhone() && !this.state.drawer;
        // A closed drawer takes no room and cannot swallow blocks dropped near the edge.
        const width = toolbox.getWidth.bind(toolbox);
        toolbox.getWidth = () => (hidden() ? 0 : width());
        for (const part of [toolbox, flyout]) {
            const rect = part.getClientRect.bind(part);
            part.getClientRect = () => (hidden() ? null : rect());
        }
        ws.addChangeListener(this.handleBlockEvent);
        this.applyDrawer();
    }
    applyDrawer () {
        const ws = this.ws;
        if (!ws || !ws.getFlyout()) return;
        const open = !isPhone() || this.state.drawer;
        document.documentElement.classList.toggle('academy-drawer-closed', !open);
        ws.getFlyout().setContainerVisible(open);
        window.ScratchBlocks.svgResize(ws);
        ws.resize();
    }
    handleBlockEvent (e) {
        // A block was dragged out of the drawer: close it so the child can see the workspace.
        if (e.type === 'create' && this.state.drawer && isPhone()) {
            setTimeout(() => this.setState({drawer: false}, this.refresh), 0);
        }
    }
    toggleDrawer () {
        this.setState(s => ({drawer: !s.drawer}), this.refresh);
    }
    show (panel) {
        if (!PANELS.some(p => p[0] === panel)) return;
        if (panel in TAB) this.props.onActivateTab(TAB[panel]);
        this.setState({panel, drawer: false}, () => {
            this.applyDrawer();
            requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
        });
    }
    render () {
        const {panel, drawer} = this.state;
        const ws = workspace;
        return (
            <div className="academy-mobile">
                {panel === 'code' ? (
                    <div className="academy-tools">
                        <button
                            className="academy-blocks-button"
                            onClick={this.toggleDrawer}
                        >
                            {drawer ? 'Close blocks' : 'Blocks'}
                        </button>
                        {drawer ? null : <button
                            aria-label="Undo"
                            onClick={() => ws().undo(false)}
                        ><svg viewBox="0 0 24 24"><path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3" /></svg></button>}
                        {drawer ? null : <button
                            aria-label="Redo"
                            onClick={() => ws().undo(true)}
                        ><svg viewBox="0 0 24 24"><path d="M15 5l5 5-5 5M20 10H10a5 5 0 0 0 0 10h3" /></svg></button>}
                    </div>
                ) : null}
                <nav
                    aria-label="Editor sections"
                    className="academy-tabs"
                >
                    {PANELS.map(([id, label, path]) => (
                        <button
                            aria-pressed={panel === id}
                            key={id}
                            onClick={() => this.show(id)}
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                            ><path d={path} /></svg>
                            {label}
                        </button>
                    ))}
                </nav>
            </div>
        );
    }
}

MobileNav.propTypes = {onActivateTab: PropTypes.func};

export default connect(() => ({}), dispatch => ({
    onActivateTab: tab => dispatch(activateTab(tab))
}))(MobileNav);
