import type { PlacementOption, StudioPort } from '../../application/studioController';
import type { CatalogProjection } from '../../domain/controlledData';
import type { SemanticDesignState } from '../../domain/semanticState';

export function assemblyRows(design: SemanticDesignState, catalog: CatalogProjection) {
  const instances = new Map(design.instances.map(instance => [instance.id, instance]));
  const children = new Map<string, SemanticDesignState['attachments'][number][]>();
  for (const edge of design.attachments) {
    const siblings = children.get(edge.parentInstance) ?? [];
    siblings.push(edge);
    children.set(edge.parentInstance, siblings);
  }
  const rows: { instance: SemanticDesignState['instances'][number]; parentId: string | null; depth: number }[] = [];
  function visit(id: string, parentId: string | null, depth: number) {
    const instance = instances.get(id);
    if (!instance) return;
    rows.push({ instance, parentId, depth });
    const anchors = catalog.productById[instance.productId].anchors;
    const order = (anchorId: string) => anchors.findIndex(anchor => anchor.id === anchorId);
    for (const edge of (children.get(id) ?? []).sort((a, b) => order(a.parentAnchor) - order(b.parentAnchor))) {
      visit(edge.childInstance, id, depth + 1);
    }
  }
  visit('instance-base', null, 0);
  return rows;
}

export function samePort(a: StudioPort | null | undefined, b: StudioPort | null | undefined) {
  return !!a && !!b && a.instanceId === b.instanceId && a.anchorId === b.anchorId;
}

export function preferredPlacement(options: readonly PlacementOption[], explicit: StudioPort | null,
  selected: string | null, rows: ReturnType<typeof assemblyRows>) {
  const pinned = options.find(option => samePort(option.port, explicit));
  if (pinned) return pinned;
  const order = new Map(rows.map(({ instance }, index) => [instance.id, index]));
  return [...options].sort((a, b) =>
    Number(b.port.instanceId === selected) - Number(a.port.instanceId === selected) ||
    Number(b.direct) - Number(a.direct) ||
    (order.get(a.port.instanceId) ?? Infinity) - (order.get(b.port.instanceId) ?? Infinity)
  )[0];
}
