const mongoose = require('mongoose');

// Guarda o último número usado de cada sequência (ex.: _id "ordem" -> seq 12)
module.exports = mongoose.model('Contador', new mongoose.Schema({
  _id: String,
  seq: { type: Number, default: 0 }
}));