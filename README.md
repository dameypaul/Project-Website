# St. Peregrine Institute Student Portal

Login system + Student Portal combined into one project, using one green theme.

```
SPI_Student_Portal/
├── index.html              Login page (create account, forgot password)
├── portal.html             Student portal (Overview, Schedule, Grades) - opens after login
├── assets/
│   ├── css/
│   │   ├── theme.css       Shared colors and fonts (change the look in ONE place)
│   │   ├── login.css       Login page styles
│   │   └── portal.css      Portal styles
│   ├── img/SPI_Logo.png
│   └── js/
│       ├── login/          validation.js, modals.js, auth.js, main.js
│       └── portal/         core.js, data.js, profile.js, views.js, router.js, auth.js
├── assets/map/             Campus Navigator (Leaflet map, shown in the portal's "Campus Map" tab)
├── backend/                PHP endpoints: login, register, forgot, guest, logout, session, helpers, db
└── database/schema.sql     MySQL tables (users, password_resets)
```

## Run it
1. Import the database:  `mysql -u root -p < database/schema.sql`
2. Edit the DB settings in `backend/db.php` (or set DB_HOST, DB_NAME, DB_USER, DB_PASS).
3. Serve the folder with PHP:  `php -S localhost:8000`  then open http://localhost:8000
4. Create an account, log in, and you land on the portal.

The portal is protected: if you are not logged in, `portal.html` sends you back to `index.html`.
The "Campus Map" tab loads `assets/map/index.html`. Edit `assets/map/script.js` (CAMPUS, METERS_PER_PX, ROOM_NAMES) to line it up with real GPS and name the rooms. It needs internet for the Leaflet CDN.
Portal subjects, schedule and grades are sample data in `assets/js/portal/data.js`.
