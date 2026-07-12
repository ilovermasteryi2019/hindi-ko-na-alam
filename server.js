require('dotenv').config();
const Jimp = require('jimp');


const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(cors());

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'capstone_db'
});

db.connect((err) => {
  if (err) { console.error('❌ Database connection failed:', err.message); process.exit(1); }
  console.log('✅ Connected to MySQL database: capstone_db');
});

function generateRefCode() {
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).substr(2, 6).toUpperCase();
  return `DEL-${year}-${random}`;
}

// =============================================================================
// AUTH
// =============================================================================
app.post('/signup', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ success: false, message: 'All fields are required' });
  const checkQuery = 'SELECT * FROM users WHERE email = ?';
  db.query(checkQuery, [email], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Database error' });
    if (results.length > 0) return res.status(400).json({ success: false, message: 'Email already exists' });
    const insertQuery = 'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)';
    db.query(insertQuery, [name, email, password, 'staff'], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to create account' });
      res.status(201).json({ success: true, message: 'Account created successfully', userId: result.insertId });
    });
  });
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password are required' });
  const query = 'SELECT id, name, email, role FROM users WHERE email = ? AND password = ?';
  db.query(query, [email, password], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Database error' });
    if (results.length === 0) return res.status(401).json({ success: false, message: 'Invalid email or password' });
    const user = results[0];
    res.json({ success: true, message: 'Login successful', user: { id: user.id, name: user.name, email: user.email, role: user.role || 'staff' } });
  });
});

// =============================================================================
// FURNITURE
// =============================================================================
app.get('/products', (req, res) => {
  db.query('SELECT * FROM furniture ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch furniture' });
    res.json({ success: true, data: results });
  });
});

app.get('/products/:id', (req, res) => {
  db.query('SELECT * FROM furniture WHERE id = ?', [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch furniture' });
    if (results.length === 0) return res.status(404).json({ success: false, message: 'Furniture not found' });
    res.json({ success: true, data: results[0] });
  });
});

app.post('/add-product', (req, res) => {
  const { name, category, price, material, dimensions, description, image } = req.body;
  if (!name || !category || !price) return res.status(400).json({ success: false, message: 'Name, category, and price are required' });
  db.query('INSERT INTO furniture (name, category, price, material, dimensions, description, image) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name, category, price, material || '', dimensions || '', description || '', image || ''], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to add furniture' });
      res.status(201).json({ success: true, message: 'Furniture added successfully', id: result.insertId });
    });
});

app.put('/products/:id', (req, res) => {
  const { name, category, price, material, dimensions, description, image } = req.body;
  db.query('UPDATE furniture SET name=?,category=?,price=?,material=?,dimensions=?,description=?,image=? WHERE id=?',
    [name, category, price, material, dimensions, description, image, req.params.id], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to update furniture' });
      if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Furniture not found' });
      res.json({ success: true, message: 'Furniture updated successfully' });
    });
});

app.delete('/products/:id', (req, res) => {
  db.query('DELETE FROM furniture WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete furniture' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Furniture not found' });
    res.json({ success: true, message: 'Furniture deleted successfully' });
  });
});

// =============================================================================
// INVENTORY
// =============================================================================
app.get('/inventory', (req, res) => {
  db.query('SELECT * FROM inventory ORDER BY last_updated DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch inventory' });
    res.json({ success: true, data: results });
  });
});

app.post('/inventory', (req, res) => {
  const { name, category, quantity } = req.body;
  if (!name || !category || quantity === undefined) return res.status(400).json({ success: false, message: 'Name, category, and quantity are required' });
  db.query('INSERT INTO inventory (name, category, quantity) VALUES (?, ?, ?)', [name, category, quantity], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to add inventory item' });
    res.status(201).json({ success: true, message: 'Inventory item added successfully', id: result.insertId });
  });
});

app.put('/inventory/:id', (req, res) => {
  const { name, category, quantity } = req.body;
  db.query('UPDATE inventory SET name=?,category=?,quantity=?,last_updated=CURRENT_TIMESTAMP WHERE id=?',
    [name, category, quantity, req.params.id], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to update inventory' });
      if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Inventory item not found' });
      res.json({ success: true, message: 'Inventory updated successfully' });
    });
});

