import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import { createApp } from './app';
import { resolveListen, resolveModel } from './config';
import { createInvoiceExtractor } from './services/extraction/extractInvoice';
import { createRatesService } from './services/rates';

// A missing file is fine: Docker supplies env via env_file.
dotenv.config({ path: fileURLToPath(new URL('../../.env.local', import.meta.url)), quiet: true });

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY is not set. Add it to .env.local in the repo root.');
  process.exit(1);
}

const client = new Anthropic({ timeout: 90_000, maxRetries: 1 });
const webDist = fileURLToPath(new URL('../../web/dist', import.meta.url));

const app = createApp({
  extractInvoice: createInvoiceExtractor({ client, model: resolveModel(process.env) }),
  getRates: createRatesService(),
  webDist: existsSync(webDist) ? webDist : undefined,
});

const { host, port } = resolveListen(process.env);
app.listen(port, host, () => console.log(`Invoice parser listening on http://${host}:${port}`));
