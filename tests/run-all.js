const { execFileSync } = require('child_process');
const path = require('path');

const tests = [
  path.join(__dirname, 'test_new_tools.js'),
  path.join(__dirname, 'formulas.test.js'),
  path.join(__dirname, 'regression-71.js'),
  path.join(__dirname, 'functions.test.js'),
  path.join(__dirname, 'bullion.test.js'),
  path.join(__dirname, 'edge-cases.test.js'),
  path.join(__dirname, 'security.test.js'),
  path.join(__dirname, 'seo-and-farm.test.js'),
  path.join(__dirname, 'v4-qa.test.js'),
  path.join(__dirname, 'v4-validation.test.js')
];

for (const t of tests) {
  console.log(`\n>>> Running ${path.basename(t)} <<<`);
  execFileSync(process.execPath, [t], { stdio: 'inherit' });
}

console.log('\n✅ ALL AGROCALC 2.0 TEST SUITES PASSED');
