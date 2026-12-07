const express = require('express');
const { prismaAdmin } = require('../../core/db/admin');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    await prismaAdmin.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch (e) {
    res.status(503).json({ status: 'error', code: 'DB_INDISPONIBLE' });
  }
});

module.exports = router;
