const dotenv = require('dotenv');

// Đọc file .env trước khi nạp các route và helper để đảm bảo biến môi trường sẵn sàng
dotenv.config();

const express = require('express');
const cors = require('cors');
const compression = require('compression');
const database = require('./config/database');
const adminRoutes = require('./routes/admin/index.route');
const clientRoutes = require('./routes/client/index.route');
const { startSepayBackgroundSync } = require('./helpers/sepayService');

const app = express();
const port = process.env.PORT || 5000;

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
  startSepayBackgroundSync();
});
