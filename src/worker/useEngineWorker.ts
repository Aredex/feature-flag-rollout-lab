import { useCallback, useEffect, useRef, useState } from 'react';
import type { EngineOutput } from '../domain/engine';

type WorkerOutboundMessage =
  | { type: 'result'; requestId: string; output: EngineOutput }
  | { type: 'error'; requestId: string; message: string };

export type RunState = 'idle' | 'running' | 'completed' | 'cancelled' | 'errored';

interface PendingRequest {
  resolve: (output: EngineOutput) => void;
  reject: (error: Error) => void;
}

/** React hook that owns a single Web Worker instance running the domain engine, exposing a
 * promise-based `run()` plus a cooperative `cancel()` (05-arquitectura-tecnica.md: "procesamiento
 * cancelable fuera del hilo principal"). */
export function useEngineWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<Map<string, PendingRequest>>(new Map());
  const currentRequestIdRef = useRef<string | null>(null);
  const [state, setState] = useState<RunState>('idle');

  useEffect(() => {
    const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent<WorkerOutboundMessage>) => {
      const message = event.data;
      const pending = pendingRef.current.get(message.requestId);
      if (!pending) return;
      pendingRef.current.delete(message.requestId);
      if (message.type === 'result') {
        pending.resolve(message.output);
      } else {
        pending.reject(new Error(message.message));
      }
    });
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const run = useCallback(async (input: unknown): Promise<EngineOutput> => {
    const worker = workerRef.current;
    if (!worker) throw new Error('El worker aún no está listo.');
    const requestId = crypto.randomUUID();
    currentRequestIdRef.current = requestId;
    setState('running');

    const output = await new Promise<EngineOutput>((resolve, reject) => {
      pendingRef.current.set(requestId, { resolve, reject });
      worker.postMessage({ type: 'run', requestId, input });
    })
      .then((result) => {
        setState(result.status === 'cancelled' ? 'cancelled' : 'completed');
        return result;
      })
      .catch((error: unknown) => {
        setState('errored');
        throw error;
      });

    return output;
  }, []);

  const cancel = useCallback(() => {
    const worker = workerRef.current;
    const requestId = currentRequestIdRef.current;
    if (!worker || !requestId) return;
    worker.postMessage({ type: 'cancel', requestId });
  }, []);

  return { run, cancel, state };
}
