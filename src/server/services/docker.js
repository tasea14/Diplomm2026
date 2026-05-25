const Docker = require('dockerode');
const tar = require('tar-fs');
const fs = require('fs');
const path = require('path');
const os = require('os');

let docker;

function getDocker() {
  if (docker) return docker;
  if (process.platform === 'win32') {
    docker = new Docker({ socketPath: '//./pipe/docker_engine' });
  } else {
    docker = new Docker({ socketPath: '/var/run/docker.sock' });
  }
  return docker;
}

function formatPorts(ports) {
  if (!ports || ports.length === 0) return '—';
  return ports.map(p => `${p.PrivatePort}${p.PublicPort ? ':' + p.PublicPort : ''}/${p.Type}`).join(', ');
}

const DockerService = {
  async ping() {
    const docker = getDocker();
    return await docker.ping();
  },

  async listImages() {
    const docker = getDocker();
    const images = await docker.listImages();
    return images.map(img => ({
      Id: img.Id,
      RepoTags: img.RepoTags || ['<none>:<none>'],
      Size: img.Size,
      Created: img.Created
    }));
  },

  async removeImage(id) {
    const docker = getDocker();
    const image = docker.getImage(id);
    return await image.remove({ force: true });
  },

  async createImage(fromImage, tag) {
    const docker = getDocker();
    const imageName = tag ? `${fromImage}:${tag}` : fromImage;
    return new Promise((resolve, reject) => {
      docker.pull(imageName, (err, stream) => {
        if (err) return reject(err);
        docker.modem.followProgress(stream, (err, output) => {
          if (err) return reject(err);
          resolve(output);
        });
      });
    });
  },

  async listContainers(all = true) {
    const docker = getDocker();
    const containers = await docker.listContainers({ all });
    return containers.map(c => ({
      Id: c.Id,
      Names: c.Names,
      Image: c.Image,
      State: c.State,
      Status: c.Status,
      Ports: c.Ports,
      PortsStr: formatPorts(c.Ports)
    }));
  },

  async removeContainer(id) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    return await container.remove({ force: true });
  },

  async startContainer(id) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    return await container.start();
  },

  async stopContainer(id) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    return await container.stop();
  },

  async restartContainer(id) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    return await container.restart();
  },

  async getContainerLogs(id, lines = 100) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    const logs = await container.logs({
      stdout: true, stderr: true, tail: lines, timestamps: true
    });
    return logs.toString('utf8');
  },

  async getContainerLogsStream(id) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    return container.logs({
      stdout: true, stderr: true, follow: true, tail: 10, timestamps: true
    });
  },

  async getContainerInfo(id) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    const info = await container.inspect();
    return {
      Id: info.Id, Name: info.Name, Image: info.Config.Image,
      State: info.State, Config: info.Config,
      NetworkSettings: info.NetworkSettings, Created: info.Created
    };
  },

  async getContainerStats(id) {
    const docker = getDocker();
    const container = docker.getContainer(id);
    return new Promise((resolve, reject) => {
      container.stats({ stream: false }, (err, stats) => {
        if (err) return reject(err);
        resolve(stats);
      });
    });
  },

  async createContainer(options) {
    const docker = getDocker();
    const container = await docker.createContainer(options);
    return container.id;
  },

  async buildImage(dockerfileContent, tag) {
    const docker = getDocker();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docker-build-'));
    fs.writeFileSync(path.join(tmpDir, 'Dockerfile'), dockerfileContent);
    return new Promise((resolve, reject) => {
      const tarStream = tar.pack(tmpDir);
      docker.buildImage(tarStream, { t: tag }, (err, response) => {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        if (err) return reject(err);
        let output = '';
        response.on('data', (chunk) => { output += chunk.toString(); });
        response.on('end', () => resolve({ output }));
        response.on('error', reject);
      });
    });
  },

  async listVolumes() {
    const docker = getDocker();
    const volumes = await docker.listVolumes();
    return volumes.Volumes || [];
  },

  async removeVolume(name) {
    const docker = getDocker();
    const volume = docker.getVolume(name);
    return await volume.remove({ force: true });
  },

  async createVolume(options) {
    const docker = getDocker();
    return await docker.createVolume(options);
  },

  async listNetworks() {
    const docker = getDocker();
    const networks = await docker.listNetworks();
    return networks;
  },

  async removeNetwork(id) {
    const docker = getDocker();
    const network = docker.getNetwork(id);
    return await network.remove();
  },

  async createNetwork(options) {
    const docker = getDocker();
    return await docker.createNetwork(options);
  },

  async pruneContainers() {
    const docker = getDocker();
    return await docker.pruneContainers();
  },

  async pruneImages() {
    const docker = getDocker();
    return await docker.pruneImages();
  },

  async pruneVolumes() {
    const docker = getDocker();
    return await docker.pruneVolumes();
  },

  async pruneNetworks() {
    const docker = getDocker();
    return await docker.pruneNetworks();
  },

  async getDashboard() {
    const docker = getDocker();
    const [containers, images, volumes, networks] = await Promise.all([
      docker.listContainers({ all: true }),
      docker.listImages(),
      docker.listVolumes(),
      docker.listNetworks()
    ]);
    const diskInfo = await docker.df();
    return {
      containers: containers.length,
      running: containers.filter(c => c.State === 'running').length,
      stopped: containers.filter(c => c.State !== 'running').length,
      images: images.length,
      volumes: (volumes.Volumes || []).length,
      networks: networks.length,
      diskUsage: diskInfo
    };
  }
};

module.exports = DockerService;
