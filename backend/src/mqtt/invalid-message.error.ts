/**
 * Message MQTT impossible à traiter, quel que soit le nombre d'essais (JSON cassé, champ manquant, valeur impossible).
 * Il part dans `rejected_messages` puis il est acquitté : le rejouer ne servirait à rien et bloquerait la file.
 */
export class InvalidMessageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMessageError';
  }
}