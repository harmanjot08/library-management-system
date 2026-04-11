const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./backend/database.db');

// Create tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    isbn TEXT UNIQUE,
    title TEXT,
    author TEXT,
    category TEXT,
    publisher TEXT,
    year INTEGER,
    total INTEGER,
    available INTEGER
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT UNIQUE,
    phone TEXT,
    address TEXT,
    joined TEXT,
    status TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bookId INTEGER,
    memberId INTEGER,
    issueDate TEXT,
    dueDate TEXT,
    returnDate TEXT,
    fine REAL,
    status TEXT
  )`);
});

module.exports = db;