const path = require('path');
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();

app.use(cors());
app.use(bodyParser.json());

// ✅ Serve frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// ✅ API routes
const bookRoutes = require('./routes/books');
const memberRoutes = require('./routes/members');
const issueRoutes = require('./routes/issues');

app.use('/api/books', bookRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/issues', issueRoutes);

// ✅ FALLBACK (MUST BE BEFORE listen)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ✅ START SERVER (LAST)
app.listen(5000, () => {
  console.log('Server running on http://localhost:5000');
});