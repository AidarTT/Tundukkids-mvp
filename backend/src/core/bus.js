// Шина событий. В MVP — внутрипроцессная; в бою её место занимает Kafka
// (партиции по ID ребёнка, чтобы события одного ребёнка шли по порядку).
import { EventEmitter } from 'node:events';

export function createBus(log) {
  const ee = new EventEmitter();
  ee.setMaxListeners(50);
  return {
    publish(topic, payload) {
      const event = { id: payload.id ?? `${topic}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, topic, at: new Date().toISOString(), ...payload };
      log?.debug?.({ topic, id: event.id }, 'event');
      // асинхронная доставка, как из очереди
      setImmediate(() => ee.emit(topic, event));
      return event;
    },
    subscribe(topic, handler) {
      ee.on(topic, async (event) => {
        try { await handler(event); } catch (err) { log?.error?.({ err, topic }, 'handler failed'); }
      });
    }
  };
}
