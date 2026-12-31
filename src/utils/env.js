'use strict';

// Su Railway NODE_ENV non è impostata di default: senza questo controllo
// le protezioni di produzione resterebbero spente proprio online.
function isProduction(env = process.env) {
  return env.NODE_ENV === 'production' || Boolean(env.RAILWAY_ENVIRONMENT_ID || env.RAILWAY_ENVIRONMENT);
}

// Cartella del volume persistente Railway, se collegato al servizio.
function volumePath(env = process.env) {
  return (env.RAILWAY_VOLUME_MOUNT_PATH || '').trim();
}

module.exports = { isProduction, volumePath };
