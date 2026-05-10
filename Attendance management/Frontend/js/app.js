
const BASE_URL = "http://localhost:3000";
const path = window.location.pathname;
const token = localStorage.getItem("token");

if (path.includes("index.html") || path === "/") {

  const form = document.getElementById("loginForm");

  if (form) {
    form.addEventListener("submit", async function(e) {
      e.preventDefault();

      const name = document.getElementById("name").value;
      const password=document.getElementById("password").value

      const res = await fetch(BASE_URL + "/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name, password })
      });

      const data = await res.json();

      localStorage.setItem("token", data.token);
      localStorage.setItem("name", name);
      localStorage.setItem("role", data.role);

      if (data.role === "admin") {
        window.location.href = "admin/dashboard.html";
      }
      if(data.role==="teacher"){
        window.location.href = "teacher/attendance.html";
      }
      
    });
  }
}


if (path.includes("admin")) {

  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

   if (!token || role !== "admin") {
  window.location.href = "../index.html";
   }

  const name = localStorage.getItem("name");
  const welcome = document.getElementById("welcome");
  if (welcome) {
    welcome.innerText = "Welcome Admin " + name;
  }

  const list = document.getElementById("studentList");
  const tList = document.getElementById("teacherList");
  const student1=document.getElementById("studentCount")
   const teacher1=document.getElementById("teacherCount")
  let student=0
  let teacher=0

  

  async function loadStudents() {
    const res = await fetch(BASE_URL + "/students",{
      headers: {
      Authorization: localStorage.getItem("token")
     }
    });
    const students = await res.json();

    if (!list) return;

    list.innerHTML = "";

    students.forEach((s) => {
      list.innerHTML += `
        <div class="item">
          ${s.name} (Roll: ${s.roll})
          <button class="delete" onclick="deleteStudent('${s._id}')">X</button>
        </div>
      `;
    });

    student1.innerText=`${student}`
  }

window.addStudent = async function() {
    const name = document.getElementById("sname").value;
    const roll = document.getElementById("sroll").value;
    const email = document.getElementById("semail").value;


    if (!name || !roll) return alert("Fill all fields");

    await fetch(BASE_URL + "/add-student", {
      method: "POST",
      headers: { "Content-Type": "application/json"              ,
                  Authorization: localStorage.getItem("token")
       },
      body: JSON.stringify({ name, roll,email})
    });
    student=student+1
    loadStudents();

    document.getElementById("sname").value = "";
    document.getElementById("sroll").value = "";
    document.getElementById("semail").value="";
  };

  window.deleteStudent = async function (id) {
    await fetch(BASE_URL + "/delete-student/" + id, {
      method: "DELETE",
      headers: {
       Authorization: localStorage.getItem("token")
    }
    });
    student=student-1
    loadStudents();
  };

 

  async function loadTeachers() {
    const res = await fetch(BASE_URL + "/teachers",{
      headers: {
       Authorization: localStorage.getItem("token")
     }
    });
    const teachers = await res.json();

    if (!tList) return;

    tList.innerHTML = "";

    teachers.forEach((t) => {
      tList.innerHTML += `
        <div class="item">
          ${t.name} (${t.subject})
          <button class="delete" onclick="deleteTeacher('${t._id}')">X</button>
        </div>
      `;
    });

    teacher1.innerText=`${teacher}`  }

  window.addTeacher = async function () {
    const name = document.getElementById("tname").value;
    const subject = document.getElementById("tsubject").value;
    const password = document.getElementById("tpassword").value;

    if (!name || !subject) return alert("Fill all fields");

     const  res =await fetch(BASE_URL + "/add-teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json",
                 Authorization: localStorage.getItem("token")
       },
      body: JSON.stringify({ name, password ,subject})
    });
    teacher=teacher+1
    const data = await res.json().catch(() => ({}));
    
    if (!res.ok) {
         alert(data.message); 
       } else {
         alert("Teacher Added Successfully");
      }
    loadTeachers();

    document.getElementById("tname").value = "";
    document.getElementById("tsubject").value = "";
  };

  window.deleteTeacher = async function (id) {
    await fetch(BASE_URL + "/delete-teacher/" + id, {
      method: "DELETE",
      headers:{
         Authorization: localStorage.getItem("token")
      }
    });
    teacher=teacher-1
    loadTeachers();
  };

  
  loadStudents();
  loadTeachers();
}


