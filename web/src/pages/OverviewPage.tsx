import {
  ArrowRight,
  Cpu,
  FileOutput,
  FolderTree,
  Github,
  Layers,
  ShieldCheck,
  Terminal,
  Variable,
} from 'lucide-react';
import { CodeBlock } from '../components/CodeBlock';
import { GITHUB_URL } from '../components/Navbar';
import { TerminalPreview } from '../components/TerminalPreview';
import type { AppRoute } from '../types/shell';

interface OverviewPageProps {
  onNavigate: (route: AppRoute) => void;
  onCopyToast: (msg: string) => void;
}

const FEATURES = [
  {
    icon: Terminal,
    title: 'Modular C++17 Engine',
    desc: 'Separate lexer, parser, environment expander, executor, and built-in command dispatcher with clean RAII file descriptor wrappers.',
  },
  {
    icon: Cpu,
    title: 'POSIX Process Control',
    desc: 'Spawns external programs with fork(), execvp(), and waitpid(), handling EINTR retries, exit statuses, and background job reaping.',
  },
  {
    icon: Layers,
    title: 'Multi-Stage Pipelines',
    desc: 'Connects two or more commands via pipe() and dup2(), closing unused descriptors in both parent and child so EOF propagates cleanly.',
  },
  {
    icon: FileOutput,
    title: 'Stream Redirection',
    desc: 'Supports input (<), output truncate (>), append (>>), and stderr (2>, 2>>) redirection with safe descriptor save/restore for built-ins.',
  },
  {
    icon: Variable,
    title: 'Quoting & Expansion',
    desc: 'WordPart segments preserve expandability across single quotes, double quotes, escapes, $VAR, ${VAR}, $?, and mixed tokens.',
  },
  {
    icon: ShieldCheck,
    title: 'Safe Browser Simulation',
    desc: 'The web playground executes a deterministic TypeScript simulator over an in-memory filesystem with zero eval or backend shell access.',
  },
];

const ARCH_STEPS = [
  'User Input',
  'Lexer',
  'Parser',
  'Command AST',
  'Executor',
  'Built-ins / Processes / Pipelines',
  'Exit Status',
];

const STACK = [
  'C++17',
  'CMake',
  'POSIX Syscalls',
  'GoogleTest',
  'ASan / UBSan',
  'React 18',
  'TypeScript',
  'Vite',
  'xterm.js',
  'Vitest',
  'Playwright',
  'GitHub Actions',
];

export function OverviewPage({ onNavigate, onCopyToast }: OverviewPageProps) {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="badge badge-accent">
              <Terminal size={13} aria-hidden="true" />
              <span>C++17 Systems Programming Project</span>
            </span>
            <h1 className="hero-title">Explore how a shell works.</h1>
            <p className="hero-subtitle">
              MiniShell is a C++ systems programming project exploring process execution, pipelines,
              redirection and shell parsing — paired with a safe, interactive browser playground.
            </p>
            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('playground')}
              >
                <span>Open Playground</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <a
                href={GITHUB_URL}
                className="btn btn-secondary"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github size={16} aria-hidden="true" />
                <span>View Source</span>
              </a>
            </div>
          </div>

          <TerminalPreview />
        </div>
      </section>

      <section className="section" aria-labelledby="features-heading">
        <div className="container">
          <div className="section-header">
            <h2 id="features-heading" className="section-title">
              Built on real operating-system fundamentals
            </h2>
            <p className="section-desc">
              Every feature in MiniShell maps directly to core POSIX primitives and verifiable unit
              and integration tests.
            </p>
          </div>
          <div className="grid-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <article key={title} className="card">
                <div className="feature-icon" aria-hidden="true">
                  <Icon size={18} />
                </div>
                <h3 className="feature-title">{title}</h3>
                <p className="feature-desc">{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="arch-overview-heading">
        <div className="container">
          <div className="row-between" style={{ marginBottom: 24 }}>
            <div>
              <h2 id="arch-overview-heading" className="section-title">
                Execution pipeline
              </h2>
              <p className="section-desc">
                Input flows through deterministic stages from raw text to exit status.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('architecture')}
            >
              <FolderTree size={14} aria-hidden="true" />
              <span>Inspect Architecture</span>
            </button>
          </div>

          <div className="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              {ARCH_STEPS.map((step, idx) => (
                <div key={step} style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className={`badge ${idx === 4 || idx === 5 ? 'badge-accent' : ''}`}
                    style={{ fontSize: '0.84rem', padding: '6px 12px', borderRadius: 8 }}
                  >
                    {step}
                  </span>
                  {idx < ARCH_STEPS.length - 1 && (
                    <ArrowRight size={14} className="muted" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="install-heading">
        <div className="container">
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div>
              <h2 id="install-heading" className="section-title">
                Build the native shell
              </h2>
              <p className="section-desc" style={{ marginBottom: 16 }}>
                Run on Linux, macOS, or Windows via WSL (Ubuntu/Debian). No Docker required.
              </p>
              <CodeBlock
                label="Linux / WSL"
                onCopyToast={onCopyToast}
                code={`git clone https://github.com/Gunjannnn30/minishell.git
cd minishell
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
./build/minishell`}
              />
            </div>

            <div>
              <h2 className="section-title">Technical stack</h2>
              <p className="section-desc" style={{ marginBottom: 16 }}>
                Native systems code paired with a modern TypeScript frontend and automated CI.
              </p>
              <div className="card">
                <div className="tech-chips">
                  {STACK.map((item) => (
                    <span key={item} className="badge" style={{ borderRadius: 8, padding: '6px 11px' }}>
                      {item}
                    </span>
                  ))}
                </div>
                <div style={{ marginTop: 20, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onNavigate('docs')}
                  >
                    Read Documentation
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onNavigate('case-study')}
                  >
                    Engineering Case Study
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
