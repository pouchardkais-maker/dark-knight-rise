// Catalogue des exercices, séances types et rotation.

export const EXERCISES = {
  dips: { name: 'Dips lestés', equipment: 'Barres parallèles, lest seul', weighted: true },
  dev_incline_machine: { name: 'Développé incliné machine', equipment: 'Machine Technogym' },
  ecarte_poulie: { name: 'Écarté poulie vis à vis', equipment: 'Poulies hautes' },
  dev_couche_machine: { name: 'Développé couché machine', equipment: 'Machine assise Technogym' },
  dev_militaire_machine: { name: 'Développé militaire machine', equipment: 'Machine' },
  oiseau_poulie: { name: 'Oiseau unilatéral poulie', equipment: 'Poulie, un bras à la fois' },
  elev_laterales: { name: 'Élévations latérales haltères', equipment: 'Haltères' },
  tractions: { name: 'Tractions lestées', equipment: 'Barre fixe, lest seul', weighted: true },
  tirage_vertical: { name: 'Tirage vertical barre droite', equipment: 'Poulie haute, barre droite' },
  tirage_horizontal: { name: 'Tirage horizontal barre droite', equipment: 'Poulie basse assis, barre droite (trapèzes)' },
  barre_front_halteres: { name: 'Barre au front haltères', equipment: 'Haltères, banc plat' },
  curl_incline: { name: 'Curl incliné haltères', equipment: 'Banc incliné, assis' },
  ext_triceps_uni: { name: 'Extension triceps unilatérale', equipment: 'Poulie haute, pushdown un bras' },
  curl_marteau: { name: 'Curl marteau', equipment: 'Haltères, debout' },
  curl_ez: { name: 'Curl barre EZ', equipment: 'Barre EZ, debout' },
  squat_smith: { name: 'Squat Smith machine', equipment: 'Smith machine' },
  hip_thrust: { name: 'Hip thrust machine', equipment: 'Machine' },
  fentes_bulgares: { name: 'Fentes bulgares haltères', equipment: 'Haltères, banc' },
  leg_extension: { name: 'Leg extension', equipment: 'Machine' },
  leg_curl_allonge: { name: 'Leg curl allongé', equipment: 'Machine' },
  leg_curl_assis: { name: 'Leg curl assis', equipment: 'Machine' },
};

// slot: { ex, sets, reps } ou { choice: [ex, ex], sets, reps }
export const TEMPLATES = {
  pecs_epaules: {
    name: 'Pecs / Épaules',
    short: 'Pecs Épaules',
    slots: [
      { ex: 'dips', sets: 3, reps: '6-10' },
      { ex: 'dev_incline_machine', sets: 3, reps: '8-12' },
      { ex: 'ecarte_poulie', sets: 2, reps: '12-15' },
      { ex: 'dev_couche_machine', sets: 2, reps: '10-12' },
      { ex: 'dev_militaire_machine', sets: 3, reps: '8-12' },
      { ex: 'oiseau_poulie', sets: 3, reps: '12-15' },
      { ex: 'elev_laterales', sets: 3, reps: '15-20' },
    ],
  },
  dos_bras: {
    name: 'Dos / Bras',
    short: 'Dos Bras',
    slots: [
      { ex: 'tractions', sets: 3, reps: '6-10' },
      { ex: 'tirage_vertical', sets: 3, reps: '8-12' },
      { ex: 'tirage_horizontal', sets: 3, reps: '8-12' },
      { ex: 'barre_front_halteres', sets: 3, reps: '8-12' },
      { ex: 'curl_incline', sets: 3, reps: '8-12' },
      { ex: 'ext_triceps_uni', sets: 3, reps: '8-12' },
      { ex: 'curl_marteau', sets: 3, reps: '8-12' },
    ],
  },
  jambes: {
    name: 'Jambes',
    short: 'Jambes',
    slots: [
      { ex: 'squat_smith', sets: 3, reps: '8-12' },
      { choice: ['hip_thrust', 'fentes_bulgares'], sets: 3, reps: '8-12' },
      { ex: 'leg_extension', sets: 3, reps: '10-12' },
      { ex: 'leg_curl_allonge', sets: 3, reps: '8-12' },
      { ex: 'leg_curl_assis', sets: 3, reps: '12-15' },
    ],
  },
  bras: {
    name: 'Bras',
    short: 'Bras',
    slots: [
      { ex: 'dips', sets: 3, reps: '6-10' },
      { ex: 'barre_front_halteres', sets: 3, reps: '8-12' },
      { ex: 'curl_incline', sets: 3, reps: '8-12' },
      { ex: 'ext_triceps_uni', sets: 3, reps: '8-12' },
      { ex: 'curl_marteau', sets: 3, reps: '8-12' },
      { ex: 'curl_ez', sets: 2, reps: '12-15' },
    ],
  },
  dos_epaules: {
    name: 'Dos / Épaules',
    short: 'Dos Épaules',
    slots: [
      { ex: 'tractions', sets: 3, reps: '6-10' },
      { ex: 'tirage_vertical', sets: 3, reps: '8-12' },
      { ex: 'tirage_horizontal', sets: 3, reps: '8-12' },
      { ex: 'dev_militaire_machine', sets: 3, reps: '8-12' },
      { ex: 'oiseau_poulie', sets: 3, reps: '12-15' },
      { ex: 'elev_laterales', sets: 3, reps: '15-20' },
    ],
  },
};

export const TEMPLATE_ORDER = ['pecs_epaules', 'dos_bras', 'jambes', 'bras', 'dos_epaules'];

// Le cycle de 6 séances. Jambes apparaît deux fois.
export const ROTATION = ['pecs_epaules', 'dos_bras', 'jambes', 'bras', 'dos_epaules', 'jambes'];

export const REST_TYPES = {
  repos: 'Repos',
  voyage: 'Indisponible : voyage',
  blessure: 'Indisponible : blessure',
  autre: 'Indisponible : autre',
};

export function exName(key, custom) {
  if (EXERCISES[key]) return EXERCISES[key].name;
  return custom || key;
}

export function templateName(key) {
  return TEMPLATES[key]?.name || 'Séance libre';
}

/**
 * Prochaine séance proposée, d'après les séances réellement faites
 * (triées de la plus ancienne à la plus récente).
 */
export function nextTemplate(doneSessions) {
  const seq = doneSessions.map((s) => s.template).filter((t) => TEMPLATES[t]);
  if (!seq.length) return ROTATION[0];
  const last = seq[seq.length - 1];
  if (last !== 'jambes') {
    const i = ROTATION.indexOf(last);
    return ROTATION[(i + 1) % ROTATION.length];
  }
  // Après Jambes : on regarde la dernière séance qui n'est pas Jambes.
  for (let k = seq.length - 2; k >= 0; k--) {
    if (seq[k] === 'jambes') continue;
    const i = ROTATION.indexOf(seq[k]);
    // Le créneau Jambes qui suit cette séance, puis la séance d'après.
    for (let j = 1; j <= ROTATION.length; j++) {
      const idx = (i + j) % ROTATION.length;
      if (ROTATION[idx] === 'jambes') return ROTATION[(idx + 1) % ROTATION.length];
    }
  }
  return 'bras';
}
