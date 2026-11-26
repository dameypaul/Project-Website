// Sample data. Replace with your own subjects, rooms, grades and notices.
// Grades use the Philippine scale: 1.00 is highest, 3.00 is the passing mark.
(function () {
  window.Portal.data = {
    term: "First Semester, A.Y. 2026–2027",
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],

    courses: [
      { code: "IT 301", name: "Web Systems and Technologies", units: 3, mid: 1.50, fin: 1.25 },
      { code: "IT 302", name: "Networking 2", units: 3, mid: 1.75, fin: 1.75 },
      { code: "IT 303", name: "Information Assurance and Security", units: 3, mid: 2.00, fin: 1.75 },
      { code: "IT 304", name: "Systems Integration and Architecture", units: 3, mid: 1.75, fin: null },
      { code: "IT 305", name: "Capstone Project 1", units: 3, mid: 1.50, fin: null },
      { code: "GE 310", name: "Ethics", units: 3, mid: 1.25, fin: 1.50 }
    ],

    // day: 1 = Monday ... 6 = Saturday
    schedule: [
      { day: 1, time: "8:00–11:00 AM", code: "IT 301", room: "Lab 2" },
      { day: 1, time: "1:00–4:00 PM", code: "IT 302", room: "Lab 1" },
      { day: 2, time: "9:00–12:00 NN", code: "IT 303", room: "Room 304" },
      { day: 3, time: "8:00–11:00 AM", code: "IT 304", room: "Room 210" },
      { day: 3, time: "1:00–4:00 PM", code: "GE 310", room: "Room 105" },
      { day: 4, time: "9:00–12:00 NN", code: "IT 305", room: "Lab 2" },
      { day: 5, time: "8:00–11:00 AM", code: "IT 302", room: "Lab 1" }
    ],

    notices: [
      { text: "Enrollment for next semester opens in December", date: "Dec 1" },
      { text: "Submit clearance forms to the registrar", date: "Dec 12" },
      { text: "Final examinations begin", date: "Dec 15" }
    ]
  };
})();
