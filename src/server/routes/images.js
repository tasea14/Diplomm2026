const express = require('express');
const DockerService = require('../services/docker');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const images = await DockerService.listImages();
    res.json(images);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/prune', async (req, res) => {
  try {
    const result = await DockerService.pruneImages();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await DockerService.removeImage(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { image, tag } = req.body;
    await DockerService.createImage(image, tag);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/build', async (req, res) => {
  try {
    const { dockerfile, tag } = req.body;
    if (!dockerfile) {
      return res.status(400).json({ error: 'Dockerfile обязателен' });
    }
    if (!tag) {
      return res.status(400).json({ error: 'Укажите тег образа' });
    }
    const result = await DockerService.buildImage(dockerfile, tag);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
