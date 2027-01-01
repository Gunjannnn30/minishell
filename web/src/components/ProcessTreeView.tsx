import type { ProcessNode } from '../types/shell';

interface ProcessTreeViewProps {
  node: ProcessNode | null;
}

function TreeNodeItem({ node }: { node: ProcessNode }) {
  const roleClass =
    node.role === 'shell'
      ? 'tree-node-shell'
      : node.role === 'pipe'
        ? 'tree-node-pipe'
        : node.role === 'file'
          ? 'tree-node-file'
          : '';

  const badgeClass =
    node.role === 'shell'
      ? 'badge-accent'
      : node.role === 'pipe'
        ? 'badge-warning'
        : node.role === 'file' || node.role === 'builtin'
          ? 'badge-success'
          : '';

  return (
    <div className="stack-2">
      <div className={`tree-node ${roleClass}`}>
        <div className="tree-node-head">
          <span className="tree-node-label">{node.label}</span>
          <span className={`badge ${badgeClass}`}>
            {node.role === 'pipe' ? 'kernel pipe' : node.role === 'file' ? 'fd redirect' : `PID ${node.pid}`}
          </span>
        </div>
        <p className="tree-node-detail">{node.detail}</p>
        <div className="syscall-list">
          {node.syscalls.map((sc) => (
            <span key={sc} className="syscall-chip">
              {sc}
            </span>
          ))}
        </div>
      </div>

      {node.children && node.children.length > 0 && (
        <div className="tree-children">
          {node.children.map((child) => (
            <TreeNodeItem key={child.id} node={child} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ProcessTreeView({ node }: ProcessTreeViewProps) {
  if (!node) {
    return (
      <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
        Run a command or select an example to inspect the simulated POSIX process tree and system calls.
      </p>
    );
  }

  return (
    <div className="tree-root" aria-label="Simulated process tree">
      <TreeNodeItem node={node} />
    </div>
  );
}
