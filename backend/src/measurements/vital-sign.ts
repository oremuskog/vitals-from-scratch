/** Constantes vitales suivies, avec leur unité et la plage physiquement plausible. */
export enum VitalSign {
  SPO2 = 'SPO2',
  TEMPERATURE = 'TEMPERATURE',
  HEART_RATE = 'HEART_RATE',
}

export const VITAL_SIGN_META: Record<VitalSign, { label: string; unit: string; min: number; max: number }> = {
  [VitalSign.SPO2]: { label: 'Saturation en oxygène', unit: '%', min: 0, max: 100 },
  [VitalSign.TEMPERATURE]: { label: 'Température', unit: '°C', min: 25, max: 45 },
  [VitalSign.HEART_RATE]: { label: 'Fréquence cardiaque', unit: 'bpm', min: 20, max: 250 },
};