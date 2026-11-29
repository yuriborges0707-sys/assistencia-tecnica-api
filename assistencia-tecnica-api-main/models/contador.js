const mongoose = require('mongoose');

module.exports = mongoose.model('Contador', new mongoose.Schema({
  _id: String,
  seq: { type: Number, default: 0 }
}));
