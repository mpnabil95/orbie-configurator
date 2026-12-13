# WP-0 environment baseline

Date: 13 December 2026

| Item | Observed |
|---|---|
| OS/container | Linux execution container |
| Node.js | v22.16.0 |
| npm | 10.9.2 |
| npm registry connectivity | BLOCKED — DNS resolution for `registry.npmjs.org` returned `EAI_AGAIN` |
| Package install | NOT RUN / BLOCKED |
| package-lock.json | NOT GENERATED; do not hand-author |
| typecheck / lint / Vitest / Vite build | BLOCKED pending dependency installation |

Node 22.16.0 meets Vite 8's documented Node requirement (`^20.19.0 || >=22.12.0`). The selected `@vitejs/plugin-react` 6.3.1 declares Vite `^8.0.0` and Node `^20.19.0 || >=22.12.0`. R3F 9's peer line supports React 19 and Three.js >=0.156.0. TypeScript 6.0.3 was selected rather than TypeScript 7.0.2 because the current typescript-eslint supported TypeScript range is `>=4.8.4 <6.1.0`.

External version references reviewed on 13 December 2026:
- React 19.3.1: https://www.npmjs.com/package/react
- React DOM 19.3.1: https://www.npmjs.com/package/react-dom
- R3F 9.8.2: https://www.npmjs.com/package/@react-three/fiber
- Three.js 0.187.0: https://www.npmjs.com/package/three
- Vite 8.4.2: https://www.npmjs.com/package/vite
- @vitejs/plugin-react 6.3.1: https://www.npmjs.com/package/@vitejs/plugin-react
- TypeScript 6.0.3: https://github.com/microsoft/TypeScript/releases
- typescript-eslint supported versions: https://typescript-eslint.io/users/dependency-versions/
- Vite Node support: https://vite.dev/blog/announcing-vite8
