import { useCallback, useRef, useState } from 'react';
import { MiniShellSimulator } from '../simulator/shell';
import type { ExecutionResult, ProcessNode } from '../types/shell';

export interface TranscriptLine {
  prompt: string;
  command: string;
  stdout: string;
  stderr: string;
  exitStatus: number;
}

export function useShellSession() {
  const simulatorRef = useRef<MiniShellSimulator>(new MiniShellSimulator());
  const [lastResult, setLastResult] = useState<ExecutionResult | null>(null);
  const [lastCommand, setLastCommand] = useState<string>('');
  const [processTree, setProcessTree] = useState<ProcessNode | null>(null);
  const [exitStatus, setExitStatus] = useState<number>(0);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);

  const execute = useCallback((line: string): ExecutionResult => {
    const sim = simulatorRef.current;
    const promptBefore = sim.getPrompt();
    const result = sim.execute(line);
    setLastCommand(line);
    setLastResult(result);
    setExitStatus(result.exitStatus);
    if (result.processTree) {
      setProcessTree(result.processTree);
    }
    if (result.clearRequested) {
      setTranscript([]);
    } else if (line.trim()) {
      setTranscript((prev) => [
        ...prev,
        {
          prompt: promptBefore,
          command: line,
          stdout: result.stdout,
          stderr: result.stderr,
          exitStatus: result.exitStatus,
        },
      ]);
    }
    return result;
  }, []);

  const resetSession = useCallback(() => {
    simulatorRef.current.reset();
    setLastResult(null);
    setLastCommand('');
    setProcessTree(null);
    setExitStatus(0);
    setTranscript([]);
  }, []);

  const getPrompt = useCallback(() => simulatorRef.current.getPrompt(), []);
  const getHistory = useCallback(() => simulatorRef.current.getHistory(), []);

  return {
    execute,
    resetSession,
    getPrompt,
    getHistory,
    lastResult,
    lastCommand,
    processTree,
    exitStatus,
    transcript,
  };
}
