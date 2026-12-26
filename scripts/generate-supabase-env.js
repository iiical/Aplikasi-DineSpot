const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const outputPath = path.join(rootDir, 'src', 'config', 'generatedEnv.ts');

function parseEnv(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

let envVars = {};
if (fs.existsSync(envPath)) {
  envVars = parseEnv(fs.readFileSync(envPath, 'utf8'));
} else {
  console.warn(
    '[DineSpot] File .env tidak ditemukan; menghasilkan generatedEnv.ts kosong (mode fallback in-memory).',
  );
}

function normalizeSupabaseUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return '';
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed
      .replace(/\/(rest|auth|storage|functions)\/v1\/?.*$/i, '')
      .replace(/\/+$/, '');
  }
}

const supabaseUrl = normalizeSupabaseUrl(envVars.SUPABASE_URL);
const supabaseAnonKey = (envVars.SUPABASE_ANON_KEY || '').trim();

const fileContent = `// File ini dihasilkan oleh scripts/generate-supabase-env.js dari .env
export const GENERATED_SUPABASE_ENV = {
  SUPABASE_URL: ${JSON.stringify(supabaseUrl)},
  SUPABASE_ANON_KEY: ${JSON.stringify(supabaseAnonKey)},
} as const;
`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, fileContent, 'utf8');
console.log('[DineSpot] Berhasil memperbarui src/config/generatedEnv.ts');
