/**
 * Desi Chai Piyakkad — Optional Local Dev Info Server
 *
 * All product, order, and contact data is stored directly in Google Sheets
 * via google-apps-script/Code.gs (no JSON files are created or stored here).
 */

const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    ok: true,
    storage: "Google Sheets (google-apps-script/Code.gs)",
    message: "JSON file storage is disabled. Configure REACT_APP_SHEET_API_URL to connect to Google Sheets."
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT} (Google Sheets mode, no JSON storage)`);
});
