const categoryRoutes = require('./category.route');
const costumeRoutes = require('./costume.route');
const userRoutes = require('./user.route');
const orderRoutes = require('./order.route');
const slipRoutes = require('./slip.route');
const config = require('../../config/config')

const PATH_ADMIN = config.systemConfig.prefixAdmin;
const routeAdmin = (app) => {
  app.use(`/${PATH_ADMIN}/categories`, categoryRoutes);
  app.use(`/${PATH_ADMIN}/costumes`, costumeRoutes);
  app.use(`/${PATH_ADMIN}/users`, userRoutes);
  app.use(`/${PATH_ADMIN}/orders`, orderRoutes);
  app.use(`/${PATH_ADMIN}/slips`, slipRoutes);
};

module.exports = routeAdmin;