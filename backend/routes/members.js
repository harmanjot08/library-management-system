const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  db.all("SELECT * FROM members", [], (err, rows) => {
    if (err) return res.status(500).json(err);
    res.json(rows);
  });
});

// updated api
router.put('/:id', (req, res) => {
  const id = req.params.id;
  const { name, phone, address, status } = req.body;

  db.run(
    `UPDATE members 
     SET name=?, phone=?, address=?, status=? 
     WHERE id=?`,
    [name, phone, address, status, id],
    function (err) {
      if (err) return res.status(500).json(err);
      res.json({ message: 'Member updated successfully' });
    }
  );
});

router.post('/', (req, res) => {
  const { name, email, phone, address } = req.body;

  db.run(
    `INSERT INTO members (name,email,phone,address,joined,status)
     VALUES (?,?,?,?,date('now'),'active')`,
    [name, email, phone, address],
    function (err) {
      if (err) return res.status(400).json(err);
      res.json({ id: this.lastID });
    }
  );
});

router.delete('/:id', (req, res) => {
  db.run("DELETE FROM members WHERE id=?", [req.params.id], function (err) {
    if (err) return res.status(500).json(err);
    res.json({ success: true });
  });
});

module.exports = router;