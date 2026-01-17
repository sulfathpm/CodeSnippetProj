const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();

// Middleware - Allow React frontend with proper CORS
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'], // Vite & Create-React-App
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';

// MySQL Connection
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Sulfath@2', 
  database: process.env.DB_NAME || 'snippet_manager'
});

db.connect((err) => {
  if (err) {
    console.error('Database connection failed:', err);
    return;
  }
  console.log('Connected to MySQL database');
});

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// ============ AUTH ROUTES ============

// Register
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const query = 'INSERT INTO users (username, email, password) VALUES (?, ?, ?)';
    
    db.query(query, [username, email, hashedPassword], (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(400).json({ error: 'Email already exists' });
        }
        return res.status(500).json({ error: err.message });
      }

      const token = jwt.sign({ id: result.insertId, email }, JWT_SECRET, { expiresIn: '7d' });
      res.status(201).json({
        token,
        user: { id: result.insertId, username, email }
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const query = 'SELECT * FROM users WHERE email = ?';
  db.query(query, [email], async (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    
    if (results.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = results[0];
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { id: user.id, username: user.username, email: user.email }
    });
  });
});

// ============ SNIPPET ROUTES (Protected) ============

// Get all snippets for logged-in user
app.get('/api/snippets', authenticateToken, (req, res) => {
  const query = 'SELECT * FROM snippets WHERE user_id = ? ORDER BY created_at DESC';
  db.query(query, [req.user.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// Get single snippet
app.get('/api/snippets/:id', authenticateToken, (req, res) => {
  const query = 'SELECT * FROM snippets WHERE id = ? AND user_id = ?';
  db.query(query, [req.params.id, req.user.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ error: 'Snippet not found' });
    }
    res.json(results[0]);
  });
});

// Create snippet
app.post('/api/snippets', authenticateToken, (req, res) => {
  const { title, description, language, code } = req.body;
  const query = 'INSERT INTO snippets (title, description, language, code, user_id) VALUES (?, ?, ?, ?, ?)';
  
  db.query(query, [title, description, language, code, req.user.id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ 
      id: result.insertId, 
      title, 
      description, 
      language, 
      code,
      user_id: req.user.id,
      created_at: new Date()
    });
  });
});

// Update snippet
app.put('/api/snippets/:id', authenticateToken, (req, res) => {
  const { title, description, language, code } = req.body;
  const query = 'UPDATE snippets SET title = ?, description = ?, language = ?, code = ? WHERE id = ? AND user_id = ?';
  
  db.query(query, [title, description, language, code, req.params.id, req.user.id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Snippet not found or you do not have permission' });
    }
    res.json({ message: 'Snippet updated successfully' });
  });
});

// Delete snippet
app.delete('/api/snippets/:id', authenticateToken, (req, res) => {
  const query = 'DELETE FROM snippets WHERE id = ? AND user_id = ?';
  
  db.query(query, [req.params.id, req.user.id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Snippet not found or you do not have permission' });
    }
    res.json({ message: 'Snippet deleted successfully' });
  });
});

// Search snippets for logged-in user
app.get('/api/snippets/search/:term', authenticateToken, (req, res) => {
  const searchTerm = `%${req.params.term}%`;
  const query = 'SELECT * FROM snippets WHERE user_id = ? AND (title LIKE ? OR description LIKE ? OR language LIKE ?) ORDER BY created_at DESC';
  
  db.query(query, [req.user.id, searchTerm, searchTerm, searchTerm], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});