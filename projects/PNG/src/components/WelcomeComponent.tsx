/**
 * Provides a small project-owned React component for the independent preview.
 * It has no dependency on the core application, backend, or preview state.
 * Phase 3 can expose this same component through Module Federation without
 * changing its implementation or mounting a second React root in the host.
 */
export default function WelcomeComponent() {
  return (
    <section aria-label="Project welcome">
      <h2>Welcome from P&amp;G Project</h2>
      <p>This component belongs to an independent project application.</p>
    </section>
  )
}
