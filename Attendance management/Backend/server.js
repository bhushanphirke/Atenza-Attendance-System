const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const Student = require("./models/Student");
const Teacher = require("./models/Teacher");
const Attendance = require("./models/Attendance");
const User = require("./models/user");
const PDFDocument = require("pdfkit");
const https = require("https");
require("dotenv").config();
const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.log(err));


  const jwt = require("jsonwebtoken");
  const bcrypt = require("bcrypt");

app.post("/login", async (req, res) => {
  try {
    const name = req.body.name.trim().toLowerCase();
    const password = req.body.password;

    const user = await User.findOne({ name });

    
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    
    const match = await bcrypt.compare(password, user.password);


    if (!match) {
      return res.status(400).json({ message: "Wrong password" });
    }

  
    const token = jwt.sign(
      { name: user.name, role: user.role.toLowerCase(),subject: user.subject },
      "SECRET_KEY"
    );

    res.json({ token, role: user.role.toLowerCase() });

  } catch (err) {
    console.log("LOGIN ERROR:", err);
    res.status(500).json({ message: "Server Error" });
  }
});

function auth(req, res, next) {
  const token = req.headers.authorization;

  if (!token) return res.status(401).send("No token");

  try {
    const decoded = jwt.verify(token, "SECRET_KEY");
    req.user = decoded;
    next();
  } catch {
    res.status(401).send("Invalid token");
  }
}

function allow(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).send("Access Denied");
    }
    next();
  };
}


app.get("/", (req, res) => {
  res.send("Backend Running");
});

app.post("/add-student", auth, allow("admin"),async (req, res) => {
  const student = new Student(req.body);
  await student.save();
  res.send("Student Added");
});


app.get("/students", auth, allow("admin","teacher"), async (req, res) => {
  const data = await Student.find();
  res.json(data);
});
app.delete("/delete-student/:id",auth, allow("admin"), async (req, res) => {
  try {
    await Student.findByIdAndDelete(req.params.id);
    res.send("Student Deleted");
  } catch (err) {
    res.status(500).send(err);
  }
});




app.post("/add-teacher", auth, allow("admin"), async (req, res) => {
  try {
    const { name, password,subject } = req.body;

    if (!name || !password) {
      return res.status(400).send("All fields required");
    }


    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name: name.trim().toLowerCase(),
      password: hashedPassword,
      subject:subject,
    });

    await newUser.save();

    res.send("Teacher Added");

  } catch (err) {
    console.log(err);
    res.status(500).send(err.message);
  }
});


app.get("/teachers", auth, allow("admin"), async (req, res) => {
  try {
    const teachers = await User.find({ role: "teacher" }); // 🔥 filter

    res.json(teachers);

  } catch (err) {
    console.log(err);
    res.status(500).send("Server error");
  }
});


app.delete("/delete-teacher/:id",auth, allow("admin"),async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.send("Teacher Deleted");
  } catch (err) {
    res.status(500).send(err);
  }
});



app.post("/attendance",auth, allow("teacher"), async (req, res) => {
  try {
    const records = req.body; 

    await Attendance.insertMany(records);

    res.send("Attendance Saved");
  } catch (err) {
    res.status(500).send(err);
  }
});


app.get("/attendance",auth, allow("admin"), async (req, res) => {
  try {
    const data = await Attendance.find();
    res.json(data);
  } catch (err) {
    res.status(500).send(err);
  }
});


app.get("/attendance/:date", auth, allow("teacher"), async (req, res) => {
  try {
    const data = await Attendance.find({
      date: req.params.date,
      subject: req.user.subject 
    });

    res.json(data);

  } catch (err) {
    res.status(500).send(err);
  }
});


app.post("/add-user", async (req, res) => {
  const { name, password, role } = req.body;

  const hashed = await bcrypt.hash(password, 10);

  await User.create({
    name,
    password: hashed,
    role
  });

  res.send("User Created");
});

