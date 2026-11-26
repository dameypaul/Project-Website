// Renders the overview lists, the schedule table and the grades table from data.js.
(function () {
  var P = window.Portal;
  var D = P.data;
  var el = P.el;

  var byCode = {};
  D.courses.forEach(function (c) { byCode[c.code] = c; });

  function grade(n) { return n == null ? "–" : n.toFixed(2); }

  P.$("term").textContent = D.term;
  var today = new Date().getDay();

  // Today's classes
  P.$("today-title").textContent = "Today, " + D.days[today];
  var todayBox = P.$("today");
  var todays = D.schedule.filter(function (s) { return s.day === today; });
  if (!todays.length) {
    todayBox.appendChild(el("p", "empty", "No classes today."));
  } else {
    todays.forEach(function (s) {
      var row = el("div", "row");
      var left = el("div");
      left.appendChild(el("div", null, byCode[s.code].name));
      left.appendChild(el("div", "muted", s.code + " · " + s.room));
      row.appendChild(left);
      row.appendChild(el("span", "time", s.time));
      todayBox.appendChild(row);
    });
  }

  // Notices
  var noticeBox = P.$("notices");
  D.notices.forEach(function (n) {
    var row = el("div", "row");
    row.appendChild(el("div", null, n.text));
    row.appendChild(el("span", "time", n.date));
    noticeBox.appendChild(row);
  });

  // Weekly schedule
  var sched = P.$("sched");
  D.schedule.forEach(function (s) {
    var tr = el("tr", s.day === today ? "today" : "");
    [D.days[s.day], s.time, byCode[s.code].name, s.room].forEach(function (t) {
      tr.appendChild(el("td", null, t));
    });
    sched.appendChild(tr);
  });

  // Grades and weighted average (finals only, weighted by units)
  var rows = P.$("grade-rows");
  var points = 0, graded = 0, totalUnits = 0;
  D.courses.forEach(function (c) {
    totalUnits += c.units;
    var tr = el("tr");
    tr.appendChild(el("td", null, c.name));
    tr.appendChild(el("td", "num", String(c.units)));
    tr.appendChild(el("td", "num", grade(c.mid)));
    tr.appendChild(el("td", "num", grade(c.fin)));
    var status = el("td");
    if (c.fin == null) {
      status.appendChild(el("span", "pill warn", "Pending"));
    } else {
      status.appendChild(el("span", "pill", c.fin <= 3 ? "Passed" : "Failed"));
      points += c.fin * c.units;
      graded += c.units;
    }
    tr.appendChild(status);
    rows.appendChild(tr);
  });
  P.$("units").textContent = String(totalUnits);
  P.$("gwa").textContent = graded ? (points / graded).toFixed(2) : "–";
})();
