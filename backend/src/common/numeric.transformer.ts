import { ValueTransformer } from 'typeorm';

/** PostgreSQL renvoie les colonnes NUMERIC sous forme de chaîne : on les reconvertit en nombre. */
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value === null || value === undefined ? value : Number(value)),
};