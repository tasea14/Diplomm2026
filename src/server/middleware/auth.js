const AuthService = require('../services/auth');

function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ error: 'Требуется авторизация' });
  }
  
  const user = AuthService.verify(token);
  
  if (!user) {
    return res.status(401).json({ error: 'Неверный токен' });
  }
  
  req.user = user;
  next();
}

module.exports = authMiddleware;
