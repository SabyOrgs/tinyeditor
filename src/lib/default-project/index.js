import projectData from './project-data';

import overrideDefaultProject from '!!arraybuffer-loader!./override-default-project.sb3';
import backdrop from '!!arraybuffer-loader!../../../scripts/pixel-camp/Camp Day.png';
import costume1 from '!!raw-loader!../../../scripts/pixel-camp/Otter-a.svg';
import {TextEncoder} from '../tw-text-encoder';

const defaultProject = translator => {
    if (overrideDefaultProject.byteLength > 0) {
        return [{
            id: 0,
            assetType: 'Project',
            dataFormat: 'JSON',
            data: overrideDefaultProject
        }];
    }

    let _TextEncoder;
    if (typeof TextEncoder === 'undefined') {
        _TextEncoder = require('text-encoding').TextEncoder;
    } else {
        _TextEncoder = TextEncoder;
    }
    const encoder = new _TextEncoder();

    const projectJson = projectData(translator);
    return [{
        id: 0,
        assetType: 'Project',
        dataFormat: 'JSON',
        data: JSON.stringify(projectJson)
    }, {
        id: projectJson.targets[0].costumes[0].assetId,
        assetType: 'ImageBitmap',
        dataFormat: 'PNG',
        data: new Uint8Array(backdrop)
    }, {
        id: projectJson.targets[1].costumes[0].assetId,
        assetType: 'ImageVector',
        dataFormat: 'SVG',
        data: encoder.encode(costume1)
    }];
};

export default defaultProject;
