export function parseBlockConfig(block) {
  const rows = [...block.children];
  const config = {};
  rows.forEach((row) => {
    const cells = [...row.children];
    const key = cells[0]?.textContent.trim().toLowerCase();
    const value = cells[1]?.textContent.trim();
    if (key && value) config[key] = value;
  });
  config.provider = config.provider || 'client';
  return config;
}

export async function createProvider(config) {
  if (config.provider === 'client') {
    const { createClientProvider } = await import('./providers/client.js');
    return createClientProvider(config);
  }
  if (config.provider === 'pagefind') {
    const { createPagefindProvider } = await import('./providers/pagefind.js');
    return createPagefindProvider(config);
  }
  if (config.provider === 'hybrid') {
    const { createHybridProvider } = await import('./providers/hybrid.js');
    return createHybridProvider(config);
  }
  throw new Error(`Unsupported search provider: ${config.provider}`);
}
