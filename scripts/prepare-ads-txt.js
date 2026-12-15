const fs = require('node:fs');
const path = require('node:path');

const publisher = (process.env.ADSENSE_PUBLISHER_ID || '').trim();
if (!/^pub-\d{16}$/.test(publisher) || publisher === 'pub-' + '0'.repeat(16)) {
  console.error('Supply the real publisher ID from the approved AdSense account.');
  process.exitCode = 1;
} else {
  const file = path.resolve(__dirname, '..', 'public', 'ads.txt');
  try {
    fs.writeFileSync(file, `google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`, { flag: 'wx' });
    console.log('Created public/ads.txt. This does not load ads.');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.error('public/ads.txt already exists. Review and edit its authorized sellers manually.');
    process.exitCode = 1;
  }
}