app.delete('/inventory/:id', (req, res) => {
  db.query('DELETE FROM inventory WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete inventory item' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Inventory item not found' });
    res.json({ success: true, message: 'Inventory item deleted successfully' });
  });
});

// =============================================================================
// DELIVERIES
// =============================================================================
app.get('/deliveries', (req, res) => {
  db.query('SELECT * FROM deliveries ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch deliveries' });
    res.json({ success: true, data: results });
  });
});

app.get('/deliveries/track/:refCode', (req, res) => {
  db.query('SELECT * FROM deliveries WHERE ref_code=?', [req.params.refCode], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch delivery' });
    if (results.length === 0) return res.status(404).json({ success: false, message: 'Delivery not found' });
    res.json({ success: true, data: results[0] });
  });
});

app.get('/deliveries/stats', (req, res) => {
  db.query('SELECT status, COUNT(*) as count FROM deliveries GROUP BY status', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch delivery statistics' });
    const stats = { pending: 0, processing: 0, in_transit: 0, delivered: 0 };
    results.forEach(row => {
      const status = row.status.toLowerCase().replace(/ /g, '_');
      if (stats.hasOwnProperty(status)) stats[status] = row.count;
    });
    res.json({ success: true, data: stats });
  });
});

app.post('/deliveries', (req, res) => {
  const { customer_name, contact_number, address, product, status, delivery_type, delivery_date } = req.body;
  if (!customer_name || !address) return res.status(400).json({ success: false, message: 'Customer name and address are required' });
  const ref_code = generateRefCode();
  db.query(`INSERT INTO deliveries (ref_code,customer_name,contact_number,address,product,status,delivery_type,delivery_date) VALUES (?,?,?,?,?,?,?,?)`,
    [ref_code, customer_name, contact_number || null, address, product || 'N/A', status || 'pending', delivery_type || 'Outbound', delivery_date || null],
    (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to create delivery' });
      res.status(201).json({ success: true, message: 'Delivery created successfully', id: result.insertId, ref_code });
    });
});

app.put('/deliveries/:id', (req, res) => {
  const { customer_name, contact_number, address, product, status, delivery_type, delivery_date } = req.body;
  db.query(`UPDATE deliveries SET customer_name=?,contact_number=?,address=?,product=?,status=?,delivery_type=?,delivery_date=? WHERE id=?`,
    [customer_name, contact_number, address, product, status, delivery_type, delivery_date, req.params.id], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to update delivery' });
      if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Delivery not found' });
      res.json({ success: true, message: 'Delivery updated successfully' });
    });
});

app.patch('/deliveries/:id/status', (req, res) => {
  const { status } = req.body;
  const validStatuses = ['Pending', 'Processing', 'In Transit', 'Delivered'];
  if (!validStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });
  db.query('UPDATE deliveries SET status=? WHERE id=?', [status, req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to update delivery status' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Delivery not found' });
    res.json({ success: true, message: 'Delivery status updated successfully' });
  });
});

app.delete('/deliveries/:id', (req, res) => {
  db.query('DELETE FROM deliveries WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete delivery' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Delivery not found' });
    res.json({ success: true, message: 'Delivery deleted successfully' });
  });
});

// =============================================================================
// SALES
// =============================================================================
app.get('/sales', (req, res) => {
  db.query('SELECT * FROM sales ORDER BY sale_date DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch sales' });
    res.json({ success: true, data: results });
  });
});

app.post('/sales', (req, res) => {
  const { customer_name, product_name, amount, sale_date } = req.body;
  if (!customer_name || !product_name || !amount) return res.status(400).json({ success: false, message: 'Customer name, product name, and amount are required' });
  db.query('INSERT INTO sales (customer_name, product_name, amount, sale_date) VALUES (?, ?, ?, ?)',
    [customer_name, product_name, amount, sale_date || new Date()], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to add sales record' });
      res.status(201).json({ success: true, message: 'Sales record added successfully', id: result.insertId });
    });
});

