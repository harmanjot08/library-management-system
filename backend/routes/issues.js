const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  db.all("SELECT * FROM issues", [], (err, rows) => {
    if (err) return res.status(500).json(err);
    res.json(rows);
  });
});

router.post('/issue', (req, res) => {
  const { bookId, memberId, issueDate, dueDate } = req.body;

  db.run(
    `INSERT INTO issues (bookId,memberId,issueDate,dueDate,status,fine)
     VALUES (?,?,?,?, 'issued',0)`,
    [bookId, memberId, issueDate, dueDate],
    function () {
      db.run("UPDATE books SET available = available - 1 WHERE id=?", [bookId]);
      res.json({ success: true });
    }
  );
});

router.put('/return/:id', (req, res) => {
  const id = req.params.id;

  // Step 1: Get issue details
  db.get("SELECT * FROM issues WHERE id=?", [id], (err, issue) => {
    if (err) return res.status(500).json(err);
    if (!issue) return res.status(404).json({ error: 'Issue not found' });

    // Step 2: Calculate fine
    const today = new Date().toISOString().split('T')[0];
    const dueDate = new Date(issue.dueDate);
    const returnDate = new Date(today);

    const diffDays = Math.floor((returnDate - dueDate) / (1000 * 60 * 60 * 24));
    const fine = diffDays > 0 ? diffDays * 2 : 0;

    // Step 3: Update issue with fine
    db.run(
      `UPDATE issues 
       SET status='returned', returnDate=?, fine=? 
       WHERE id=?`,
      [today, fine, id],
      function (err) {
        if (err) return res.status(500).json(err);

        // Step 4: Increase book availability
        db.run(
          "UPDATE books SET available = available + 1 WHERE id=?",
          [issue.bookId],
          function (err) {
            if (err) return res.status(500).json(err);

            res.json({
              success: true,
              fine: fine
            });
          }
        );
      }
    );
  });
});

module.exports = router;