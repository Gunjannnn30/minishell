const ADRS = [
  {
    id: 'ADR-001',
    title: 'Per-segment WordPart expandability instead of sentinel markers',
    status: 'Accepted',
    decision:
      'Represent each word token as a list of { text, expandable } segments during lexing rather than inserting hidden placeholder bytes.',
    tradeoff:
      'Slightly more memory per token than a flat std::string, in exchange for zero collision bugs on mixed tokens like pre"$VAR"\'$VAR\'post.',
  },
  {
    id: 'ADR-002',
    title: 'RAII UniqueFd and FdGuard for POSIX descriptor safety',
    status: 'Accepted',
    decision:
      'Wrap every pipe, opened redirection file, and duplicated builtin descriptor in non-copyable RAII classes.',
    tradeoff:
      'Minor boilerplate header code, but eliminates leaked descriptors across error paths and guarantees EOF propagation in multi-stage pipelines.',
  },
  {
    id: 'ADR-003',
    title: 'Client-side deterministic simulator for the public web playground',
    status: 'Accepted',
    decision:
      'Mirror the native lexer, parser, and expansion semantics in TypeScript with an in-memory virtual filesystem instead of hosting a remote container shell.',
    tradeoff:
      'Limits the browser demo to a curated command set rather than arbitrary Linux binaries, but guarantees zero remote code execution risk, instant latency, and zero hosting cost.',
  },
  {
    id: 'ADR-004',
    title: 'Shared test fixtures across native C++ and browser TypeScript',
    status: 'Accepted',
    decision:
      'Maintain lexer, expansion, and syntax-error cases in fixtures/shared_cases.json and verify them in both GoogleTest and Vitest.',
    tradeoff:
      'Requires keeping both implementations aligned on the shared subset, which prevents documentation and playground drift.',
  },
];

export function CaseStudyPage() {
  return (
    <div className="container">
      <div className="page-header">
        <span className="badge badge-accent" style={{ marginBottom: 12 }}>
          Product &amp; Engineering Case Study
        </span>
        <h1 className="page-title">Designing MiniShell for clarity and safety</h1>
        <p className="page-subtitle">
          How a systems programming project was shaped into a verifiable C++17 shell and an
          approachable, recruiter-ready interactive web product.
        </p>
      </div>

      <div className="stack-4" style={{ paddingBottom: 64 }}>
        <div className="grid-2">
          <section className="card">
            <h2 className="feature-title">Problem statement</h2>
            <p className="feature-desc">
              Systems programming portfolios are often difficult to evaluate quickly: recruiters and
              learners rarely have a Linux toolchain ready just to clone, compile, and test a C++
              shell. At the same time, hosting a live server-side shell creates severe security and
              cost exposure.
            </p>
          </section>

          <section className="card">
            <h2 className="feature-title">Target users</h2>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              <li>Computer science students learning POSIX processes and descriptors.</li>
              <li>Developers exploring how lexing, parsing, and pipelines interact.</li>
              <li>Technical recruiters evaluating architecture, testing, and code quality.</li>
            </ul>
          </section>
        </div>

        <section className="card">
          <h2 className="feature-title">Product goals &amp; scope</h2>
          <div className="grid-2" style={{ marginTop: 12 }}>
            <div>
              <h3 style={{ margin: '0 0 6px', fontSize: '0.9rem', color: 'var(--success)' }}>In scope</h3>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                <li>Native C++17 shell with POSIX processes, pipelines, redirection, env vars, history, and basic job control.</li>
                <li>Browser-local xterm.js playground with virtual filesystem and educational process tree.</li>
                <li>Automated CI covering Linux builds, ASan/UBSan, Vitest, and Playwright.</li>
                <li>Clear documentation, WSL guide, and MIT license.</li>
              </ul>
            </div>
            <div>
              <h3 style={{ margin: '0 0 6px', fontSize: '0.9rem', color: 'var(--warning)' }}>Out of scope (v1)</h3>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                <li>Remote command execution or Docker-based playground sandboxes.</li>
                <li>Full POSIX scripting language (<code>if</code>, <code>for</code>, functions).</li>
                <li>Fabricated usage stats, stars, or synthetic benchmarks.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="feature-title">User stories</h2>
          <div className="grid-3" style={{ marginTop: 12 }}>
            <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
              <strong style={{ fontSize: '0.85rem' }}>Learner</strong>
              <p className="feature-desc" style={{ marginTop: 6 }}>
                As a learner, I want to run a multi-stage pipeline and inspect the process tree and
                syscalls behind each stage.
              </p>
            </div>
            <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
              <strong style={{ fontSize: '0.85rem' }}>Developer</strong>
              <p className="feature-desc" style={{ marginTop: 6 }}>
                As a developer, I want reproducible CMake commands and WSL instructions to build and
                test the native shell locally.
              </p>
            </div>
            <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
              <strong style={{ fontSize: '0.85rem' }}>Recruiter</strong>
              <p className="feature-desc" style={{ marginTop: 6 }}>
                As a recruiter, I want to reach a working live demo immediately from the landing page
                and inspect real architecture decisions.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="adrs-heading">
          <h2 id="adrs-heading" className="section-title" style={{ marginBottom: 16 }}>
            Architecture Decision Records (ADRs)
          </h2>
          <div className="grid-2">
            {ADRS.map((adr) => (
              <article key={adr.id} className="card">
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <span className="mono text-accent" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                    {adr.id}
                  </span>
                  <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>
                    {adr.status}
                  </span>
                </div>
                <h3 className="feature-title">{adr.title}</h3>
                <p className="feature-desc" style={{ marginBottom: 8 }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Decision: </strong>
                  {adr.decision}
                </p>
                <p className="feature-desc">
                  <strong style={{ color: 'var(--text-primary)' }}>Trade-off: </strong>
                  {adr.tradeoff}
                </p>
              </article>
            ))}
          </div>
        </section>

        <div className="grid-2">
          <section className="card">
            <h2 className="feature-title">Testing &amp; security strategy</h2>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>Native GoogleTest suite validates lexing, parsing, expansion, built-ins, redirection, pipelines, history permissions (0600), and real child-process integration.</li>
              <li>AddressSanitizer and UndefinedBehaviorSanitizer run in Linux CI with <code>-Wall -Wextra -Wpedantic -Wshadow -Wconversion -Werror</code>.</li>
              <li>Web app runs Vitest unit tests, TypeScript strict checking, ESLint, and Playwright smoke tests across desktop and mobile widths.</li>
              <li>Frontend enforces CSP headers in <code>vercel.json</code>, avoids unsafe HTML rendering, and never executes user input via <code>eval</code> or a backend shell.</li>
            </ul>
          </section>

          <section className="card">
            <h2 className="feature-title">Lessons learned &amp; roadmap</h2>
            <p className="feature-desc" style={{ marginBottom: 10 }}>
              Building both a native POSIX engine and a browser mirror highlighted subtle edge cases
              early — such as <code>foo2&gt;bar</code> tokenization, parent-side pipe closure for EOF,
              and keeping <code>setpgid()</code> race-free across fork.
            </p>
            <div className="stack-2" style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              <div><span className="badge badge-accent">P1</span> Logical operators (<code>&amp;&amp;</code>, <code>||</code>) and <code>2&gt;&amp;1</code> redirection</div>
              <div><span className="badge">P2</span> Glob expansion (<code>*</code>, <code>?</code>) and tab completion</div>
              <div><span className="badge">P3</span> Command substitution <code>$(...)</code> and heredocs (<code>&lt;&lt;</code>)</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
