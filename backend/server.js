const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const https = require("https");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const IMAGE_FOLDER = path.join(__dirname, "../public/images");

if (!fs.existsSync(IMAGE_FOLDER)) {
  fs.mkdirSync(IMAGE_FOLDER, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, IMAGE_FOLDER);
  },
  filename: function (req, file, cb) {
    const uniqueName =
      Date.now() + "-" + file.originalname.replace(/\s+/g, "-");

    cb(null, uniqueName);
  }
});

const upload = multer({ storage: storage });

function submitToGoogleForm(formData) {
  return new Promise((resolve, reject) => {
    const postData = formData.toString();

    const options = {
      hostname: "docs.google.com",
      path: "/forms/d/e/1FAIpQLSesNGwzIPC276eASo3j4hJScdXeNdl4gA5QayOYbAVXP6yoIw/formResponse",
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let data = "";

      res.on("data", (chunk) => {
        data += chunk;
      });

      res.on("end", () => {
        resolve({
          statusCode: res.statusCode,
          data
        });
      });
    });

    req.on("error", (error) => {
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

app.get("/", (req, res) => {
  res.send("Backend is running");
});

app.post("/upload-product", upload.single("image"), (req, res) => {
  try {
    console.log("Body:", req.body);
    console.log("File:", req.file);

    const { id, name, price, status, description } = req.body;

    if (!id || !name || !price || !req.file) {
      return res.status(400).json({
        message: "Id, name, price and image are required"
      });
    }

    const imagePath = `/images/${req.file.filename}`;

    const formData = new URLSearchParams();

    formData.append("entry.1462740350", id);
    formData.append("entry.1930662894", name);
    formData.append("entry.1098020457", price);
    formData.append("entry.1557012502", imagePath);
    formData.append("entry.58344744", status || "active");
    formData.append("entry.553759009", description || "");

    // Frontend ko turant success response
    res.json({
      message: "Product added successfully",
      imagePath: imagePath
    });

    // Google Form background me submit
    submitToGoogleForm(formData)
      .then((googleResponse) => {
        console.log("Google Form status:", googleResponse.statusCode);
      })
      .catch((error) => {
        console.log("Google Form background error:", error.message);
      });

  } catch (error) {
    console.log("Upload product error:", error);

    res.status(500).json({
      message: error.message || "Error adding product"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Server running on http://127.0.0.1:${PORT}`);
});