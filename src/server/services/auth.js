const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = path.join(__dirname, '../../data/users.json');

function ensureDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify([]));
  }
  return JSON.parse(fs.readFileSync(DB_PATH));
}

function saveDb(users) {
  fs.writeFileSync(DB_PATH, JSON.stringify(users, null, 2));
}

const AuthService = {
  register(username, password) {
    const users = ensureDb();
    
    if (users.find(u => u.username === username)) {
      throw new Error('Пользователь уже существует');
    }
    
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    
    const user = {
      id: Date.now().toString(),
      username,
      password: hash,
      salt,
      createdAt: new Date().toISOString()
    };
    
    users.push(user);
    saveDb(users);
    
    return { id: user.id, username: user.username };
  },

  login(username, password) {
    const users = ensureDb();
    const user = users.find(u => u.username === username);
    
    if (!user) {
      throw new Error('Неверное имя пользователя или пароль');
    }
    
    const hash = crypto.pbkdf2Sync(password, user.salt, 1000, 64, 'sha512').toString('hex');
    
    if (hash !== user.password) {
      throw new Error('Неверное имя пользователя или пароль');
    }
    
    const token = crypto.randomBytes(32).toString('hex');
    user.token = token;
    saveDb(users);
    
    return { token, user: { id: user.id, username: user.username } };
  },

  verify(token) {
    const users = ensureDb();
    const user = users.find(u => u.token === token);
    if (!user) return null;
    return { id: user.id, username: user.username };
  },

  logout(token) {
    const users = ensureDb();
    const user = users.find(u => u.token === token);
    if (user) {
      user.token = null;
      saveDb(users);
    }
  }
};

module.exports = AuthService;