app.put('/sales/:id', (req, res) => {
  const { customer_name, product_name, amount, sale_date } = req.body;
  if (!customer_name || !product_name || !amount) return res.status(400).json({ success: false, message: 'All fields required' });
  db.query('UPDATE sales SET customer_name=?,product_name=?,amount=?,sale_date=? WHERE id=?',
    [customer_name, product_name, amount, sale_date, req.params.id], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to update sales record' });
      if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Sales record not found' });
      res.json({ success: true, message: 'Sales record updated successfully' });
    });
});

app.delete('/sales/:id', (req, res) => {
  db.query('DELETE FROM sales WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete sales record' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Sales record not found' });
    res.json({ success: true, message: 'Sales record deleted successfully' });
  });
});

app.get('/sales/monthly', (req, res) => {
  db.query(`SELECT MONTH(sale_date) AS month, YEAR(sale_date) AS year, SUM(amount) AS total FROM sales GROUP BY YEAR(sale_date), MONTH(sale_date) ORDER BY YEAR(sale_date), MONTH(sale_date)`,
    (err, results) => {
      if (err) return res.status(500).json({ error: 'Failed to fetch monthly sales data' });
      res.json(results);
    });
});

// =============================================================================
// REVIEWS
// =============================================================================
app.get('/reviews', (req, res) => {
  db.query('SELECT * FROM reviews ORDER BY review_date DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch reviews' });
    res.json({ success: true, data: results });
  });
});

app.post('/reviews', (req, res) => {
  const { product_name, reviewer_name, rating, review_text, review_date } = req.body;
  if (!product_name || !reviewer_name || !rating || !review_text) return res.status(400).json({ success: false, message: 'All fields are required' });
  db.query('INSERT INTO reviews (product_name, reviewer_name, rating, review_text, review_date) VALUES (?, ?, ?, ?, ?)',
    [product_name, reviewer_name, rating, review_text, review_date || new Date()], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to add review' });
      res.status(201).json({ success: true, message: 'Review added successfully', id: result.insertId });
    });
});

app.delete('/reviews/:id', (req, res) => {
  db.query('DELETE FROM reviews WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete review' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Review not found' });
    res.json({ success: true, message: 'Review deleted successfully' });
  });
});

// =============================================================================
// BUSINESS INFO
// =============================================================================
app.get('/business-info', (req, res) => {
  db.query('SELECT * FROM business_info WHERE id = 1', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch business info' });
    if (results.length === 0) {
      return res.json({ success: true, data: { hero_title: 'About ECL FURNITURE MART', hero_description: 'We offer complete line of ready made home and office furnitures.', story: '', policies: '', mission: '', return_policy: '', warranty_policy: '', delivery_policy: '', payment_policy: '' } });
    }
    res.json({ success: true, data: results[0] });
  });
});

app.post('/business-info', (req, res) => {
  const { hero_title, hero_description, story, mission, return_policy, warranty_policy, delivery_policy, payment_policy } = req.body;
  db.query('SELECT * FROM business_info WHERE id = 1', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Database error' });
    if (results.length === 0) {
      db.query(`INSERT INTO business_info (id,hero_title,hero_description,story,mission,return_policy,warranty_policy,delivery_policy,payment_policy) VALUES (1,?,?,?,?,?,?,?,?)`,
        [hero_title, hero_description, story, mission, return_policy, warranty_policy, delivery_policy, payment_policy], (err) => {
          if (err) return res.status(500).json({ success: false, message: 'Failed to save business info' });
          res.json({ success: true, message: 'Business information saved successfully' });
        });
    } else {
      db.query(`UPDATE business_info SET hero_title=?,hero_description=?,story=?,mission=?,return_policy=?,warranty_policy=?,delivery_policy=?,payment_policy=?,updated_at=CURRENT_TIMESTAMP WHERE id=1`,
        [hero_title, hero_description, story, mission, return_policy, warranty_policy, delivery_policy, payment_policy], (err) => {
          if (err) return res.status(500).json({ success: false, message: 'Failed to update business info' });
          res.json({ success: true, message: 'Business information updated successfully' });
        });
    }
  });
});

