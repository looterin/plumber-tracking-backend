const express = require("express");
const cors = require("cors");

const app = express();
const port = process.env.PORT || 4000;

// In-memory storage: jobId -> { lat, lng, updatedAt }
const jobLocations = new Map();

app.use(
  cors({
    origin: "*", // later lock this to your Framer domain
  })
);
app.use(express.json());

// Simple health check
app.get("/", (req, res) => {
  res.json({ ok: true, service: "plumber-tracking-backend" });
});

// Driver sends GPS
app.post("/api/update-location", (req, res) => {
  const { jobId, lat, lng } = req.body || {};

  if (!jobId || typeof lat !== "number" || typeof lng !== "number") {
    return res.status(400).json({ error: "jobId, lat, lng are required" });
  }

  const updatedAt = new Date().toISOString();

  jobLocations.set(jobId, { lat, lng, updatedAt });

  console.log("Updated location:", jobId, lat, lng, updatedAt);

  res.json({ ok: true, jobId, lat, lng, updatedAt });
});

// Customer gets latest GPS
app.get("/api/location", (req, res) => {
  const { jobId } = req.query;
  if (!jobId) {
    return res.status(400).json({ error: "jobId is required" });
  }

  const data = jobLocations.get(jobId);
  if (!data) {
    return res.status(404).json({ error: "No location yet for this jobId" });
  }

  res.json(data);
});

app.listen(port, () => {
  console.log(`Plumber tracking backend running on port ${port}`);
});
