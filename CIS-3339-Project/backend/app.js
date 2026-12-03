const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');
const cors = require('cors');
const createCorsOptions = require('./config/cors');
const errorHandler = require('./middleware/errorHandler');
const { HttpError } = errorHandler;
require('dotenv').config();

function createApp({ connection = mongoose.connection, requestLogging = true } = {}) {
  const app = express();
  app.use(cors(createCorsOptions()));
  mongoose.set('strictQuery', false);
  app.use(express.json());
  if (requestLogging) app.use(morgan('dev'));

  // Public operational check; importing the app does not connect to a database.
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', db: connection.readyState === 1 ? 'connected' : 'disconnected' });
  });
  app.use('/clients', require('./routes/clients'));
  app.use('/events', require('./routes/events'));
  app.use('/org', require('./routes/org'));
  app.use('/services', require('./routes/services'));
  app.use('/users', require('./routes/users'));

  app.use((req, res, next) => next(new HttpError(404, 'Route not found')));
  app.use(errorHandler);
  return app;
}

function start() {
  if (!process.env.MONGO_URL) {
    console.error('MONGO_URL is required to start the backend.');
    process.exitCode = 1;
    return null;
  }
  const app = createApp();
  const port = process.env.PORT || 3000;
  const server = app.listen(port, () => console.log('Server listening on port ' + port));
  mongoose.connect(process.env.MONGO_URL)
    .then(() => console.log('Database connection established.'))
    .catch(() => console.error('Database connection unavailable.'));
  return server;
}

if (require.main === module) start();
module.exports = { createApp, start };