app.get('/contact-info', (req, res) => {
  db.query('SELECT * FROM contact_info WHERE id = 1', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch contact info' });
    if (results.length === 0) return res.json({ success: true, data: { phone: '+1 234 567 8900', email: 'info@eclfurniture.com', address: '123 Furniture Street', business_hours: 'Mon-Sat: 9:00 AM - 6:00 PM' } });
    res.json({ success: true, data: results[0] });
  });
});

app.post('/contact-info', (req, res) => {
  const { phone, email, address, business_hours } = req.body;
  db.query('SELECT * FROM contact_info WHERE id = 1', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Database error' });
    if (results.length === 0) {
      db.query(`INSERT INTO contact_info (id,phone,email,address,business_hours) VALUES (1,?,?,?,?)`,
        [phone, email, address, business_hours], (err) => {
          if (err) return res.status(500).json({ success: false, message: 'Failed to save contact info' });
          res.json({ success: true, message: 'Contact information saved successfully' });
        });
    } else {
      db.query(`UPDATE contact_info SET phone=?,email=?,address=?,business_hours=?,updated_at=CURRENT_TIMESTAMP WHERE id=1`,
        [phone, email, address, business_hours], (err) => {
          if (err) return res.status(500).json({ success: false, message: 'Failed to update contact info' });
          res.json({ success: true, message: 'Contact information updated successfully' });
        });
    }
  });
});

// =============================================================================
// STAFF/MANAGER ACCOUNTS
// =============================================================================
app.get('/staff', (req, res) => {
  db.query("SELECT id,name,email,role,created_at FROM users WHERE role!='admin' ORDER BY created_at DESC", (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch staff accounts' });
    res.json({ success: true, data: results });
  });
});

app.post('/staff', (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
  const accountRole = (role === 'manager') ? 'manager' : 'staff';
  db.query('SELECT * FROM users WHERE email=?', [email], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Database error' });
    if (results.length > 0) return res.status(400).json({ success: false, message: 'Email already exists' });
    db.query('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)', [name, email, password, accountRole], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to create account' });
      res.status(201).json({ success: true, message: `${accountRole.charAt(0).toUpperCase() + accountRole.slice(1)} account created successfully`, id: result.insertId });
    });
  });
});

app.delete('/staff/:id', (req, res) => {
  db.query('DELETE FROM users WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete account' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Account not found' });
    res.json({ success: true, message: 'Account deleted successfully' });
  });
});

// =============================================================================
// CHATBOT Q&A MANAGEMENT  ← NEW
// =============================================================================

// GET all Q&A pairs
app.get('/chatbot', (req, res) => {
  db.query('SELECT * FROM chatbot_qa ORDER BY category, created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch chatbot Q&As' });
    res.json({ success: true, data: results });
  });
});

// ADD new Q&A
app.post('/chatbot', (req, res) => {
  const { question, answer, category } = req.body;
  if (!question || !answer) return res.status(400).json({ success: false, message: 'Question and answer are required' });
  db.query('INSERT INTO chatbot_qa (question, answer, category) VALUES (?, ?, ?)',
    [question, answer, category || 'General'], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to add Q&A' });
      res.status(201).json({ success: true, message: 'Q&A added successfully', id: result.insertId });
    });
});

// UPDATE Q&A
app.put('/chatbot/:id', (req, res) => {
  const { question, answer, category } = req.body;
  db.query('UPDATE chatbot_qa SET question=?,answer=?,category=? WHERE id=?',
    [question, answer, category || 'General', req.params.id], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to update Q&A' });
      if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Q&A not found' });
      res.json({ success: true, message: 'Q&A updated successfully' });
    });
});

// DELETE Q&A
app.delete('/chatbot/:id', (req, res) => {
  db.query('DELETE FROM chatbot_qa WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete Q&A' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Q&A not found' });
    res.json({ success: true, message: 'Q&A deleted successfully' });
  });
});

// =============================================================================
// CUSTOMER INQUIRIES  ← NEW
// =============================================================================

// GET all inquiries (admin)
app.get('/inquiries', (req, res) => {
  db.query('SELECT * FROM customer_inquiries ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch inquiries' });
    res.json({ success: true, data: results });
  });
});

