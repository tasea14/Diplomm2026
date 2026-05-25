const express = require('express');
const DockerService = require('../services/docker');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const networks = await DockerService.listNetworks();
    res.json(networks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/prune', async (req, res) => {
  try {
    const result = await DockerService.pruneNetworks();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await DockerService.removeNetwork(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const network = await DockerService.createNetwork(req.body);
    res.json(network);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
