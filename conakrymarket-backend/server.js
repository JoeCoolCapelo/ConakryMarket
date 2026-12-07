// Temporaire : application vide, réécrite en Task 4.
require('dotenv').config();
const express = require('express');

const app = express();
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
