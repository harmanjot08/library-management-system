const db = require('./db');

const books = [
  ['9780132350884','Clean Code','Robert C. Martin','Programming','Prentice Hall',2008,5],
  ['9781491950296','Learning React','Alex Banks','Programming',"O'Reilly",2020,4],
  ['9780131103627','The C Programming Language','K&R','Programming','Prentice Hall',1988,3],
  ['9780201616224','The Pragmatic Programmer','Andrew Hunt','Programming','Addison-Wesley',1999,6],
  ['9780596007126','Head First Design Patterns','Eric Freeman','Programming',"O'Reilly",2004,5],
  ['9780134685991','Effective Java','Joshua Bloch','Programming','Addison-Wesley',2018,4],
  ['9781617294945','Spring in Action','Craig Walls','Programming','Manning',2018,3],
  ['9781492078005','Fluent Python','Luciano Ramalho','Programming',"O'Reilly",2022,5],
  ['9781789349917','Node.js Design Patterns','Mario Casciaro','Programming','Packt',2020,4],
  ['9780262033848','Introduction to Algorithms','CLRS','Programming','MIT Press',2009,6]
];

db.serialize(() => {
  const stmt = db.prepare(`
    INSERT INTO books (isbn,title,author,category,publisher,year,total,available)
    VALUES (?,?,?,?,?,?,?,?)
  `);

  books.forEach(b => {
    stmt.run([...b, b[6]]); // available = total
  });

  stmt.finalize();
  console.log("✅ Books seeded successfully");
});