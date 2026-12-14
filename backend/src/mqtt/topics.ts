/**
 * Contrat des topics MQTT échangés avec les moniteurs.
 *
 *   monitors/{deviceId}/vitals         moniteur → API   mesure (QoS 1)
 *   monitors/{deviceId}/commands       API → moniteur   commande (QoS 1)
 *   monitors/{deviceId}/commands/ack   moniteur → API   accusé de traitement d'une commande (QoS 1)
 */
export const TOPICS = {
  vitalsSubscription: 'monitors/+/vitals',
  commandAckSubscription: 'monitors/+/commands/ack',
  commands: (deviceId: string) => `monitors/${deviceId}/commands`,
} as const;

export type ParsedTopic =
  | { kind: 'vitals'; deviceId: string }
  | { kind: 'commandAck'; deviceId: string }
  | { kind: 'unknown' };

const DEVICE_ID = /^[A-Za-z0-9._-]{1,64}$/;

export function parseTopic(topic: string): ParsedTopic {
  const parts = topic.split('/');
  if (parts[0] !== 'monitors' || !DEVICE_ID.test(parts[1] ?? '')) return { kind: 'unknown' };
  if (parts.length === 3 && parts[2] === 'vitals') return { kind: 'vitals', deviceId: parts[1] };
  if (parts.length === 4 && parts[2] === 'commands' && parts[3] === 'ack') return { kind: 'commandAck', deviceId: parts[1] };
  return { kind: 'unknown' };
}