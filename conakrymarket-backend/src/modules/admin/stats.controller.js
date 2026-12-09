const { handler } = require('../../core/http');
const service = require('./stats.service');

const lire = handler(() => service.lire());

module.exports = { lire };
