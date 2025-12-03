const express = require("express");
const cors = require("cors");

const app = express();
const port = process.env.PORT || 4000;

// In-memory storage
// jobId -> { jobId, issueType, lat, lng, status, createdAt, assignedDriverId }
const jobs = new Map();

// jobId -> { lat, lng, updatedAt }
const jobLocations = new Map();

app.use(
  cors({
    origin: "*", // later lock to your domain
  })
);
app.use(express.json());

// Helper to generate simple job IDs like JOB0001, JOB0002, ...
let nextJobNumber = 1;
function generateJobId() {
  const num = String(nextJobNumber++).padStart(4, "0");
  return "JOB" + num;
}

// Health check
app.get("/", (req, res) => {
  res.json({ ok: true, service: "plumber-tracking-backend" });
});

//
// STEP 2: CREATE JOB (customer side)
//
app.post("/api/create-job", (req, res) => {
  const { issueType, lat, lng } = req.body || {};

  if (!issueType) {
    return res.status(400).json({ error: "issueType is required" });
  }
  if (typeof lat !== "number" || typeof lng !== "number") {
    return res
      .status(400)
      .json({ error: "lat and lng (numbers) are required" });
  }

  const jobId = generateJobId();
  const createdAt = new Date().toISOString();

  const job = {
    jobId,
    issueType,
    lat,
    lng,
    status: "pending", // later: pending -> assigned -> en_route -> completed
    createdAt,
    assignedDriverId: null,
  };

  jobs.set(jobId, job);

  console.log("Created job:", job);

  // respond with jobId so frontend can redirect to track page
  res.json({ jobId, job });
});

// OPTIONAL: debug route to see all jobs (for you only, not customer-facing)
app.get("/api/jobs", (req, res) => {
  res.json({ jobs: Array.from(jobs.values()) });
});

//
// Existing driver location update
//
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

// Existing customer GET latest location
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
