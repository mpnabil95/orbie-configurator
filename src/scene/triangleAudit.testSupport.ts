import { Box3, Matrix4, Mesh, Object3D, Triangle, Vector3 } from 'three';

type Branch = { bounds: Box3; children?: Branch[]; faces?: Triangle[] };

function partition(faces: Triangle[]): Branch {
  const bounds = new Box3();
  for (const {a,b,c} of faces) bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  if (faces.length <= 8) return { bounds, faces };
  const size = bounds.getSize(new Vector3());
  const axis = size.x >= Math.max(size.y,size.z) ? 'x' : size.y > size.z ? 'y' : 'z';
  const key = (t: Triangle) => t.a[axis] + t.b[axis] + t.c[axis];
  faces.sort((a,b) => key(a) - key(b));
  const mid = Math.floor(faces.length / 2);
  return { bounds, children: [partition(faces.slice(0,mid)), partition(faces.slice(mid))] };
}

export function surface(root: Object3D) {
  root.updateWorldMatrix(true,true);
  const faces: Triangle[] = [];
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const { index, attributes } = mesh.geometry;
    const point = (i: number) => new Vector3().fromBufferAttribute(attributes.position, index ? index.getX(i) : i)
      .applyMatrix4(mesh.matrixWorld);
    for (let i=0; i<(index?.count ?? attributes.position.count); i+=3) {
      faces.push(new Triangle(point(i),point(i+1),point(i+2)));
    }
  });
  if (!faces.length) throw Error('Missing mesh');
  return partition(faces);
}

// Separating axes for two triangles, including in-plane axes for coplanar faces.
function intersects(a: Triangle, b: Triangle) {
  const normalA = a.getNormal(new Vector3());
  const normalB = b.getNormal(new Vector3());
  const axis = new Vector3();
  function separates(direction: Vector3) {
    const x = direction.dot(a.a), y = direction.dot(a.b), z = direction.dot(a.c);
    const u = direction.dot(b.a), v = direction.dot(b.b), w = direction.dot(b.c);
    const tolerance = 1e-10 * direction.length();
    return Math.max(x,y,z) + tolerance < Math.min(u,v,w) || Math.max(u,v,w) + tolerance < Math.min(x,y,z);
  }
  if (separates(normalA) || separates(normalB)) return false;
  const edges = ({a,b,c}: Triangle) => [b.clone().sub(a),c.clone().sub(b),a.clone().sub(c)];
  const left = edges(a), right = edges(b);
  for (const edge of left) {
    if (separates(axis.crossVectors(edge,normalA))) return false;
    for (const other of right) if (separates(axis.crossVectors(edge,other))) return false;
  }
  return !right.some(edge => separates(axis.crossVectors(edge,normalB)));
}

export function crosses(left: Branch, right: Branch, transform = new Matrix4()): boolean {
  const box = new Box3();
  function visit(a: Branch,b: Branch): boolean {
    if (!box.copy(b.bounds).applyMatrix4(transform).intersectsBox(a.bounds)) return false;
    if (a.children && (!b.children || a.bounds.max.distanceToSquared(a.bounds.min) >
        b.bounds.max.distanceToSquared(b.bounds.min))) return a.children.some(child => visit(child,b));
    if (b.children) return b.children.some(child => visit(a,child));
    return b.faces!.some(face => {
      const moved = face.clone();
      for (const v of [moved.a,moved.b,moved.c]) v.applyMatrix4(transform);
      return a.bounds.intersectsTriangle(moved) && a.faces!.some(other => intersects(other,moved));
    });
  }
  return visit(left,right);
}
