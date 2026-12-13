import {
  getFoundationStatus,
  PHASE_LABEL,
  PROJECT_NAME,
  WORK_PACKAGE_LABEL,
} from './foundationStatus';

export function App() {
  const status = getFoundationStatus();

  return (
    <main className="foundation-page">
      <section className="foundation-card" aria-labelledby="project-title">
        <div className="foundation-eyebrow">INTERNAL ENGINEERING WORKSPACE</div>
        <div className="foundation-orbit" aria-hidden="true">
          <span className="orbit-dot orbit-dot--pink" />
          <span className="orbit-dot orbit-dot--lilac" />
          <span className="orbit-dot orbit-dot--cyan" />
        </div>
        <p className="foundation-phase">{PHASE_LABEL}</p>
        <h1 id="project-title">{PROJECT_NAME}</h1>
        <p className="foundation-work-package">{WORK_PACKAGE_LABEL}</p>
        <div className="foundation-status" role="status">
          <span className="status-indicator" />
          Repository scaffolded
        </div>
        <p className="foundation-note">
          This is a technical scaffold used to verify the application toolchain. It is not the
          customer-facing configurator and does not implement MVP product behavior yet.
        </p>
        <p className="foundation-meta">Bootstrap state: {status}</p>
      </section>
    </main>
  );
}
