const express = require('express');
const DockerService = require('../services/docker');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const volumes = await DockerService.listVolumes();
    res.json(volumes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/prune', async (req, res) => {
  try {
    const result = await DockerService.pruneVolumes();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:name', async (req, res) => {
  try {
    await DockerService.removeVolume(req.params.name);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const volume = await DockerService.createVolume(req.body);
    res.json(volume);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
