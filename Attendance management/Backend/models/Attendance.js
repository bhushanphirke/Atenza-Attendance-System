const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema({
  name: String,
  roll: String,
  status: String,
  date: String,
  subject:String
});

module.exports = mongoose.model("Attendance", attendanceSchema);