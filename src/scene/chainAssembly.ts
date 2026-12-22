import { Group } from 'three';
import type { ChainLinks } from '../domain/controlledData';

export function assembleChain(template: Group, spec: ChainLinks) {
  const object = new Group();
  const linksById = new Map<string, Group>();
  spec.links.forEach(({ id }, index) => {
    const link = new Group();
    link.name = id;
    link.position.y = ((spec.links.length - 1) / 2 - index) * spec.pitch;
    if (index % 2) link.rotation.y = spec.evenLinkYawDegrees * Math.PI / 180;
    link.add(template.clone(true));
    object.add(link);
    linksById.set(id, link);
  });
  const lookup: ReadonlyMap<string, Group> = {
    size: linksById.size,
    get: linksById.get.bind(linksById),
    has: linksById.has.bind(linksById),
    keys: linksById.keys.bind(linksById),
    values: linksById.values.bind(linksById),
    entries: linksById.entries.bind(linksById),
    [Symbol.iterator]: linksById.entries.bind(linksById),
    forEach(callback, receiver) {
      linksById.forEach((group,id) => callback.call(receiver,group,id,lookup));
    },
  };
  return { object, linksById: Object.freeze(lookup) };
}