// POST inquiry (customer-facing)
app.post('/inquiries', (req, res) => {
  const { customer_name, email, phone, subject, message } = req.body;
  if (!customer_name || !email || !message) return res.status(400).json({ success: false, message: 'Name, email, and message are required' });
  db.query('INSERT INTO customer_inquiries (customer_name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)',
    [customer_name, email, phone || null, subject || 'General', message], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to submit inquiry' });
      res.status(201).json({ success: true, message: 'Inquiry submitted successfully', id: result.insertId });
    });
});

// UPDATE inquiry status
app.put('/inquiries/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['new', 'read', 'replied'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });
  db.query('UPDATE customer_inquiries SET status=? WHERE id=?', [status, req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to update status' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Inquiry not found' });
    res.json({ success: true, message: 'Status updated successfully' });
  });
});

// DELETE inquiry
app.delete('/inquiries/:id', (req, res) => {
  db.query('DELETE FROM customer_inquiries WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete inquiry' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Inquiry not found' });
    res.json({ success: true, message: 'Inquiry deleted successfully' });
  });
});

// =============================================================================
// CUSTOMER FEEDBACK  ← NEW
// =============================================================================

// GET all feedback (admin)
app.get('/feedback', (req, res) => {
  db.query('SELECT * FROM customer_feedback ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to fetch feedback' });
    res.json({ success: true, data: results });
  });
});

// POST feedback (customer-facing)
app.post('/feedback', (req, res) => {
  const { customer_name, email, product_name, rating, feedback_text } = req.body;
  if (!customer_name || !feedback_text) return res.status(400).json({ success: false, message: 'Name and feedback are required' });
  db.query('INSERT INTO customer_feedback (customer_name, email, product_name, rating, feedback_text) VALUES (?, ?, ?, ?, ?)',
    [customer_name, email || null, product_name || null, rating || 3, feedback_text], (err, result) => {
      if (err) return res.status(500).json({ success: false, message: 'Failed to submit feedback' });
      res.status(201).json({ success: true, message: 'Feedback submitted successfully', id: result.insertId });
    });
});

// DELETE feedback
app.delete('/feedback/:id', (req, res) => {
  db.query('DELETE FROM customer_feedback WHERE id=?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: 'Failed to delete feedback' });
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Feedback not found' });
    res.json({ success: true, message: 'Feedback deleted successfully' });
  });
});

