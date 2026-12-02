// This file contains all API endpoints for interacting with the "users" collection in the MongoDB database
const express = require('express');
const router = express.Router();
// import bcrypt for comparing password to hashed password
const bcrypt = require('bcrypt');
// import JWT (JSON Web Token) to create a web token to the user after a successful login - allows user to make API calls
const jwt = require('jsonwebtoken');

// import users data model schema
const { users } = require('../models/models');

const INVALID_LOGIN = 'Invalid username or password';

// API endpoint to handle login
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  // Reject malformed input before it can become a MongoDB query operator.
  if (typeof username !== 'string' || !username.trim() ||
      typeof password !== 'string' || !password) {
    return res.status(401).json({ error: INVALID_LOGIN });
  }

  try {
    const user = await users.findOne({ username, org: process.env.ORG_ID });
    if (!user) {
      return res.status(401).json({ error: INVALID_LOGIN });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: INVALID_LOGIN });
    }

    const orgId = user.org && user.org.toString();
    if (!['viewer', 'editor'].includes(user.role) || !/^[a-f\d]{24}$/i.test(orgId || '')) {
      return res.status(401).json({ error: INVALID_LOGIN });
    }
    // S1: organization comes from the stored user, never the login request.
    const payload = {
      name: user.name || user.username,
      role: user.role,
      orgId
    };

    // token expires in 30 days. This is not best security practice but still demonstrates how JWT work
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '30d',
      subject: user._id.toString()
    });
    res.json({ token });
  } catch (err) {
    res.status(500).json({ error: 'Unable to log in. Please try again.' });
  }
});

module.exports = router;
