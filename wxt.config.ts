import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Keep the fixtures build apart, so it can never be mistaken for the real one.
  outDirTemplate: '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}',
  manifest: ({ mode }) => ({
    name: mode === 'fixtures' ? 'Najiz Exporter (fixtures)' : 'Najiz Exporter',
    description: 'Unofficial. Export the Najiz case data you can see to CSV files, on your own computer.',
    minimum_chrome_version: '116',
    // WXT adds "sidePanel" itself, because there is a sidepanel entrypoint.
    permissions: ['downloads'],
    action: { default_title: 'Najiz Exporter' },
  }),
});
