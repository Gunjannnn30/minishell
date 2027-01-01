import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  label?: string;
  onCopyToast?: (msg: string) => void;
}

export function CodeBlock({ code, label = 'bash', onCopyToast }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      onCopyToast?.('Copied snippet to clipboard');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onCopyToast?.('Copy failed — select and copy manually');
    }
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span>{label}</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={handleCopy}
          aria-label={`Copy ${label} snippet`}
        >
          {copied ? <Check size={14} className="text-success" /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
