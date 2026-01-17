const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware - Allow React frontend
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'], // Vite & Create-React-App
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Rest of your server.js...



app.use(cors());
app.use(express.json());

// MySQL Connection
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Sulfath@2', 
  database: 'snippet_manager'
});

db.connect((err) => {
  if (err) {
    console.error('Database connection failed:', err);
    return;
  }
  console.log('Connected to MySQL database');
});

// Get all snippets
app.get('/api/snippets', (req, res) => {
  const query = 'SELECT * FROM snippets ORDER BY created_at DESC';
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// Create snippet
app.post('/api/snippets', (req, res) => {
  const { title, description, language, code } = req.body;
  const query = 'INSERT INTO snippets (title, description, language, code) VALUES (?, ?, ?, ?)';
  
  db.query(query, [title, description, language, code], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ 
      id: result.insertId, 
      title, 
      description, 
      language, 
      code,
      created_at: new Date()
    });
  });
});

// Update snippet
app.put('/api/snippets/:id', (req, res) => {
  const { title, description, language, code } = req.body;
  const query = 'UPDATE snippets SET title = ?, description = ?, language = ?, code = ? WHERE id = ?';
  
  db.query(query, [title, description, language, code, req.params.id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Snippet not found' });
    res.json({ message: 'Snippet updated successfully' });
  });
});

// Delete snippet
app.delete('/api/snippets/:id', (req, res) => {
  const query = 'DELETE FROM snippets WHERE id = ?';
  
  db.query(query, [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Snippet not found' });
    res.json({ message: 'Snippet deleted successfully' });
  });
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});