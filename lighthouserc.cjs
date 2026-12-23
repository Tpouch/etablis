/**
 * Lighthouse CI, on a production build served at localhost:3000 with the seeded businesses
 * (.github/workflows/lighthouse.yml). Default Lighthouse settings: a mid-range phone on slow 4G,
 * simulated. Each page is measured five times and judged on the median, so that one slow run of a
 * shared CI machine does not fail the gate.
 */
module.exports = {
  ci: {
    collect: {
      url: [
        'http://localhost:3000/',
        'http://menuiserie-lambert.localhost:3000/',
        'http://menuiserie-lambert.localhost:3000/devis',
      ],
      numberOfRuns: 5,
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median' }],
        'categories:accessibility': ['error', { minScore: 0.95, aggregationMethod: 'median' }],
      },
    },
    // Kept as files, for the workflow artifact: never sent to a public server.
    upload: { target: 'filesystem', outputDir: 'lighthouse-reports' },
  },
}
