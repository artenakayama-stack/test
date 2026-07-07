const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
const dbFile = path.join(__dirname, 'attendance.db');
const db = new sqlite3.Database(dbFile);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function initDatabase() {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS attendance_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY(employee_id) REFERENCES employees(id)
      )
    `);

    db.get('SELECT COUNT(*) AS count FROM employees', (err, row) => {
      if (err) {
        console.error(err);
        return;
      }
      if (row.count === 0) {
        const stmt = db.prepare('INSERT INTO employees (name) VALUES (?)');
        ['山田 太郎', '佐藤 花子', '鈴木 一郎', '田中 太一'].forEach((name) => {
          stmt.run(name);
        });
        stmt.finalize();
      }
    });
  });
}

function getIsoDateRange(year, month) {
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, month, 1, 0, 0, 0, 0);
  return { start: start.toISOString(), end: end.toISOString() };
}

function getTodayRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

initDatabase();

app.get('/api/employees', (req, res) => {
  db.all('SELECT id, name FROM employees ORDER BY id', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/attendance', (req, res) => {
  const employeeId = Number(req.query.employeeId || 0);
  if (!employeeId) {
    return res.status(400).json({ error: 'employeeId is required' });
  }

  db.all(
    'SELECT id, employee_id, type, timestamp FROM attendance_records WHERE employee_id = ? ORDER BY timestamp DESC',
    [employeeId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

app.get('/api/attendance/today', (req, res) => {
  const employeeId = Number(req.query.employeeId || 0);
  if (!employeeId) {
    return res.status(400).json({ error: 'employeeId is required' });
  }
  const { start, end } = getTodayRange();

  db.all(
    'SELECT id, employee_id, type, timestamp FROM attendance_records WHERE employee_id = ? AND timestamp >= ? AND timestamp < ? ORDER BY timestamp DESC',
    [employeeId, start, end],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

app.get('/api/attendance/summary', (req, res) => {
  const employeeId = Number(req.query.employeeId || 0);
  const year = Number(req.query.year || new Date().getFullYear());
  const month = Number(req.query.month || new Date().getMonth() + 1);

  if (!employeeId) {
    return res.status(400).json({ error: 'employeeId is required' });
  }

  const { start, end } = getIsoDateRange(year, month);

  db.all(
    'SELECT type, COUNT(*) AS count FROM attendance_records WHERE employee_id = ? AND timestamp >= ? AND timestamp < ? GROUP BY type',
    [employeeId, start, end],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      const summary = { clock_in: 0, clock_out: 0, year, month };
      rows.forEach((row) => {
        summary[row.type] = row.count;
      });
      db.get(
        'SELECT timestamp FROM attendance_records WHERE employee_id = ? AND type = ? AND timestamp >= ? AND timestamp < ? ORDER BY timestamp ASC LIMIT 1',
        [employeeId, 'clock_in', start, end],
        (err2, firstIn) => {
          if (err2) return res.status(500).json({ error: err2.message });
          summary.firstClockIn = firstIn ? firstIn.timestamp : null;
          db.get(
            'SELECT timestamp FROM attendance_records WHERE employee_id = ? AND type = ? AND timestamp >= ? AND timestamp < ? ORDER BY timestamp DESC LIMIT 1',
            [employeeId, 'clock_out', start, end],
            (err3, lastOut) => {
              if (err3) return res.status(500).json({ error: err3.message });
              summary.lastClockOut = lastOut ? lastOut.timestamp : null;
              res.json(summary);
            }
          );
        }
      );
    }
  );
});

function createAttendanceRecord(employeeId, type, res) {
  const timestamp = new Date().toISOString();
  db.run(
    'INSERT INTO attendance_records (employee_id, type, timestamp) VALUES (?, ?, ?)',
    [employeeId, type, timestamp],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, employee_id: employeeId, type, timestamp });
    }
  );
}

app.post('/api/attendance/clock-in', (req, res) => {
  const employeeId = Number(req.body.employeeId || 0);
  if (!employeeId) return res.status(400).json({ error: 'employeeId is required' });
  createAttendanceRecord(employeeId, 'clock_in', res);
});

app.post('/api/attendance/clock-out', (req, res) => {
  const employeeId = Number(req.body.employeeId || 0);
  if (!employeeId) return res.status(400).json({ error: 'employeeId is required' });
  createAttendanceRecord(employeeId, 'clock_out', res);
});

app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Attendance system running at http://127.0.0.1:${port}`);
});
