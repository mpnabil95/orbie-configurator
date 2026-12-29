export type Rapier = typeof import('@dimforge/rapier3d-compat').default;

let cached: Promise<Rapier> | undefined;

async function importRapier(): Promise<Rapier> {
  const { default: rapier } = await import('@dimforge/rapier3d-compat');
  await rapier.init();
  return rapier;
}

/** Downloads Rapier on first use only. A failed attempt is forgotten so it can be retried. */
export function loadRapier(load: () => Promise<Rapier> = importRapier): Promise<Rapier> {
  cached ??= load().catch(error => {
    cached = undefined;
    throw error;
  });
  return cached;
}
