const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all books
router.get('/', (req, res) => {
  db.all("SELECT * FROM books", [], (err, rows) => {
    if (err) return res.status(500).json(err);
    res.json(rows);
  });
});

// ADD book
router.post('/', (req, res) => {
  const { isbn, title, author, category, publisher, year, total } = req.body;

  db.run(
    `INSERT INTO books (isbn,title,author,category,publisher,year,total,available)
     VALUES (?,?,?,?,?,?,?,?)`,
    [isbn, title, author, category, publisher, year, total, total],
    function (err) {
      if (err) return res.status(400).json(err);
      res.json({ id: this.lastID });
    }
  );
});
// updated api
router.put('/:id', (req, res) => {
  const id = req.params.id;
  const { title, author, category, total } = req.body;

  // Step 1: get old total + available
  db.get("SELECT total, available FROM books WHERE id=?", [id], (err, row) => {
    if (err) return res.status(500).json(err);
    if (!row) return res.status(404).json({ error: 'Book not found' });

    const diff = total - row.total;
    const newAvailable = Math.max(0, row.available + diff);

    // Step 2: update with correct available
    db.run(
      `UPDATE books 
       SET title=?, author=?, category=?, total=?, available=? 
       WHERE id=?`,
      [title, author, category, total, newAvailable, id],
      function (err) {
        if (err) return res.status(500).json(err);
        res.json({ message: 'Book updated successfully' });
      }
    );
  });
});

// DELETE
router.delete('/:id', (req, res) => {
  db.run("DELETE FROM books WHERE id=?", [req.params.id], () => {
    res.json({ success: true });
  });
});

module.exports = router;