if (path.includes("teacher") && path.includes("attendance")) {

  const token = localStorage.getItem("token");
const role = localStorage.getItem("role");

    if (!token || role !== "teacher") {
    window.location.href = "../index.html";
   }
  

  const name = localStorage.getItem("name");
  const welcome = document.getElementById("welcome");
  if (welcome) {
    welcome.innerText = "Welcome Teacher " + name;
  }

  const list = document.getElementById("studentList");

  async function loadStudents() {
    const res = await fetch(BASE_URL + "/students",{
      headers: {
       Authorization: localStorage.getItem("token")
     }
    });
    const students = await res.json();

    if (!list) return;

    list.innerHTML = "";

    students.forEach((s, index) => {
      list.innerHTML += `
        <div class="student">
          ${s.name} (Roll: ${s.roll})
          <select id="status-${index}">
            <option value="Present">Present</option>
            <option value="Absent">Absent</option>
          </select>
        </div>
      `;
    });

    window.currentStudents = students;
  }

 
  const dateInput = document.getElementById("attendanceDate");
  if (dateInput) {
    dateInput.value = new Date().toISOString().split("T")[0];
  }

  window.submitAttendance = async function () {
    const subject = document.getElementById("subject").value;
    const selectedDate = document.getElementById("attendanceDate").value;
    if (!selectedDate) return alert("Select date");

    let records = [];

    window.currentStudents.forEach((s, index) => {
      const status = document.getElementById(`status-${index}`).value;

      records.push({
        name: s.name,
        roll: s.roll,
        status,
        date: selectedDate,
        subject:subject
      });
    });

    await fetch(BASE_URL + "/attendance", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
          Authorization: localStorage.getItem("token")
  
      },
      body: JSON.stringify(records)
    });

    alert("Attendance Saved ");
  };

  loadStudents();
}


if (path.includes("history")) {

  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

   if (!token || role !== "teacher") {
  window.location.href = "../index.html";
  }
  const name = localStorage.getItem("name");
  const welcome = document.getElementById("welcome");
  if (welcome) {
    welcome.innerText = "Attendance History - " + name;
  }

  const historyList = document.getElementById("historyList");
  const filterDate = document.getElementById("filterDate");
  const total1 = document.getElementById("totalCount");

  const present1 = document.getElementById("presentCount");
  const absent1 = document.getElementById("absentCount");

  const percent1 = document.getElementById("attendanceRate");

 

  async function showHistory(date) {

    const res = await fetch(BASE_URL + "/attendance/" + date,{
      headers: {
    Authorization: localStorage.getItem("token")
      }
    });
    const data = await res.json();

    if (!historyList) return;

    historyList.innerHTML = "";

    let presentCount = 0;

    data.forEach(a => {
      if (a.status === "Present") presentCount++;

      historyList.innerHTML += `
        <div class="record">
          ${a.name} (Roll: ${a.roll})
          <span class="${a.status === "Present" ? "present" : "absent"}">
            ${a.status}
          </span>
        </div>
      `;
    });

    const total = data.length;
    const percent = total ? ((presentCount / total) * 100).toFixed(1) : 0;

    if (total1) {
      total1.innerText = `${total}`;
    }
    if(present1){
      present1.innerText=`${presentCount}`
    }
    if(absent1){
      absent1.innerText=`${total-presentCount}`
    }
    if(percent1){
      percent1.innerText=`${percent}%`
    }
  }

  if (filterDate) {
    filterDate.value = new Date().toISOString().split("T")[0];

    filterDate.addEventListener("change", () => {
      showHistory(filterDate.value);
    });

    showHistory(filterDate.value);
  }
}

const sendBtn = document.getElementById("sendMailBtn");

if (sendBtn) {
  sendBtn.addEventListener("click", sendMailToAbsent);
}

async function sendMailToAbsent() {
  const date = document.getElementById("filterDate").value;

  if (!date) {
    alert("Select date first");
    return;
  }

  // 🔥 confirmation (important)
  const confirmSend = confirm("Send mail to all absent students?");
  if (!confirmSend) return;

  try {
    const res = await fetch(BASE_URL + "/send-mail-absent", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: localStorage.getItem("token")
      },
      body: JSON.stringify({ date })
    });

    const data = await res.json();

    alert(data.message || "Mail sent");

  } catch (err) {
    console.log(err);
    alert("Error sending mail");
  }
}

async function downloadReport() {
  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;

  if (!startDate || !endDate) {
    alert("Select both dates");
    return;
  }

  if (startDate > endDate) {
    alert("Start date cannot be greater than end date");
    return;
  }

  try {
    const res = await fetch(
      `${BASE_URL}/download-report?startDate=${startDate}&endDate=${endDate}`,
      {
        headers: {
          Authorization: localStorage.getItem("token")
        }
      }
    );

    const blob = await res.blob();

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `Atenza_Report_${startDate}_to_${endDate}.pdf`;
    a.click();

  } catch (err) {
    console.log(err);
    alert("Download failed");
  }
}