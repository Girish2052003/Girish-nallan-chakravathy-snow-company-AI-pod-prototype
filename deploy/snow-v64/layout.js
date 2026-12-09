'use strict';

const base = require('../snow-v62/fixture.json');

const cluster = 'snow-v64-ci';
const hosts = {noc: cluster + '-control-plane', xs: cluster + '-worker', p40: cluster + '-worker2'};

function fixture() {
  const result = structuredClone(base);
  for (const resource of result.items.filter(r => r.kind === 'StatefulSet')) {
    const role = resource.metadata.name.replace('snow-v62-', '');
    if (!hosts[role]) throw Error('Unexpected fixture role ' + role);
    const spec = resource.spec.template.spec;
    spec.nodeSelector = {'kubernetes.io/hostname': hosts[role]};
    if (role === 'noc') spec.tolerations = [{key: 'node-role.kubernetes.io/control-plane', operator: 'Exists', effect: 'NoSchedule'}];
  }
  return result;
}

module.exports = {cluster, hosts, fixture};
