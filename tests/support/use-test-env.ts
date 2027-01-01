import { testEnv } from './env.ts';

// These win over `.env`, which is only read after this.
Object.assign(process.env, testEnv);