app.get("/my-attendance", auth, async (req, res) => {
  try {
    const name = req.user.name.toLowerCase();

    const data = await Attendance.find({
      name: name
    });

    let present = 0;

    data.forEach(d => {
      if (d.status === "Present") present++;
    });

    const total = data.length;
    const percent = total ? ((present / total) * 100).toFixed(1) : 0;

    res.json({
      total,
      present,
      absent: total - present,
      percentage: percent
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post("/send-mail-absent", auth, allow("teacher"), async (req, res) => {
  try {
    const { date } = req.body;

    const absentRecords = await Attendance.find({
      date,
      status: "Absent",
      subject: req.user.subject 
    });

    if (absentRecords.length === 0) {
      return res.json({ message: "No absent students" });
    }

    let count = 0;

    for (let record of absentRecords) {
      const student = await Student.findOne({ roll: record.roll });

      if (!student || !student.email) continue;

      await fetch("http://localhost:7071/api/sendMail", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: student.email,
          name: student.name,
          message: `You were absent on ${date} for ${record.subject}`
        })
      });

      count++;
    }

    res.json({
      message: `Mail sent to ${count} absent students`
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Error sending mail" });
  }
});

app.get("/download-report", auth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).send("Start and End date required");
    }

    // 🎯 FILTER
    const filter = {
      date: { $gte: startDate, $lte: endDate }
    };

    if (req.user.role === "teacher") {
      filter.subject = req.user.subject;
    }

    const records = await Attendance.find(filter);

    if (records.length === 0) {
      return res.status(404).send("No data found");
    }

    // 🎯 GROUP DATA (student + subject)
    let report = {};

    records.forEach(r => {
      const key = r.roll + "_" + r.subject;

      if (!report[key]) {
        report[key] = {
          name: r.name,
          roll: r.roll,
          subject: r.subject,
          present: 0,
          absent: 0
        };
      }

      if (r.status === "Present") report[key].present++;
      else report[key].absent++;
    });

    // 🎯 LIMIT DATA FOR CHART (top 10)
    const limited = Object.values(report).slice(0, 10);

    const labels = [];
    const presentData = [];
    const absentData = [];

    limited.forEach(s => {
      labels.push(s.name);
      presentData.push(s.present);
      absentData.push(s.absent);
    });

    // 📊 BAR CHART
    const chartUrl = `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify({
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Present',
            data: presentData,
            backgroundColor: 'green'
          },
          {
            label: 'Absent',
            data: absentData,
            backgroundColor: 'red'
          }
        ]
      },
      options: {
        plugins: {
          title: {
            display: true,
            text: 'Student-wise Attendance'
          }
        }
      }
    }))}`;

    const chartImage = await getImageBuffer(chartUrl);

    // 📄 CREATE PDF
    const doc = new PDFDocument({ margin: 30 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=Atenza_Report.pdf");

    doc.pipe(res);

    // =========================
    // 🔥 PAGE 1 → TITLE + TABLE
    // =========================

    doc.fontSize(18).text("Atenza Attendance Report", { align: "center" });
    doc.moveDown();

    doc.fontSize(12).text(`From: ${startDate}   To: ${endDate}`);

    if (req.user.role === "teacher") {
      doc.text(`Subject: ${req.user.subject}`);
    }

    doc.moveDown(2);

    const tableTop = 120;

    const colX = {
      name: 50,
      roll: 140,
      subject: 200,
      present: 300,
      absent: 380,
      percent: 460
    };

    // HEADER
    doc.text("Name", colX.name, tableTop);
    doc.text("Roll", colX.roll, tableTop);
    doc.text("Subject", colX.subject, tableTop);
    doc.text("Present", colX.present, tableTop);
    doc.text("Absent", colX.absent, tableTop);
    doc.text("%", colX.percent, tableTop);

    doc.moveTo(50, tableTop + 15)
       .lineTo(550, tableTop + 15)
       .stroke();

    let y = tableTop + 25;

    // ROWS
    Object.values(report).forEach(s => {
      const total = s.present + s.absent;
      const percent = total ? ((s.present / total) * 100).toFixed(1) : 0;

      if (percent < 75) {
        doc.fillColor("red");
      } else {
        doc.fillColor("black");
      }

      doc.text(s.name, colX.name, y);
      doc.text(s.roll, colX.roll, y);
      doc.text(s.subject, colX.subject, y);
      doc.text(s.present.toString(), colX.present, y);
      doc.text(s.absent.toString(), colX.absent, y);
      doc.text(percent + "%", colX.percent, y);

      y += 20;

      if (y > 700) {
        doc.addPage();
        y = 50;
      }
    });

    // =========================
    // 🔥 PAGE 2 → BAR CHART
    // =========================

    doc.addPage();

    doc.fillColor("black");

    doc.fontSize(16).text("Attendance Chart", { align: "center" });
    doc.moveDown();

    doc.image(chartImage, {
      fit: [500, 300],
      align: "center"
    });

    doc.end();

  } catch (err) {
    console.log(err);
    res.status(500).send("Error generating PDF");
  }
});
function getImageBuffer(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      const data = [];
      res.on("data", chunk => data.push(chunk));
      res.on("end", () => resolve(Buffer.concat(data)));
      res.on("error", reject);
    });
  });
}


app.listen(PORT, () => {
  console.log("Server running on port 3000");
});
