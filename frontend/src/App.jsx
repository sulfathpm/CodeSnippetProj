import React, { useState, useEffect, useRef } from 'react';
import { Plus, Search, Code, Trash2, Edit2, Copy, Check, LogOut, User } from 'lucide-react';

export default function CodeSnippetManager() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'register'
  const [authData, setAuthData] = useState({ username: '', email: '', password: '' });
  const [snippets, setSnippets] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    language: 'javascript',
    code: ''
  });

  const formRef = useRef(null);

  const languages = [
    'javascript', 'typescript', 'python', 'java', 'csharp', 
    'cpp', 'go', 'rust', 'php', 'ruby', 'html', 'css', 'sql'
  ];

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    if (token && user) {
      try {
        setIsLoggedIn(true);
        setCurrentUser(JSON.parse(user));
        fetchSnippets();
      } catch (error) {
        console.error('Error loading user:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
  }, []);

  const handleAuth = async () => {
    const endpoint = authMode === 'login' ? 'login' : 'register';
    
    // Validate inputs
    if (authMode === 'register' && !authData.username) {
      alert('Username is required');
      return;
    }
    if (!authData.email || !authData.password) {
      alert('Email and password are required');
      return;
    }
    
    try {
      const response = await fetch(`http://localhost:5000/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authData)
      });

      const data = await response.json();

      if (response.ok) {
        // Save to localStorage
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        // Update state - this will trigger re-render and show snippet page
        setCurrentUser(data.user);
        setIsLoggedIn(true);
        setAuthData({ username: '', email: '', password: '' });
        
        // Fetch snippets after successful login/register
        const token = data.token;
        try {
          const snippetsResponse = await fetch('http://localhost:5000/api/snippets', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          
          if (snippetsResponse.ok) {
            const snippetsData = await snippetsResponse.json();
            setSnippets(Array.isArray(snippetsData) ? snippetsData : []);
          } else {
            setSnippets([]);
          }
        } catch (err) {
          console.error('Error fetching snippets:', err);
          setSnippets([]);
        }
      } else {
        alert(data.error || 'Authentication failed');
      }
    } catch (error) {
      console.error('Auth error:', error);
      alert('Authentication failed. Make sure the backend is running on port 5000.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setIsLoggedIn(false);
    setCurrentUser(null);
    setSnippets([]);
  };

  const fetchSnippets = async () => {
    const token = localStorage.getItem('token');
    try {
      const response = await fetch('http://localhost:5000/api/snippets', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) {
        console.error('Failed to fetch snippets:', response.status);
        setSnippets([]);
        return;
      }
      
      const data = await response.json();
      setSnippets(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching snippets:', error);
      setSnippets([]);
    }
  };

  const handleSubmit = async () => {
    if (!formData.title || !formData.code) return;

    const token = localStorage.getItem('token');
    try {
      if (editingId) {
        const response = await fetch(`http://localhost:5000/api/snippets/${editingId}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(formData)
        });
        
        if (response.ok) {
          setSnippets(snippets.map(s => 
            s.id === editingId ? { ...s, ...formData } : s
          ));
        }
      } else {
        const response = await fetch('http://localhost:5000/api/snippets', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(formData)
        });
        
        if (response.ok) {
          const newSnippet = await response.json();
          setSnippets([newSnippet, ...snippets]);
        }
      }
      resetForm();
    } catch (error) {
      console.error('Error saving snippet:', error);
      alert('Failed to save snippet.');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this snippet?')) {
      const token = localStorage.getItem('token');
      try {
        const response = await fetch(`http://localhost:5000/api/snippets/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
          setSnippets(snippets.filter(s => s.id !== id));
        }
      } catch (error) {
        console.error('Error deleting snippet:', error);
      }
    }
  };

  const handleEdit = (snippet) => {
    setFormData({
      title: snippet.title,
      description: snippet.description,
      language: snippet.language,
      code: snippet.code
    });
    setEditingId(snippet.id);
    setShowForm(true);
    
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleCopy = async (code, id) => {
    await navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const resetForm = () => {
    setFormData({ title: '', description: '', language: 'javascript', code: '' });
    setEditingId(null);
    setShowForm(false);
  };

  const filteredSnippets = snippets.filter(s =>
    s.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.language.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Login/Register Page
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white flex items-center justify-center px-4">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <Code className="w-16 h-16 mx-auto text-blue-400 mb-4" />
            <h1 className="text-3xl font-bold mb-2">Code Snippet Manager</h1>
            <p className="text-gray-400">Store and organize your code snippets</p>
          </div>

          <div className="bg-gray-800 rounded-lg p-8 border border-gray-700 shadow-lg">
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setAuthMode('login')}
                className={`flex-1 py-2 rounded-lg transition-colors ${
                  authMode === 'login' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                Login
              </button>
              <button
                onClick={() => setAuthMode('register')}
                className={`flex-1 py-2 rounded-lg transition-colors ${
                  authMode === 'register' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                Register
              </button>
            </div>

            <div className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Username</label>
                  <input
                    type="text"
                    value={authData.username}
                    onChange={(e) => setAuthData({ ...authData, username: e.target.value })}
                    className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none"
                    placeholder="Choose a username"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <input
                  type="email"
                  value={authData.email}
                  onChange={(e) => setAuthData({ ...authData, email: e.target.value })}
                  className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Password</label>
                <input
                  type="password"
                  value={authData.password}
                  onChange={(e) => setAuthData({ ...authData, password: e.target.value })}
                  className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none"
                  placeholder="Enter your password"
                />
              </div>

              <button
                onClick={handleAuth}
                className="w-full bg-blue-600 hover:bg-blue-700 py-3 rounded-lg transition-colors font-medium"
              >
                {authMode === 'login' ? 'Login' : 'Create Account'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main App (after login)
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Code className="w-8 h-8 text-blue-400" />
            <h1 className="text-3xl font-bold">Code Snippet Manager</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-gray-300">
              <User className="w-5 h-5" />
              <span>{currentUser?.username}</span>
            </div>
            <button
              onClick={() => setShowForm(!showForm)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-5 h-5" />
              New Snippet
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Logout
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search snippets..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-800 text-white pl-10 pr-4 py-3 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Form */}
        {showForm && (
          <div ref={formRef} className="bg-gray-800 rounded-lg p-6 mb-6 border border-gray-700 shadow-lg">
            <h2 className="text-xl font-semibold mb-4">
              {editingId ? 'Edit Snippet' : 'Create New Snippet'}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none"
                  placeholder="e.g., Array Map Example"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Description</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none"
                  placeholder="Brief description"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Language *</label>
                <select
                  value={formData.language}
                  onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                  className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none"
                >
                  {languages.map(lang => (
                    <option key={lang} value={lang}>{lang}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Code *</label>
                <textarea
                  required
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  rows={8}
                  className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none font-mono text-sm"
                  placeholder="Paste your code here..."
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleSubmit}
                  disabled={!formData.title || !formData.code}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed px-6 py-2 rounded-lg transition-colors"
                >
                  {editingId ? 'Update' : 'Create'}
                </button>
                <button
                  onClick={resetForm}
                  className="bg-gray-700 hover:bg-gray-600 px-6 py-2 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Snippets Grid */}
        <div className="grid gap-4">
          {filteredSnippets.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <Code className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p>No snippets found. Create your first one!</p>
            </div>
          ) : (
            filteredSnippets.map(snippet => (
              <div key={snippet.id} className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
                <div className="p-4 border-b border-gray-700">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold">{snippet.title}</h3>
                      {snippet.description && (
                        <p className="text-gray-400 text-sm mt-1">{snippet.description}</p>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs bg-blue-600/20 text-blue-400 px-2 py-1 rounded">
                          {snippet.language}
                        </span>
                        <span className="text-xs text-gray-500">
                          {new Date(snippet.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCopy(snippet.code, snippet.id)}
                        className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                        title="Copy code"
                      >
                        {copiedId === snippet.id ? (
                          <Check className="w-5 h-5 text-green-400" />
                        ) : (
                          <Copy className="w-5 h-5 text-gray-400" />
                        )}
                      </button>
                      <button
                        onClick={() => handleEdit(snippet)}
                        className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Edit2 className="w-5 h-5 text-gray-400" />
                      </button>
                      <button
                        onClick={() => handleDelete(snippet.id)}
                        className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-5 h-5 text-red-400" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-900 p-4">
                  <pre className="text-sm text-gray-300 overflow-x-auto">
                    <code>{snippet.code}</code>
                  </pre>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}