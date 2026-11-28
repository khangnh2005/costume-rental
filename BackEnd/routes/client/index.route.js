const authRoutes = require('./auth.route');
const costumeRoutes = require('./costume.route');
const categoryRoutes = require('./category.route');
const orderRoutes = require('./order.route');
const cartRoutes = require('./cart.route');
const notificationRoutes = require('./notification.route');
const slipRoutes = require('./slip.route');
const reviewRoutes = require('./review.route');

const routeClient = (app) => {
  app.use('/client/auth', authRoutes);
  app.use('/client/costumes', costumeRoutes);
  app.use('/client/categories', categoryRoutes);
  app.use('/client/orders', orderRoutes);
  app.use('/client/cart', cartRoutes);
  app.use('/client/notifications', notificationRoutes);
  app.use('/client/slips', slipRoutes);
  app.use('/client/reviews', reviewRoutes);
};

module.exports = routeClient;
