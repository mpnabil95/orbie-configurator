import { describe, expect, it } from 'vitest';
import {
  getFoundationStatus,
  PHASE_LABEL,
  PROJECT_NAME,
  WORK_PACKAGE_LABEL,
} from './foundationStatus';

describe('WP-0 repository identity', () => {
  it('exposes the approved project and work-package labels', () => {
    expect(PROJECT_NAME).toBe('3D DIY Charm Configurator');
    expect(PHASE_LABEL).toBe('Phase 5 — AI Agent Development');
    expect(WORK_PACKAGE_LABEL).toBe('WP-0 — Repository & Environment Foundation');
  });

  it('reports only the scaffolded foundation state', () => {
    expect(getFoundationStatus()).toBe('scaffolded');
  });
});
