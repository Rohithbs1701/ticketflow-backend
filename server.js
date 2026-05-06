const express = require("express");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;
const DB_FILE = path.join(__dirname, "db.json");

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Simple JSON "database" helpers ──────────────────────────────────────────
function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    const seed = {
      tickets: [
        {
          id: uuidv4(),
          number: "TKT-0001",
          title: "Login page not loading",
          description: "Users report the login page throws a 500 error intermittently.",
          category: "Bug",
          priority: "High",
          status: "Open",
          assignee: "Alice Johnson",
          requester: "Bob Smith",
          createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
          updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          comments: [
            { id: uuidv4(), author: "Alice Johnson", text: "Looking into it now.", createdAt: new Date(Date.now() - 86400000 * 2).toISOString() }
          ]
        },
        {
          id: uuidv4(),
          number: "TKT-0002",
          title: "Add dark mode to dashboard",
          description: "Customers have requested a dark mode toggle for the main dashboard.",
          category: "Feature Request",
          priority: "Medium",
          status: "In Progress",
          assignee: "Carol White",
          requester: "Dave Brown",
          createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
          updatedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
          comments: []
        },
        {
          id: uuidv4(),
          number: "TKT-0003",
          title: "Update SSL certificate",
          description: "SSL cert expires in 10 days. Need renewal ASAP.",
          category: "Maintenance",
          priority: "Critical",
          status: "Open",
          assignee: "",
          requester: "Eve Davis",
          createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
          updatedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
          comments: []
        },
        {
          id: uuidv4(),
          number: "TKT-0004",
          title: "Export report to CSV",
          description: "Need ability to export monthly reports as CSV for accounting.",
          category: "Feature Request",
          priority: "Low",
          status: "Resolved",
          assignee: "Alice Johnson",
          requester: "Frank Lee",
          createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
          updatedAt: new Date(Date.now() - 86400000 * 0.5).toISOString(),
          comments: [
            { id: uuidv4(), author: "Alice Johnson", text: "Implemented and deployed to production.", createdAt: new Date(Date.now() - 86400000 * 0.5).toISOString() }
          ]
        }
      ],
      counter: 5
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get("/", (req, res) => res.json({ message: "TicketFlow API is running 🚀" }));

// GET all tickets (with optional filters)
app.get("/api/tickets", (req, res) => {
  const db = readDB();
  let tickets = [...db.tickets].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const { status, priority, category, search } = req.query;
  if (status && status !== "All") tickets = tickets.filter(t => t.status === status);
  if (priority && priority !== "All") tickets = tickets.filter(t => t.priority === priority);
  if (category && category !== "All") tickets = tickets.filter(t => t.category === category);
  if (search) {
    const q = search.toLowerCase();
    tickets = tickets.filter(t =>
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.number.toLowerCase().includes(q) ||
      t.requester.toLowerCase().includes(q)
    );
  }

  res.json(tickets);
});

// GET stats
app.get("/api/stats", (req, res) => {
  const db = readDB();
  const tickets = db.tickets;
  res.json({
    total: tickets.length,
    open: tickets.filter(t => t.status === "Open").length,
    inProgress: tickets.filter(t => t.status === "In Progress").length,
    resolved: tickets.filter(t => t.status === "Resolved").length,
    closed: tickets.filter(t => t.status === "Closed").length,
    critical: tickets.filter(t => t.priority === "Critical").length,
  });
});

// GET single ticket
app.get("/api/tickets/:id", (req, res) => {
  const db = readDB();
  const ticket = db.tickets.find(t => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: "Ticket not found" });
  res.json(ticket);
});

// POST create ticket
app.post("/api/tickets", (req, res) => {
  const db = readDB();
  const { title, description, category, priority, assignee, requester } = req.body;

  if (!title || !description || !requester) {
    return res.status(400).json({ error: "title, description, and requester are required" });
  }

  const number = `TKT-${String(db.counter).padStart(4, "0")}`;
  const ticket = {
    id: uuidv4(),
    number,
    title,
    description,
    category: category || "General",
    priority: priority || "Medium",
    status: "Open",
    assignee: assignee || "",
    requester,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    comments: []
  };

  db.tickets.push(ticket);
  db.counter++;
  writeDB(db);
  res.status(201).json(ticket);
});

// PUT update ticket
app.put("/api/tickets/:id", (req, res) => {
  const db = readDB();
  const idx = db.tickets.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Ticket not found" });

  const { title, description, category, priority, status, assignee } = req.body;
  const ticket = db.tickets[idx];

  if (title) ticket.title = title;
  if (description) ticket.description = description;
  if (category) ticket.category = category;
  if (priority) ticket.priority = priority;
  if (status) ticket.status = status;
  if (assignee !== undefined) ticket.assignee = assignee;
  ticket.updatedAt = new Date().toISOString();

  db.tickets[idx] = ticket;
  writeDB(db);
  res.json(ticket);
});

// DELETE ticket
app.delete("/api/tickets/:id", (req, res) => {
  const db = readDB();
  const idx = db.tickets.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Ticket not found" });

  db.tickets.splice(idx, 1);
  writeDB(db);
  res.json({ message: "Ticket deleted" });
});

// POST add comment
app.post("/api/tickets/:id/comments", (req, res) => {
  const db = readDB();
  const idx = db.tickets.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Ticket not found" });

  const { author, text } = req.body;
  if (!author || !text) return res.status(400).json({ error: "author and text are required" });

  const comment = { id: uuidv4(), author, text, createdAt: new Date().toISOString() };
  db.tickets[idx].comments.push(comment);
  db.tickets[idx].updatedAt = new Date().toISOString();
  writeDB(db);
  res.status(201).json(comment);
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => console.log(`TicketFlow API running on port ${PORT}`));
