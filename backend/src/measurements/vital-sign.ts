/** Constantes vitales suivies, avec leur unité et la plage physiquement plausible. */
export enum VitalSign {
  SPO2 = 'SPO2',
  TEMPERATURE = 'TEMPERATURE',
}

export const VITAL_SIGN_META: Record<VitalSign, { label: string; unit: string; min: number; max: number }> = {
  [VitalSign.SPO2]: { label: 'Saturation en oxygène', unit: '%', min: 0, max: 100 },
  [VitalSign.TEMPERATURE]: { label: 'Température', unit: '°C', min: 25, max: 45 },
};