import { runEngine } from '../domain/engine';

/**
 * Web Worker entry point: runs the (potentially heavy, population-simulation) engine off the
 * main thread so the UI stays responsive and cancellable, per 05-arquitectura-tecnica.md.
 *
 * Protocol (structured-clone messages only, no functions/closures crossing the boundary):
 *  -> { type: 'run', requestId, input }
 *  -> { type: 'cancel', requestId }
 *  <- { type: 'result', requestId, output }
 *  <- { type: 'error', requestId, message }
 */

interface RunMessage {
  type: 'run';
  requestId: string;
  input: unknown;
}

interface CancelMessage {
  type: 'cancel';
  requestId: string;
}

type InboundMessage = RunMessage | CancelMessage;

const cancelledRequests = new Set<string>();

self.addEventListener('message', (event: MessageEvent<InboundMessage>) => {
  const message = event.data;

  if (message.type === 'cancel') {
    cancelledRequests.add(message.requestId);
    return;
  }

  if (message.type === 'run') {
    const { requestId, input } = message;
    const signal = { isCancelled: () => cancelledRequests.has(requestId) };

    runEngine(input, { signal })
      .then((output) => {
        self.postMessage({ type: 'result', requestId, output });
      })
      .catch((error: unknown) => {
        self.postMessage({
          type: 'error',
          requestId,
          message: error instanceof Error ? error.message : 'Error desconocido en el worker.',
        });
      })
      .finally(() => {
        cancelledRequests.delete(requestId);
      });
  }
});
