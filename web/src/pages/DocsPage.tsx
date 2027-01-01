import { CodeBlock } from '../components/CodeBlock';

interface DocsPageProps {
  onCopyToast: (msg: string) => void;
}

const TOC = [
  { id: 'getting-started', label: 'Getting started' },
  { id: 'installation', label: 'Installation (Linux / WSL)' },
  { id: 'commands', label: 'Supported commands' },
  { id: 'parsing', label: 'Parsing rules' },
  { id: 'pipelines', label: 'Pipelines' },
  { id: 'redirection', label: 'Redirection' },
  { id: 'variables', label: 'Environment variables' },
  { id: 'jobs', label: 'Job control' },
  { id: 'testing', label: 'Testing' },
  { id: 'limitations', label: 'Limitations' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
];

const COMMAND_ROWS = [
  ['cd [dir]', 'Native & Browser', 'Changes working directory; supports ~ and -.'],
  ['pwd', 'Native & Browser', 'Prints active directory path.'],
  ['echo [-n] [args]', 'Native & Browser', 'Writes arguments to stdout; -n suppresses trailing newline.'],
  ['export [K[=V]]', 'Native & Browser', 'Sets or lists environment variables.'],
  ['unset <name>...', 'Native & Browser', 'Removes environment variables.'],
  ['env', 'Native & Browser', 'Prints sorted environment entries.'],
  ['history [-c]', 'Native & Browser', 'Displays command history; -c clears in-memory history.'],
  ['clear', 'Native & Browser', 'Clears the terminal screen.'],
  ['jobs / fg / bg', 'Native & Simulated', 'Tracks background jobs; browser mode simulates job state.'],
  ['help / exit [code]', 'Native & Browser', 'Shows supported commands or terminates native shell.'],
  ['ls, cat, sort, uniq, wc, grep, head, tail, printf', 'OS / Browser subset', 'External binaries on Linux; built-in simulated subset on web.'],
];

export function DocsPage({ onCopyToast }: DocsPageProps) {
  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">Documentation</h1>
        <p className="page-subtitle">
          Reference guide for building MiniShell natively on POSIX systems, running tests, and
          understanding exact syntax and behavior.
        </p>
      </div>

      <div className="docs-layout">
        <nav className="docs-toc" aria-label="Documentation sections">
          {TOC.map((item) => (
            <a key={item.id} href={`#${item.id}`}>
              {item.label}
            </a>
          ))}
        </nav>

        <article className="docs-article">
          <section id="getting-started" className="docs-section">
            <h2>Getting started</h2>
            <p>
              MiniShell ships in two complementary forms: the native C++17 POSIX shell under{' '}
              <code>native/</code> and the deterministic browser playground under <code>web/</code>.
              No Docker container is required for either workflow.
            </p>
          </section>

          <section id="installation" className="docs-section">
            <h2>Installation (Linux / WSL)</h2>
            <p>
              Because the native shell calls POSIX APIs (<code>fork</code>, <code>execvp</code>,{' '}
              <code>pipe</code>, <code>dup2</code>, <code>waitpid</code>, <code>termios</code>), build
              it on Linux, macOS, or Windows inside WSL.
            </p>
            <h3>Windows WSL setup</h3>
            <CodeBlock
              label="PowerShell (Admin)"
              onCopyToast={onCopyToast}
              code={`wsl --install -d Ubuntu`}
            />
            <h3>Ubuntu / Debian build prerequisites</h3>
            <CodeBlock
              label="bash"
              onCopyToast={onCopyToast}
              code={`sudo apt update
sudo apt install -y build-essential cmake git clang-format`}
            />
            <h3>Configure, build, and test</h3>
            <CodeBlock
              label="bash"
              onCopyToast={onCopyToast}
              code={`cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
./build/minishell`}
            />
            <h3>Run the web app locally</h3>
            <CodeBlock
              label="bash"
              onCopyToast={onCopyToast}
              code={`cd web
npm ci
npm run dev`}
            />
          </section>

          <section id="commands" className="docs-section">
            <h2>Supported commands</h2>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    <th>Command</th>
                    <th>Environment</th>
                    <th>Behavior</th>
                  </tr>
                </thead>
                <tbody>
                  {COMMAND_ROWS.map(([cmd, env, desc]) => (
                    <tr key={cmd}>
                      <td>
                        <code>{cmd}</code>
                      </td>
                      <td>{env}</td>
                      <td>{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="parsing" className="docs-section">
            <h2>Parsing rules</h2>
            <ul>
              <li>Single quotes (<code>&apos;...&apos;</code>) preserve everything literally with no escaping or variable expansion.</li>
              <li>Double quotes (<code>&quot;...&quot;</code>) allow variable expansion and backslash escapes for <code>&quot;</code>, <code>\</code>, <code>$</code>, and backtick.</li>
              <li>Unquoted backslash escapes the next character (including spaces and operators).</li>
              <li>Comments begin with an unquoted <code>#</code> at the start of a token.</li>
              <li>Unterminated quotes or trailing escapes return a syntax error with exit status 2.</li>
            </ul>
          </section>

          <section id="pipelines" className="docs-section">
            <h2>Pipelines</h2>
            <p>
              Pipelines connect stdout of stage <em>i</em> to stdin of stage <em>i + 1</em> using{' '}
              <code>pipe()</code> and <code>dup2()</code>. Both parent and children close unused pipe
              descriptors immediately so downstream readers detect EOF and exit cleanly.
            </p>
            <CodeBlock
              label="minishell"
              onCopyToast={onCopyToast}
              code={`cat notes.txt | sort | uniq
printf hello | wc -c
ls | grep cpp`}
            />
          </section>

          <section id="redirection" className="docs-section">
            <h2>Redirection</h2>
            <p>
              Supported operators: <code>&lt;</code> (stdin), <code>&gt;</code> (stdout truncate),{' '}
              <code>&gt;&gt;</code> (stdout append), <code>2&gt;</code> (stderr truncate), and{' '}
              <code>2&gt;&gt;</code> (stderr append). Output files are created with mode{' '}
              <code>0644</code>.
            </p>
            <CodeBlock
              label="minishell"
              onCopyToast={onCopyToast}
              code={`echo hello > output.txt
echo world >> output.txt
sort < input.txt
ls missing 2> errors.txt`}
            />
          </section>

          <section id="variables" className="docs-section">
            <h2>Environment variables</h2>
            <p>
              Use <code>export KEY=VALUE</code> to define or update variables and{' '}
              <code>unset KEY</code> to remove them. Expansion supports <code>$VAR</code>,{' '}
              <code>${'{VAR}'}</code>, <code>$?</code> (last exit status), and <code>$$</code> (shell PID).
            </p>
            <CodeBlock
              label="minishell"
              onCopyToast={onCopyToast}
              code={`export PROJECT_NAME=MiniShell
echo "$PROJECT_NAME" '$PROJECT_NAME'
echo \${PROJECT_NAME}_v1
unset PROJECT_NAME`}
            />
          </section>

          <section id="jobs" className="docs-section">
            <h2>Job control</h2>
            <p>
              Append <code>&amp;</code> to launch a command or pipeline in a background process group.
              Use <code>jobs</code> to inspect active jobs, <code>fg [%id]</code> to move a job into
              the foreground, and <code>bg [%id]</code> to resume a stopped job.
            </p>
          </section>

          <section id="testing" className="docs-section">
            <h2>Testing</h2>
            <CodeBlock
              label="bash"
              onCopyToast={onCopyToast}
              code={`# Native C++ unit + integration tests (with sanitizers)
cmake -S . -B build-asan -DMINISHELL_ENABLE_SANITIZERS=ON -DMINISHELL_WARNINGS_AS_ERRORS=ON
cmake --build build-asan
ctest --test-dir build-asan --output-on-failure

# Web unit tests, type-check, build, and Playwright e2e
cd web
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e`}
            />
          </section>

          <section id="limitations" className="docs-section">
            <h2>Limitations</h2>
            <ul>
              <li>No glob expansion (<code>*</code>, <code>?</code>), command substitution (<code>$(...)</code>), heredocs, or logical operators (<code>&amp;&amp;</code>, <code>||</code>) yet.</li>
              <li>No shell scripting constructs (<code>if</code>, <code>for</code>, functions).</li>
              <li>Browser playground simulates a documented subset of commands in memory and does not execute host binaries or spawn real OS processes.</li>
              <li>Advanced tty job control applies only when running natively inside an interactive terminal.</li>
            </ul>
          </section>

          <section id="troubleshooting" className="docs-section">
            <h2>Troubleshooting</h2>
            <ul>
              <li><strong>Windows CMake error:</strong> MiniShell requires POSIX headers. Build inside WSL (<code>wsl --install -d Ubuntu</code>).</li>
              <li><strong>GoogleTest download failure:</strong> Install <code>libgtest-dev</code> via apt so CMake uses the system package offline.</li>
              <li><strong>Command not found in playground:</strong> Run <code>help</code> to view the supported browser command subset.</li>
            </ul>
          </section>
        </article>
      </div>
    </div>
  );
}
