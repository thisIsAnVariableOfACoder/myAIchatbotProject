const fs = require('fs');
const path = require('path');
const https = require('https');
const AdmZip = require('adm-zip');
const { initCatalogSchema, getCatalogDb } = require('../services/careerCatalog');
const { COLLECTIONS, closeDb } = require('../services/dbAdapter');

const ZIP_URL = process.env.ONET_ZIP_URL || 'https://www.onetcenter.org/dl_files/database/db_30_1_text.zip';
const TMP_ZIP = path.join(__dirname, '..', 'database', 'onet_text.zip');

const SOC_MAJOR_GROUPS = {
  '11': 'Management',
  '13': 'Business & Finance',
  '15': 'Computer & Mathematics',
  '17': 'Architecture & Engineering',
  '19': 'Science',
  '21': 'Community & Social Services',
  '23': 'Legal',
  '25': 'Education',
  '27': 'Arts & Media',
  '29': 'Healthcare',
  '31': 'Healthcare Support',
  '33': 'Protective Services',
  '35': 'Food Services',
  '37': 'Building & Grounds',
  '39': 'Personal Services',
  '41': 'Sales',
  '43': 'Office & Admin',
  '45': 'Agriculture',
  '47': 'Construction',
  '49': 'Maintenance & Repair',
  '51': 'Production',
  '53': 'Transportation'
};

const CATEGORY_ICON = {
  'Management': '/career-icons/management.svg',
  'Business & Finance': '/career-icons/business.svg',
  'Computer & Mathematics': '/career-icons/tech.svg',
  'Architecture & Engineering': '/career-icons/engineering.svg',
  'Science': '/career-icons/science.svg',
  'Community & Social Services': '/career-icons/community.svg',
  'Legal': '/career-icons/legal.svg',
  'Education': '/career-icons/education.svg',
  'Arts & Media': '/career-icons/creative.svg',
  'Healthcare': '/career-icons/health.svg',
  'Healthcare Support': '/career-icons/health.svg',
  'Protective Services': '/career-icons/security.svg',
  'Food Services': '/career-icons/hospitality.svg',
  'Building & Grounds': '/career-icons/construction.svg',
  'Personal Services': '/career-icons/service.svg',
  'Sales': '/career-icons/business.svg',
  'Office & Admin': '/career-icons/admin.svg',
  'Agriculture': '/career-icons/agri.svg',
  'Construction': '/career-icons/construction.svg',
  'Maintenance & Repair': '/career-icons/engineering.svg',
  'Production': '/career-icons/industry.svg',
  'Transportation': '/career-icons/transport.svg'
};

async function main() {
  const reset = process.argv.includes('--reset');
  await initCatalogSchema();
  const db = await getCatalogDb();
  const jobs = db.collection(COLLECTIONS.jobs);
  if (reset) {
    await jobs.deleteMany({});
  }

  const zipBuffer = await download(ZIP_URL);
  fs.mkdirSync(path.dirname(TMP_ZIP), { recursive: true });
  fs.writeFileSync(TMP_ZIP, zipBuffer);

  const zip = new AdmZip(TMP_ZIP);
  const entry = zip.getEntry('Occupation Data.txt');
  if (!entry) {
    throw new Error('Occupation Data.txt not found in zip');
  }
  const content = entry.getData().toString('utf8');
  const lines = content.split(/\r?\n/);
  lines.shift(); // header

  let count = 0;
  const ops = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const [code, title, description] = line.split('\t');
    if (!title) continue;
    const major = (code || '').slice(0, 2);
    const category = SOC_MAJOR_GROUPS[major] || 'Other';
    const tags = buildTags(title, description);
    const imageUrl = CATEGORY_ICON[category] || '/career-icons/default.svg';
    ops.push({
      updateOne: {
        filter: { title: title.trim() },
        update: {
          $set: {
            title: title.trim(),
            category,
            tags,
            image_url: imageUrl,
            source: 'O*NET 30.1'
          },
          $setOnInsert: { created_at: new Date() }
        },
        upsert: true
      }
    });
    if (ops.length >= 500) {
      await jobs.bulkWrite(ops, { ordered: false });
      count += ops.length;
      ops.length = 0;
    }
  }
  if (ops.length) {
    await jobs.bulkWrite(ops, { ordered: false });
    count += ops.length;
  }

  console.log(`Imported ${count} jobs into MongoDB (${COLLECTIONS.jobs})`);
  await closeDb().catch(() => {});
}

function buildTags(title, description) {
  const tokens = `${title} ${description || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const unique = Array.from(new Set(tokens));
  return unique.slice(0, 6);
}

function download(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to download: ${res.statusCode}`));
        return;
      }
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