// =============================================================================
// AI VISUALIZATION — SDXL Inpainting (Hugging Face, Free Tier)
// =============================================================================
app.post('/api/visualize', async (req, res) => {
  try {
    const { furnitureId, style, roomImage, placementInstructions } = req.body;

    if (!furnitureId || !roomImage)
      return res.status(400).json({ success: false, message: 'Furniture ID and room image are required.' });

    if (!process.env.HF_TOKEN)
      return res.status(500).json({ success: false, message: 'HF_TOKEN is missing in .env file.' });

    db.query('SELECT * FROM furniture WHERE id = ?', [furnitureId], async (err, results) => {
      if (err)             return res.status(500).json({ success: false, message: 'Database error.' });
      if (!results.length) return res.status(404).json({ success: false, message: 'Furniture not found.' });

      const furniture = results[0];

      const placement = placementInstructions && placementInstructions.trim()
        ? placementInstructions.trim()
        : 'Place it naturally in a suitable position in the room.';

      const prompt =
        `A photorealistic interior design photo of a room with a ${furniture.name}` +
        `${furniture.material ? ' made of ' + furniture.material : ''}` +
        ` in ${style || 'Modern'} style added to it. ${placement}` +
        ` The room walls, floor, ceiling, lighting and all existing objects remain exactly the same.` +
        ` The furniture matches the room perspective, scale, and lighting perfectly.` +
        ` Professional interior photography, high quality, 4K, realistic.`;

      const negativePrompt =
        'cartoon, anime, painting, illustration, sketch, watermark, text, logo, blurry,' +
        ' distorted, deformed, bad anatomy, floating furniture, missing legs, bad proportions,' +
        ' low quality, pixelated, oversaturated, unrealistic lighting';

      console.log(`🎨 [SDXL] Furniture: "${furniture.name}" | Style: ${style || 'Modern'}`);

      try {
        // ── 1. Decode the room image ──────────────────────────────────────────
        const roomBase64 = roomImage.replace(/^data:image\/\w+;base64,/, '');
        const imageBuffer = Buffer.from(roomBase64, 'base64');

        // ── 2. Read image dimensions with jimp ───────────────────────────────
        const jimpImage = await Jimp.read(imageBuffer);
        const { width, height } = jimpImage.bitmap;

        console.log(`🎨 [SDXL] Image size: ${width}x${height}`);

        // ── 3. Build inpainting mask ──────────────────────────────────────────
        //    Top 25% = black  (preserve ceiling / upper walls)
        //    Bottom 75% = white (allow AI to add furniture to floor area)
        const mask = new Jimp(width, height);
        const cutoff = Math.floor(height * 0.25);

        mask.scan(0, 0, width, height, function (x, y, idx) {
          const val = y < cutoff ? 0 : 255;
          this.bitmap.data[idx]     = val; // R
          this.bitmap.data[idx + 1] = val; // G
          this.bitmap.data[idx + 2] = val; // B
          this.bitmap.data[idx + 3] = 255; // A
        });

        const maskBuffer  = await mask.getBufferAsync(Jimp.MIME_PNG);
        const maskBase64  = maskBuffer.toString('base64');

        // ── 4. Call SDXL Inpainting on Hugging Face ───────────────────────────
        console.log('🤖 [SDXL] Sending request to Hugging Face...');

        const hfResponse = await fetch(
          'https://api-inference.huggingface.co/models/diffusers/stable-diffusion-xl-1.0-inpainting-0.1',
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${process.env.HF_TOKEN}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              inputs: prompt,
              parameters: {
                image:           roomBase64,
                mask_image:      maskBase64,
                negative_prompt: negativePrompt,
                num_inference_steps: 30,
                guidance_scale:      8.0,
                strength:            0.99,
              }
            })
          }
        );

        // ── 5. Handle non-OK responses ────────────────────────────────────────
        if (!hfResponse.ok) {
          const errText = await hfResponse.text();
          console.error(`❌ [SDXL] HF API ${hfResponse.status}:`, errText);

          if (hfResponse.status === 503) {
            const parsed = JSON.parse(errText || '{}');
            const wait   = parsed.estimated_time ? Math.ceil(parsed.estimated_time) : 30;
            return res.status(503).json({
              success: false,
              message: `AI model is loading. Please wait ${wait} seconds and try again.`
            });
          }
          if (hfResponse.status === 429)
            return res.status(429).json({ success: false, message: 'Too many requests. Please wait a moment and try again.' });
          if (hfResponse.status === 401)
            return res.status(401).json({ success: false, message: 'Invalid API token. Check your HF_TOKEN in .env' });

          throw new Error(`HF API error ${hfResponse.status}: ${errText}`);
        }

        // ── 6. Convert response image to base64 ───────────────────────────────
        const resultArrayBuffer = await hfResponse.arrayBuffer();
        const resultBase64      = Buffer.from(resultArrayBuffer).toString('base64');
        const finalImage        = `data:image/jpeg;base64,${resultBase64}`;

        console.log('✅ [SDXL] Visualization complete!');
        return res.json({ success: true, image: finalImage });

      } catch (aiError) {
        console.error('❌ [SDXL] Error:', aiError.message);

        let userMessage = 'Visualization failed. Please try again.';
        if (aiError.message?.includes('503') || aiError.message?.includes('loading'))
          userMessage = 'AI model is warming up. Please wait 30 seconds and try again.';
        else if (aiError.message?.includes('429'))
          userMessage = 'Too many requests. Please wait a moment and try again.';
        else if (aiError.message?.includes('401'))
          userMessage = 'Invalid API token. Please check your HF_TOKEN in .env';
        else if (aiError.message?.includes('fetch'))
          userMessage = 'Could not reach Hugging Face. Please check your internet connection.';

        return res.status(500).json({ success: false, message: userMessage });
      }
    });

  } catch (err) {
    console.error('❌ Unexpected error:', err.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error.' });
  }
});
// =============================================================================
// START SERVER
// =============================================================================
app.listen(PORT, () => {
  console.log('==============================================');
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log('==============================================');
});