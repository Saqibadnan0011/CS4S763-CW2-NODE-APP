const express = require("express");
const session = require("express-session");
const path = require("path");

const productRoutes = require("./routes/productRoutes");

const app = express();
const PORT = 3000;

// Set EJS as template engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Middleware for form data and JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Static files from public folder
app.use(express.static(path.join(__dirname, "public")));

// Session setup
app.use(
  session({
    secret: "cs4s763_node_app_secret",
    resave: false,
    saveUninitialized: false,
  })
);

// Routes
app.use("/", productRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});