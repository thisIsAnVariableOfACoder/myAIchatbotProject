const express = require('express');
const router = express.Router();
const {
    resolveMongoConnectionString,
    sanitizeConnectionString,
    getDatabaseName,
    getDb,
    escapeRegExp
} = require('../services/dbAdapter');

router.get('/db-info', async (req, res) => {
    try {
        const connectionString = resolveMongoConnectionString();
        const safeConnection = sanitizeConnectionString(connectionString);

        const db = await getDb();
        const jobCount = await db.collection('jobs').countDocuments();
        const stemExample = await db.collection('jobs').findOne({
            title: { $regex: new RegExp(escapeRegExp('Toán STEM'), 'i') }
        });

        res.json({
            status: 'ok',
            provider: 'mongodb',
            database: getDatabaseName(connectionString),
            connection: safeConnection,
            jobCount,
            hasSTEM: !!stemExample,
            stemExample: stemExample
                ? { title: stemExample.title, category: stemExample.category }
                : null,
            cwd: process.cwd()
        });
    } catch (error) {
        return res.status(500).json({
            status: 'error',
            provider: 'mongodb',
            error: error.message
        });
    }
});

module.exports = router;
