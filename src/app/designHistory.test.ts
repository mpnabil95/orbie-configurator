import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildCatalogProjection } from '../domain/catalogProjection';
import { attachComponent, removeComponent, setInstanceColor, swapBase, swapChain } from '../domain/semanticCommands';
import type { Manifest } from '../domain/controlledData';
import { commitDesign, createDesignHistory, historyShortcut, reconcileSelection, redoDesign, undoDesign } from './designHistory';

const manifest: Manifest = JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8'));
const catalog = buildCatalogProjection(manifest);
const start = chainAssemblyFixture();
const initial = createDesignHistory(start);
const port = { instanceId: 'instance-chain', anchorId: 'link-19' };
const attached = commitDesign(initial,attachComponent(start,catalog,{
  parentInstanceId: port.instanceId, parentAnchorId: port.anchorId, bridgeWithConnector: true,
  productId: 'charm-03-mini-star', createInstanceId: ids => 'new-' + ids.length,
}));

it('undoes a bridge and cascade as single steps and reconciles selection', () => {
  expect(attached.present.instances).toHaveLength(6);
  const removed = commitDesign(attached,removeComponent(attached.present,catalog,{instanceId:'new-4',cascadeSubtree:true}));
  expect(undoDesign(removed).present).toBe(attached.present);
  expect(redoDesign(undoDesign(removed)).present).toBe(removed.present);
  expect(undoDesign(attached).present).toBe(start);
  expect(reconcileSelection(start,'new-5',port,[port])).toEqual({selected:'instance-base',port});
  expect(reconcileSelection(attached.present,port.instanceId,port,[]).port).toBeNull();
});

it('preserves redo on failed and unchanged commands and clears it on a new edit', () => {
  const history = undoDesign(attached);
  for (const result of [
    setInstanceColor(start,catalog,{instanceId:'instance-chain',targetColorId:'bad'}),
    setInstanceColor(start,catalog,{instanceId:'instance-chain',targetColorId:'silver'}),
    swapBase(start,catalog,{targetProductId:start.instances[0].productId}),
    swapChain(start,catalog,{targetProductId:start.instances[2].productId}),
  ]) expect(commitDesign(history,result)).toBe(history);
  expect(commitDesign(history,swapChain(start,catalog,{targetProductId:'chain-02-plastic-oval'})).future).toEqual([]);
});

it('keeps 50 committed steps with immutable boundaries', () => {
  let history = initial;
  for (let i=0;i<55;i++) {
    const targetProductId = catalog.products[i%2].id;
    history = commitDesign(history,swapBase(history.present,catalog,{targetProductId}));
  }
  expect(history.past).toHaveLength(50);
  expect(redoDesign(history)).toBe(history);
  for (let i=0;i<50;i++) history = undoDesign(history);
  expect(undoDesign(history)).toBe(history);
  expect(history.future).toHaveLength(50);
  expect(initial.past).toEqual([]);
});

it('handles desktop shortcuts and respects editable focus', () => {
  const key = { key:'z', ctrlKey:true, metaKey:false, shiftKey:false, altKey:false };
  expect(historyShortcut(key,null)).toBe(undoDesign);
  expect(historyShortcut({...key,ctrlKey:false,metaKey:true,shiftKey:true},null)).toBe(redoDesign);
  expect(historyShortcut({...key,key:'Y'},null)).toBe(redoDesign);
  for (const tagName of ['INPUT','SELECT','TEXTAREA','DIV']) {
    expect(historyShortcut(key,{tagName,isContentEditable:tagName==='DIV'})).toBeUndefined();
  }
});
