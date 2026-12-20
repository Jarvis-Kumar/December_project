import { loadApiSourcesEnv } from './apiSourcesLoader';

// Hydrate process.env from API_SOURCES.txt before config, Redis, or Storage singletons evaluate
loadApiSourcesEnv();
