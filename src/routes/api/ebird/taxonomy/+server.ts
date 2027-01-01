import { cachedJson } from '#lib/server/api.js';
import { getSpeciesCodes } from '#lib/server/ebird.js';
import type { RequestHandler } from './$types';

/** The taxonomy is updated once a year. */
const MAX_AGE = 86_400;

export const GET: RequestHandler = async () => cachedJson(await getSpeciesCodes(), MAX_AGE);
