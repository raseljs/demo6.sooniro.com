const express = require('express');
const { authOptional } = require('../middleware/auth');

const router = express.Router();

router.use(authOptional);
router.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

// Flash sales are also started / ended here, checked at most every 30 seconds while visitors are using
// the shop: on Vercel nothing runs in the background, and Hostinger's Node.js hosting stops an app that
// has had no visitors for a while (its 30-second timer stops with it).
{
  const flash = require('../services/flash');
  let lastCheck = 0;
  router.use((req, res, next) => {
    if (Date.now() - lastCheck < 30000) return next();
    lastCheck = Date.now();
    flash.tick().catch((e) => console.warn('[flash sales]', e.message)).finally(() => next());
  });
}
router.use('/auth', require('./auth'));
router.use('/payment', require('./payment'));
router.use('/admin', require('./admin'));
router.use('/', require('./public'));

module.exports = router;
