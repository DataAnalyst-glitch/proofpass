// Pack registry. Packs are data (generated from packs/*.json by tools/build-pack.mjs).
import au500 from './au-500.pack.js';

const PACKS = Object.freeze({ [au500.packId]: au500 });

export const getPack = (packId) => PACKS[packId] ?? null;
export const listPacks = () => Object.keys(PACKS);
export const DEFAULT_PACK_ID = au500.packId;
