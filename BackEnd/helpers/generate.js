const crypto = require('crypto');

module.exports.generateRandomString = (length = 30) => {
  return crypto.randomBytes(length).toString('hex');
};

module.exports.generateRandomNumber = (length = 6) => {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += crypto.randomInt(0, 10).toString();
  }
  return result;
};
