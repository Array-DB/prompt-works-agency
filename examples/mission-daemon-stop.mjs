import {daemonRequest} from '../ground-zerro/mission-daemon-client.mjs';
console.log(await daemonRequest({action:'shutdown'}));
