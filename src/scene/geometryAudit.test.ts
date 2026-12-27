import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { CircleGeometry, Mesh, Matrix4, Quaternion, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../domain/catalogProjection';
import { serializeSavedDesignV3Json } from '../domain/savedDesignSerializer';
import { isLicheraResin, requiresBridge, requiresLargeBridge, validateSemanticDesign } from '../domain/semanticGraph';
import { attachComponent, swapBase, swapChain } from '../domain/semanticCommands';
import type { CommandResult, SemanticDesignState } from '../domain/semanticState';
import { createAssetProvider } from './assetProvider';
import { resolveTransforms, type WorldTransform } from './resolveTransforms';
import { presentationPoses } from './presentationPoses';
import { letterCavity } from '../data/licheraHybridData';
import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { surface, crosses } from './triangleAudit.testSupport';

// Node has no image decoder. Read the embedded PNG header for loader tests.
beforeAll(() => {
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('createImageBitmap',async (blob: Blob) => {
    const header = new DataView(await blob.arrayBuffer());
    return { width: header.getUint32(16), height: header.getUint32(20) };
  });
});
afterAll(() => vi.unstubAllGlobals());

const manifest = JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8'));
const catalog = buildCatalogProjection(manifest);
function next(result: CommandResult) {
  if (!result.ok) throw Error(result.message);
  return result.nextState;
}
function display(state: SemanticDesignState) {
  const result = resolveTransforms(state,catalog);
  if (!result.ok) throw Error('Invalid rest pose');
  return presentationPoses(state,catalog,result.byInstanceId);
}
function matrix(frame: WorldTransform) {
  return new Matrix4().compose(new Vector3().fromArray(frame.position),
    new Quaternion().fromArray(frame.rotation),new Vector3(1,1,1));
}

it('audits upright charms, side branches, ring interlock and the complete catalog matrix', async () => {
  const loader = new GLTFLoader();
  const spy = vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async url =>
    loader.parseAsync(new Uint8Array(readFileSync(url)).buffer,''));
  const provider = createAssetProvider(catalog,'public/');
  const hardware = catalog.products.filter(p => !p.series);
  const reservation = await provider.prepare(hardware.map(p => ({ productId: p.id, colorId: p.defaultColorId })));
  spy.mockRestore();
  const large = 'connector-01-jump-ring-10mm';
  const small = 'connector-01-jump-ring-6mm';
  const hub = 'connector-03-split-ring';
  const rings = [large,small];
  const gold: SemanticDesignState = manifest.initialSavedDesignV3;
  const starter = chainAssemblyFixture();
  const variants = hardware.filter(p => p.role === 'charm').flatMap(p =>
    p.allowedColors.map(c => ({ productId:p.id, colorId:c.colorId })));
  const leases = hardware.map(p => ({ key: p.id, lease: provider.acquire(p.id, p.defaultColorId) }));
  reservation.release();
  const surfaces = new Map(leases.map(({key,lease}) => [key,surface(lease.object)]));
  const letters = catalog.products.filter(p => p.series);
  for (const product of letters) {
    const buffer = new Uint8Array(readFileSync('public/' + product.glbPath)).buffer;
    const { scene } = await loader.parseAsync(buffer, '');
    scene.scale.setScalar(10);
    scene.updateMatrixWorld(true);
    surfaces.set(product.id, surface(scene));
    const pin = scene.getObjectByName('top_eye_pin') as Mesh;
    const cavity = letterCavity(product.id);
    const [x, y, z] = product.anchors[0].position;
    expect(y).toBeCloseTo((cavity.topEyePin.topYMeters - .0024) * 10, 9);
    for (let i = 0; i < 32; i++) {
      const theta = i * Math.PI / 16;
      const ray = new Raycaster(new Vector3(x + .0138 * Math.cos(theta), y + .0138 * Math.sin(theta), z + .08),
        new Vector3(0, 0, -1));
      expect(ray.intersectObject(pin)).toHaveLength(0);
    }
    scene.traverse(part => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      [part.material].flat().forEach(material => material.dispose());
    });
  }
  const linkSurfaces = new Map<string,ReturnType<typeof surface>>();
  for (const {key,lease} of leases) {
    for (const [id,link] of lease.linksById ?? []) linkSurfaces.set(key+'/'+id,surface(link));
  }
  const disks = new Map<string,ReturnType<typeof surface>>();
  function apertureProfile(key: string) {
    if (!isLicheraResin(key)) return [0, 0, .01];
    const [x, y] = catalog.productById[key].anchors[0].position;
    return [x, y, .0138];
  }
  function aperture(key: string, port?: string) {
    const diskKey = key + (port === 'outer' && key === 'connector-02-figure-8' ? '/lower' : '');
    if (!disks.has(diskKey)) {
      const [x,y,r] = ({
        [large]: [0,0,.0408], [small]: [0,0,.0218], [hub]: [0,0,.129],
        'connector-02-figure-8': [0,.052,.017],
        'charm-01-double-starburst': [0,.18,.0105],
        'charm-02-crescent-moon-star': [.010505,.094,.009],
        'charm-03-mini-star': [0,.038,.009],
      } as Record<string, number[]>)[key] ?? apertureProfile(key);
      const chain = catalog.productById[key]?.chainLinks;
      const mesh = new Mesh(new CircleGeometry(chain ? key === 'chain-02-plastic-oval' ? .021 : .010 : r,32));
      if (chain) {
        mesh.position.y = -(chain.links.length-1)*chain.pitch/2;
        if (chain.links.length % 2 === 0) mesh.rotation.y = chain.evenLinkYawDegrees*Math.PI/180;
      } else {
        mesh.position.set(x,diskKey.endsWith('/lower') ? -y : y,0);
      }
      disks.set(diskKey,surface(mesh));
      mesh.geometry.dispose();
    }
    return disks.get(diskKey)!;
  }
  const failures = new Map<string,number>();
  function check(ok: boolean,label: string) {
    if (!ok) failures.set(label,(failures.get(label) ?? 0)+1);
  }
  function audit(state: SemanticDesignState, label: string, start = 0) {
    const frames = display(state);
    const pieces = state.instances.map(i => ({
      id:i.id, key:i.productId, frame:matrix(frames.get(i.id)!),
      mesh:surfaces.get(i.productId) ?? surfaces.get(i.colorId)!,
    }));
    const up = new Vector3(0,1,0);
    const front = new Vector3(0,0,1);
    for (const [index,b] of pieces.entries()) {
      const edge = state.attachments.find(e => e.childInstance === b.id);
      const parent = pieces.find(p => p.id === edge?.parentInstance);
      const firstSide = edge && (edge.parentAnchor.startsWith('link-') ||
        parent?.key === hub && ['left-eye','right-eye'].includes(edge.parentAnchor));
      if (catalog.productById[b.key].role === 'charm') {
        const verticalAlignment = up.clone().transformDirection(b.frame).dot(up);
        check(verticalAlignment >= .96, 'upright '+label+' '+b.key);
        if (label.startsWith('chain-') || label.startsWith('hub charm') ||
            label.startsWith('dual ') || label.startsWith('bridge resin ')) {
          check(verticalAlignment >= Math.cos(12*Math.PI/180)-1e-9, 'charm tilt '+label+' '+b.key);
        }
        check(front.clone().transformDirection(b.frame).dot(front) >= .80, 'front '+label+' '+b.key);
      } else if (firstSide && rings.includes(b.key)) {
        const elevation = up.clone().transformDirection(b.frame).dot(up);
        check(elevation >= Math.cos(55*Math.PI/180)-1e-9 && elevation <= Math.cos(35*Math.PI/180)+1e-9, 'drape '+label);
      }

      if (index < start) continue;
      const inverse = b.frame.clone().invert();
      for (const a of pieces.slice(0,index)) {
        const relative = inverse.clone().multiply(a.frame);
        const name = label+' '+a.key+'('+a.id+') / '+b.key+'('+b.id+')';
        check(!crosses(b.mesh,a.mesh,relative),'cross '+name);
        const edge = state.attachments.find(e => e.childInstance === b.id && e.parentInstance === a.id);
        if (!edge) continue;
        if (b.key.startsWith('chain-')) {
          const first = catalog.productById[b.key].chainLinks!.links[0].id;
          check(crosses(aperture(a.key,edge.parentAnchor),linkSurfaces.get(b.key+'/'+first)!,relative.invert()),'gap '+name);
        } else {
          const links = catalog.productById[a.key].chainLinks?.links;
          const link = edge.parentAnchor === 'bottom-end' ? links?.at(-1)
            : links?.find(l => l.slotAnchorIds.includes(edge.parentAnchor));
          const parent = link ? linkSurfaces.get(a.key+'/'+link.id)! : a.mesh;
          check(crosses(aperture(b.key),parent,relative),'gap '+name);
          if (a.key === large && state.attachments.filter(link => link.parentInstance === a.id).length === 2) {
            check(crosses(aperture(a.key),b.mesh,relative.clone().invert()),'gap reciprocal '+name);
          }
        }
      }
    }
    return frames;
  }
  function append(state: SemanticDesignState, productId:string, parentAnchorId='outer',
    parentInstanceId=state.instances.at(-1)!.id,colorId?:string,bridgeProductId?:string) {
    return next(attachComponent(state,catalog,{productId,parentAnchorId,parentInstanceId,colorId,
      bridgeWithConnector:!!bridgeProductId,bridgeProductId,createInstanceId: ids => 'p'+ids.length}));
  }
  try {
    audit(gold, 'gold starter');
    const mirror = { ...gold, attachments: gold.attachments.map(edge => edge.parentInstance === 'instance-connector-top'
      ? { ...edge, parentAnchor: edge.parentAnchor === 'outer' ? 'outer-2' : 'outer' } : edge) };
    audit(mirror, 'gold mirrored');
    expect([...display(gold)]).toEqual([...display({...gold, attachments:[...gold.attachments].reverse()})]);
    const root = {...starter,instances:starter.instances.slice(0,1),attachments:[]};
    const lobster = next(swapBase(root,catalog,{targetProductId:'base-04-lobster-clasp'}));
    const first = append(lobster,large,'lower-eye');
    const children = [...catalog.products.filter(product => product.role === 'chain' || product.role === 'connector')
      .map(({ id: productId, defaultColorId: colorId }) => ({ productId, colorId })), ...variants];
    let rejectedDirectResinPairs = 0;
    for (const left of children) for (const right of children) {
      const primary = append(first,left.productId,'outer','p1',left.colorId);
      const dual = append(primary,right.productId,'outer-2','p1',right.colorId);
      audit(dual, `dual ${left.productId}:${left.colorId} + ${right.productId}:${right.colorId}`, 2);
    }
    const goldPrefix = (state: SemanticDesignState) => ({
      ...state, instances: state.instances.slice(0, -1), attachments: state.attachments.slice(0, -1),
    });
    const goldBase = goldPrefix(gold);
    const smallFirst = append(lobster, small, 'lower-eye');
    const totalCombinations = letters.reduce((sum, letter) => sum + letter.allowedColors.length, 0);
    expect(totalCombinations).toBe(286);
    for (const letter of letters) {
      const productId = letter.id;
      audit(append(goldBase, productId, 'outer', 'instance-connector-charm'), 'gold letter ' + productId);
      audit(append(smallFirst, productId, 'outer', 'p1'), 'letter small ' + productId);
      for (const [left, right] of [['outer', 'outer-2'], ['outer-2', 'outer']]) {
        const primary = append(first, productId, left, 'p1');
        const restPose = resolveTransforms(primary, catalog);
        if (!restPose.ok) throw Error('Invalid letter rest pose');
        const ring = catalog.productById[large];
        const child = primary.instances.at(-1)!;
        const from = new Vector3().fromArray(ring.anchors.find(anchor => anchor.id === left)!.position)
          .applyMatrix4(matrix(restPose.byInstanceId.get('p1')!));
        const to = new Vector3().fromArray(letter.anchors[0].position).applyMatrix4(matrix(restPose.byInstanceId.get(child.id)!));
        expect(from.distanceTo(to)).toBeLessThan(1e-9);
        audit(primary, 'letter large ' + left + ' ' + productId);
        for (const sibling of letters) {
          const request = { productId: sibling.id, colorId: sibling.defaultColorId, parentInstanceId: 'p1', parentAnchorId: right,
            createInstanceId: () => 'second-resin' };
          expect(attachComponent(primary, catalog, request)).toMatchObject({ ok: false, reasonCode: 'WP2-RULE-NOT-ALLOWED' });
          const invalid = {
            ...primary, instances: [...primary.instances, { id: 'second-resin', productId: sibling.id, colorId: sibling.defaultColorId }],
            attachments: [...primary.attachments, { parentInstance: 'p1', parentAnchor: right,
              childInstance: 'second-resin', childAnchor: 'top-bail', rotationOffset: [0,0,0,1] }],
          };
          expect(validateSemanticDesign(invalid, catalog)).toMatchObject({ ok: false,
            errors: [{ code: 'WP2-RULE-NOT-ALLOWED' }, { code: 'WP2-RULE-NOT-ALLOWED' }] });
          rejectedDirectResinPairs++;
        }
      }
    }
    expect(rejectedDirectResinPairs).toBe(26 * 26 * 2);
    const sampleLetters = letters.filter(letter => /-[aiwjhm]$/.test(letter.id))
      .map(({ id: productId, defaultColorId: colorId }) => ({ productId, colorId }));
    for (const [i, letter] of sampleLetters.entries()) {
      const other = sampleLetters[(i + 1) % sampleLetters.length];
      for (const [left, right] of [['outer', 'outer-2'], ['outer-2', 'outer']]) {
        const primary = append(first, letter.productId, left, 'p1', letter.colorId);
        for (const size of rings) {
          audit(append(primary, other.productId, right, 'p1', other.colorId, size),
            'bridge resin ' + letter.productId + ' ' + other.productId + ' ' + right + ' ' + size, 2);
        }
        audit(append(primary, 'charm-03-mini-star', right, 'p1'), 'dual resin ' + letter.productId + ' ' + right, 2);
      }
    }
    const singleLeft = append(first,hub,'outer','p1');
    const singleRight = append(first,hub,'outer-2','p1');
    expect([...audit(singleLeft,'single primary')]).toEqual([...audit(singleRight,'single secondary')]);
    const withoutFigure = { ...gold,
      instances: gold.instances.filter(instance => instance.id !== 'instance-figure-8'),
      attachments: gold.attachments.filter(edge => edge.childInstance !== 'instance-figure-8') };
    const recentred = audit(withoutFigure,'recentered');
    const switched = { ...withoutFigure, attachments: withoutFigure.attachments.map(edge =>
      edge.parentInstance === 'instance-connector-top' ? { ...edge, parentAnchor: 'outer-2' } : edge) };
    expect([...recentred]).toEqual([...audit(switched,'recentered secondary')]);
    for (const leftPort of ['left-eye','right-eye']) {
      const host = append(gold,large,leftPort,'instance-split-ring');
      const hostId = host.instances.at(-1)!.id;
      const left = append(host,small,'outer',hostId);
      audit(append(left,small,'outer-2',hostId),'side dual '+leftPort);
    }
    const short = 'chain-01-metal-extender-4link';
    const branchedChains = append(append(gold,short,'right-eye','instance-split-ring'),short,'outer','instance-figure-8');
    audit(branchedChains,'gold chains');
    const chainProducts = catalog.products.filter(product => product.chainLinks);
    for (const splitChain of chainProducts) for (const figureChain of chainProducts) {
      const splitSwap = next(swapChain(branchedChains,catalog,{ instanceId: 'p6', targetProductId: splitChain.id }));
      const both = next(swapChain(splitSwap,catalog,{ instanceId: 'p7', targetProductId: figureChain.id }));
      audit(both, `gold chains ${splitChain.id} + ${figureChain.id}`);
    }
    const figure = append(first,'connector-02-figure-8');
    const split = append(figure,hub);
    for (const v of sampleLetters) {
      audit(append(append(split,small,'lower-eye'),v.productId,'outer','p4',v.colorId),v.colorId);
    }
    let hubBridges = 0;
    for (const state of [split,next(swapBase(root,catalog,{targetProductId:hub}))]) {
      const id = state.instances.at(-1)!.id;
      let occupied = state;
      for (const port of ['lower-eye','left-eye','right-eye']) occupied = append(occupied,small,port,id);
      audit(occupied,'hub');
      for (const port of ['lower-eye','left-eye','right-eye']) {
        for (const v of [...variants, ...sampleLetters]) {
          const direct = attachComponent(state,catalog,{...v,parentInstanceId:id,parentAnchorId:port,createInstanceId:()=>'direct'});
          expect(direct.ok).toBe(false);
          const auto = next(attachComponent(state,catalog,{...v,parentInstanceId:id,parentAnchorId:port,
            bridgeWithConnector:true,createInstanceId:ids=>'auto'+ids.length}));
          expect(auto.instances.at(-2)?.productId).toBe(id === 'instance-base' ? large : small);
        }
        for (const v of [...variants, ...sampleLetters]) for (const size of rings) {
          audit(append(state,v.productId,port,id,v.colorId,size),'hub charm '+(id === 'instance-base' ? 'root' : 'attached')+' '+port+' '+v.colorId+' '+size);
          hubBridges++;
        }
      }
      for (const child of ['chain-01-metal-extender-4link','chain-02-plastic-oval']) {
        let branches = occupied;
        for (const edge of occupied.attachments.filter(edge => edge.parentInstance === id)) {
          branches = append(branches,child,'outer',edge.childInstance);
        }
        audit(branches,'hub branches '+child);
      }
    }
    for (const a of rings) for (const b of rings) {
      const pair = append(append(lobster,a,'lower-eye'),b);
      const frames = audit(pair,'pair');
      const distance = new Vector3(...frames.get('p1')!.position).distanceTo(new Vector3(...frames.get('p2')!.position));
      expect(crosses(surfaces.get(a)!,surfaces.get(b)!,new Matrix4().makeTranslation(0,-distance,0))).toBe(true);
      expect(crosses(aperture(b),surfaces.get(a)!,new Matrix4().makeTranslation(0,.2,0))).toBe(false);
      for (const c of rings) {
        const triple = append(pair,c);
        const before = serializeSavedDesignV3Json(triple,catalog);
        expect(before.ok).toBe(true);
        const poses = audit(triple,'triple');
        const reordered = display({...triple,attachments:[...triple.attachments].reverse()});
        expect([...poses]).toEqual([...reordered]);
        expect(serializeSavedDesignV3Json(triple,catalog)).toEqual(before);
        const q = new Quaternion().fromArray(poses.get('p1')!.rotation);
        for (const id of ['p2','p3']) {
          q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2));
          expect(q.angleTo(new Quaternion().fromArray(poses.get(id)!.rotation))).toBeLessThan(1e-6);
        }
      }
    }
    for (const v of [...variants, ...sampleLetters]) audit(append(starter,v.productId,'outer','instance-connector-bottom',v.colorId),'bottom '+v.colorId);
    const firstBranch = append(starter,large,'link-19','instance-chain');
    const shortBranch = append(firstBranch,'chain-01-metal-extender-4link');
    const extended = append(shortBranch,'chain-02-plastic-oval','bottom-end');
    const ended = append(extended,small,'bottom-end');
    const weighted = append(ended,'charm-03-mini-star');
    const progression = audit(weighted,'progressive',4);
    for (const [index,target] of [45,25,14,7,3].entries()) {
      const frame = progression.get('p'+(index+4))!;
      const tilt = new Vector3(0,1,0).transformDirection(matrix(frame)).angleTo(new Vector3(0,1,0))*180/Math.PI;
      expect(tilt).toBeCloseTo(target,7);
    }
    let assemblies = 0, rejected = 0, largeSides = 0, smallSides = 0, directDenied = 0, smallDenied = 0;
    for (const chain of catalog.products.filter(p => p.chainLinks)) {
      const state = next(swapChain(starter,catalog,{targetProductId:chain.id}));
      const parts = chain.chainLinks!.links.map(link => linkSurfaces.get(chain.id+'/'+link.id)!);
      parts.forEach((part,i) => expect(parts.slice(i+1).some(other => crosses(part,other))).toBe(false));
      for (const base of catalog.products.filter(p => p.role === 'base' || p.id === hub)) {
        const swapped = next(swapBase(state,catalog,{targetProductId:base.id}));
        for (const top of rings) for (const bottom of rings) {
          const instances = [...swapped.instances];
          instances[1] = {...instances[1],productId:top};
          instances[3] = {...instances[3],productId:bottom};
          if (top === small && catalog.products.slice(0,3).includes(base)) {
            expect(resolveTransforms({...swapped,instances},catalog).ok).toBe(false);
            rejected++;
            continue;
          }
          audit({...swapped,instances},'assembly '+chain.id+' '+base.id);
          assemblies++;
        }
      }
      for (const link of chain.chainLinks!.links) for (const slot of link.slotAnchorIds) {
        for (const size of rings) {
          const side = append(state,size,slot,'instance-chain');
          for (const child of ['chain-01-metal-extender-4link','chain-02-plastic-oval',size]) {
            const branch = append(side,child);
            const frames = audit(branch,'branch '+chain.id+' '+slot+' '+size+' '+child,4);
            const last = frames.get(branch.instances.at(-1)!.id)!;
            const tilt = new Vector3(0,1,0).applyQuaternion(new Quaternion().fromArray(last.rotation)).angleTo(new Vector3(0,1,0))*180/Math.PI;
            check(tilt >= 18 && tilt <= 32,'decay branch '+child);
            if (rings.includes(child)) {
              const normal = (id: string) => new Vector3(0,0,1).applyQuaternion(new Quaternion().fromArray(frames.get(id)!.rotation));
              check(Math.abs(normal('p4').dot(normal('p5'))) < 1e-8,'interlock branch '+child);
            }
          }
        }
        for (const v of [...variants, ...sampleLetters]) {
          const request = {...v,parentInstanceId:'instance-chain',parentAnchorId:slot,createInstanceId:(ids: readonly string[])=>'side'+ids.length};
          const requiresLarge = requiresLargeBridge(chain.id,slot,v.productId);
          expect(requiresBridge(chain,chain.anchors.find(anchor => anchor.id === slot)!,catalog.productById[v.productId])).toBe(true);
          expect(attachComponent(state,catalog,request).ok).toBe(false);
          directDenied++;
          const auto = next(attachComponent(state,catalog,{...request,bridgeWithConnector:true}));
          expect(auto.instances.at(-2)?.productId).toBe(requiresLarge ? large : small);
          for (const bridgeProductId of rings) {
            const bridged = attachComponent(state,catalog,{...request,bridgeWithConnector:true,bridgeProductId});
            if (bridgeProductId === small && requiresLarge) {
              expect(bridged.ok).toBe(false);
              smallDenied++;
              continue;
            }
            audit(next(bridged),chain.id+' '+slot+' '+bridgeProductId+' '+v.colorId,4);
            if (bridgeProductId === large) largeSides++;
            else smallSides++;
          }
        }
      }
    }
    expect({ assemblies, rejected, hubBridges, largeSides, smallSides, directDenied, smallDenied })
      .toEqual({ assemblies: 56, rejected: 24, hubBridges: 108, largeSides: 405, smallSides: 165, directDenied: 405, smallDenied: 240 });
    const counts: Record<string,number> = {};
    for (const [joint,count] of failures) {
      const [check,caseName] = joint.split(' ');
      const family = caseName.startsWith('chain-') ? 'side charm' : caseName;
      const key = check + ' ' + family;
      counts[key] = (counts[key] ?? 0) + count;
    }
    const examples = [...failures].slice(0,100).map(([joint,count])=>joint+' ('+count+')').join('\n');
    const tally = (predicate: (label: string) => boolean) =>
      [...failures].reduce((sum, [label, count]) => sum + (predicate(label) ? count : 0), 0);
    console.info('Mesh audit', { letters: letters.length, totalCombinations, rejectedDirectResinPairs,
      assemblies, rejected, hubBridges, largeSides, smallSides, directDenied, smallDenied,
      crossings: tally(label => label.startsWith('cross ')),
      orientationFailures: tally(label => /^(upright|front|charm tilt|drape|decay|interlock) /.test(label)),
      apertureMisses: tally(label => label.startsWith('gap ')),
      branchCrossings: tally(label => label.startsWith('cross branch ') || label.startsWith('cross bridge ') ||
        label.startsWith('cross hub ') || label.startsWith('cross chain-')),
    });
    expect(failures.size,JSON.stringify(counts)+'\n'+examples).toBe(0);
  } finally {
    leases.forEach(({lease}) => lease.release());
    provider.dispose();
  }
},120000);
