const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { WebSocketServer } = require('ws');
const Docker = require('dockerode');

const authMiddleware = require('./middleware/auth');
const AuthService = require('./services/auth');
const authRouter = require('./routes/auth');
const imagesRouter = require('./routes/images');
const containersRouter = require('./routes/containers');
const volumesRouter = require('./routes/volumes');
const networksRouter = require('./routes/networks');

const app = express();
const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/dashboard', authMiddleware, async (req, res) => {
  try {
    const DockerService = require('./services/docker');
    const data = await DockerService.getDashboard();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/containers/:id/logs/stream', authMiddleware, async (req, res) => {
  try {
    const DockerService = require('./services/docker');
    const stream = await DockerService.getContainerLogsStream(req.params.id);
    res.writeHead(200, {
      'Content-Type': 'text/plain',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });
    stream.on('data', (chunk) => {
      res.write(chunk.toString('utf8').replace(/\u0000/g, ''));
    });
    stream.on('end', () => res.end());
    stream.on('error', () => res.end());
    req.on('close', () => {
      try { stream.destroy(); } catch {}
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/images', authMiddleware, imagesRouter);
app.use('/api/containers', authMiddleware, containersRouter);
app.use('/api/volumes', authMiddleware, volumesRouter);
app.use('/api/networks', authMiddleware, networksRouter);

// WebSocket для терминала
const wss = new WebSocketServer({ server, path: '/terminal' });

wss.on('connection', (ws, req) => {
  try {
    const params = new URLSearchParams(req.url.split('?')[1] || '');
    const token = params.get('token');
    const containerId = params.get('id');

    const user = AuthService.verify(token);
    if (!user || !containerId) {
      return ws.close(4001, 'Unauthorized');
    }

    const docker = process.platform === 'win32'
      ? new Docker({ socketPath: '//./pipe/docker_engine' })
      : new Docker({ socketPath: '/var/run/docker.sock' });

    const container = docker.getContainer(containerId);
    const execOpts = {
      Cmd: ['/bin/sh'],
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      Tty: true,
      OpenStdin: true,
      Env: ['TERM=xterm-256color']
    };

    container.exec(execOpts, (err, exec) => {
      if (err) { ws.close(4002, err.message); return; }
      exec.start({ hijack: true, stdin: true, Tty: true }, (err, stream) => {
        if (err) { ws.close(4002, err.message); return; }
        ws.on('message', (msg) => {
          if (stream.writable) {
            stream.write(typeof msg === 'string' ? Buffer.from(msg) : msg);
          }
        });
        stream.on('data', (data) => {
          if (ws.readyState === ws.OPEN) {
            ws.send(data);
          }
        });
        stream.on('end', () => { try { ws.close(); } catch {} });
        ws.on('close', () => {
          try { stream.destroy(); } catch {}
        });
      });
    });
  } catch (e) {
    try { ws.close(4002, e.message); } catch {}
  }
});

server.listen(PORT, () => {
  console.log(`Docker Manager running on http://localhost:${PORT}`);
});
