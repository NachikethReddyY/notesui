import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_PATH = path.resolve(__dirname, '..', 'config.json');

const defaultConfig = {
  workingFolder: '',
  autosaveMs: 1200
};

export async function readConfig() {
  try {
    const raw = await fs.readFile(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...defaultConfig,
      ...parsed
    };
  } catch (error) {
    if (error.code === 'ENOENT') {
      return defaultConfig;
    }
    throw error;
  }
}

export async function writeConfig(nextConfig) {
  const config = {
    ...defaultConfig,
    ...nextConfig
  };
  await fs.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
  return config;
}
