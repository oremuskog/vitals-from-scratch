import { VitalSign } from '../measurements/vital-sign.js';
import { InvalidMessageError } from './invalid-message.error.js';
import { parseTopic } from './topics.js';
import { parseVitalsMessage } from './vitals-message.js';

const valid = {
  measurementId: 'MON-01-b7f3-000042',
  patientId: 'PAT-0001',
  sign: 'SPO2',
  value: 96,
  measuredAt: '2026-12-12T08:00:00.000Z',
};
const buf = (o: unknown) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o));

describe('parseVitalsMessage', () => {
  it('convertit un message valide en mesure, deviceId pris dans le topic', () => {
    const dto = parseVitalsMessage('MON-01', buf({ ...valid, deviceId: 'MON-99' }));
    expect(dto).toMatchObject({
      deviceId: 'MON-01',
      patientId: 'PAT-0001',
      sign: VitalSign.SPO2,
      value: 96,
      idempotencyKey: 'MON-01-b7f3-000042',
    });
  });

  it.each([
    ['JSON cassé', '{"sign": '],
    ['tableau au lieu d\'objet', [valid]],
    ['measurementId absent', { ...valid, measurementId: undefined }],
    ['constante inconnue', { ...valid, sign: 'GLUCOSE' }],
    ['valeur non numérique', { ...valid, value: '96' }],
    ['date invalide', { ...valid, measuredAt: 'hier' }],
  ])('rejette définitivement : %s', (_label, payload) => {
    expect(() => parseVitalsMessage('MON-01', buf(payload))).toThrow(InvalidMessageError);
  });
});

describe('parseTopic', () => {
  it.each([
    ['monitors/MON-01/vitals', { kind: 'vitals', deviceId: 'MON-01' }],
    ['monitors/MON-01/commands/ack', { kind: 'commandAck', deviceId: 'MON-01' }],
    ['monitors/MON-01/commands', { kind: 'unknown' }],
    ['monitors/../vitals/x', { kind: 'unknown' }],
    ['other/MON-01/vitals', { kind: 'unknown' }],
  ])('%s', (topic, expected) => {
    expect(parseTopic(topic)).toEqual(expected);
  });
});