// Charge le fichier .env AVANT tout le reste (certains décorateurs lisent process.env à l'import).
try {
  process.loadEnvFile();
} catch {
  /* pas de .env : on utilise les variables d'environnement du système */
}