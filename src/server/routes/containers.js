const express = require('express');
const DockerService = require('../services/docker');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const containers = await DockerService.listContainers();
    res.json(containers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/prune', async (req, res) => {
  try {
    const result = await DockerService.pruneContainers();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await DockerService.removeContainer(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/start', async (req, res) => {
  try {
    await DockerService.startContainer(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/stop', async (req, res) => {
  try {
    await DockerService.stopContainer(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/restart', async (req, res) => {
  try {
    await DockerService.restartContainer(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { Image, name, ...rest } = req.body;
    const imageName = Image;
    if (!imageName) {
      return res.status(400).json({ error: 'Укажите имя образа' });
    }
    try {
      await DockerService.createImage(imageName);
    } catch (pullErr) {
      console.log('Pull warning:', pullErr.message);
    }
    const options = { Image: imageName, ...rest };
    if (name) options.name = name;
    const id = await DockerService.createContainer(options);
    res.json({ id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/logs', async (req, res) => {
  try {
    const lines = parseInt(req.query.lines) || 100;
    const logs = await DockerService.getContainerLogs(req.params.id, lines);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/info', async (req, res) => {
  try {
    const info = await DockerService.getContainerInfo(req.params.id);
    res.json(info);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/stats', async (req, res) => {
  try {
    const stats = await DockerService.getContainerStats(req.params.id);
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
