const passport = require('passport');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { getTokenForUser } = require('../config/passport');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const FRONTEND_URL = process.env.FRONTEND_URL || process.env.BASE_URL || 'http://localhost:3000';

async function register(req, res) {
  try {
    const { email, password, name } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const existing = await User.findOne({ where: { email: String(email).trim().toLowerCase() } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const user = await User.create({
      email: String(email).trim().toLowerCase(),
      password_hash,
      name: name ? String(name).trim() : null,
    });
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
    return res.status(201).json({
      message: 'Registered successfully',
      token,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Registration failed' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const user = await User.findOne({ where: { email: String(email).trim().toLowerCase() } });
    if (!user || !user.password_hash) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
    return res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
}

async function getProfile(req, res) {
  try {
    const user = await User.findByPk(req.userId, {
      attributes: ['id', 'email', 'name', 'created_at', 'preferred_currency'],
    });
    return res.json(user);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to get profile' });
  }
}

async function updateProfile(req, res) {
  try {
    const { name, password, preferred_currency } = req.body;
    const user = await User.findByPk(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (name !== undefined) user.name = String(name).trim();
    if (preferred_currency !== undefined && /^[A-Z]{3}$/.test(preferred_currency)) {
      user.preferred_currency = preferred_currency;
    }
    if (password && password.length >= 6) {
      user.password_hash = await bcrypt.hash(password, 10);
    }
    await user.save();
    return res.json({
      message: 'Profile updated',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        preferred_currency: user.preferred_currency,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update profile' });
  }
}

function googleAuth(req, res, next) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(503).json({ error: 'Google OAuth not configured' });
  }
  return passport.authenticate('google', { session: false, scope: ['profile', 'email'] })(
    req,
    res,
    next
  );
}

function googleCallback(req, res, next) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.redirect(`${FRONTEND_URL}/?error=oauth_not_configured`);
  }
  return passport.authenticate('google', { session: false }, (err, user) => {
    if (err) return res.redirect(`${FRONTEND_URL}/?error=oauth_failed`);
    if (!user) return res.redirect(`${FRONTEND_URL}/?error=oauth_failed`);
    const token = getTokenForUser(user);
    return res.redirect(`${FRONTEND_URL}/?token=${encodeURIComponent(token)}`);
  })(req, res, next);
}

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  googleAuth,
  googleCallback,
};

