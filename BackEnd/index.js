const express = require('express');
const cors = require('cors');
const compression = require('compression');
const dotenv = require('dotenv');
const database = require('./config/database');
const adminRoutes = require('./routes/admin/index.route');
const clientRoutes = require('./routes/client/index.route');

const app = express();
const port = process.env.PORT || 5000;

// Đọc file .env
dotenv.config();

// Kết nối database
database.connect();

// Middleware tối ưu hóa truyền tải & bảo mật
app.use(cors());
app.use(compression()); // Nén Gzip/Brotli giảm tới 70-80% dung lượng JSON trả về
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Routes
adminRoutes(app);
clientRoutes(app);

app.listen(port, () => {
  console.log(`Server đang chạy tại: http://localhost:${port}`);
});
