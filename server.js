const express = require("express");
const cors = require("cors");

const app = express();
const port = process.env.PORT || 4000;

// =============== IN-MEMORY STORAGE ===============
// jobId -> { jobId, issueType, lat, lng, status, createdAt, assignedDriverId }
const jobs = new Map();

// jobId -> { lat, lng, updatedAt }
const jobLocations = new Map();

// simple auto-increment job ids
let nextJobNumber = 1;
function generateJobId() {
  const num = String(nextJobNumber++).padStart(4, "0");
  return "JOB" + num;
}

app.use(
  cors({
    origin: "*", // later lock this to your domain
  })
);
app.use(express.json());

// =============== HEALTH CHECK ===============
app.get("/", (req, res) => {
  res.json({ ok: true, service: "plumber-tracking-backend" });
});

// =============== STEP 1 & 2: CREATE EMERGENCY JOB ===============
// Customer calls this from request.html
app.post("/api/create-job", (req, res) => {
  const { issueType, lat, lng } = req.body || {};

  if (!issueType) {
    return res.status(400).json({ error: "issueType is required" });
  }
  if (typeof lat !== "number" || typeof lng !== "number") {
    return res.status(400).json({ error: "lat and lng (numbers) are required" });
  }

  const jobId = generateJobId();
  const createdAt = new Date().toISOString();

  const job = {
    jobId,
    issueType,
    lat,
    lng,
    status: "pending", // pending -> assigned -> en_route/completed (later)
    createdAt,
    assignedDriverId: null,
  };

  jobs.set(jobId, job);
  console.log("Created job:", job);

  res.json({ jobId, job });
});

// Optional debug: see all jobs
app.get("/api/jobs", (req, res) => {
  res.json({ jobs: Array.from(jobs.values()) });
});

// =============== DRIVER BOARD: GET JOBS ===============
// For now, assume SINGLE driver with id "driver-1"
const DRIVER_ID = "driver-1";

// Driver board polls this endpoint
app.get("/api/driver-jobs", (req, res) => {
  const allJobs = Array.from(jobs.values());

  const activeJob =
    allJobs.find(
      (j) => j.status === "assigned" && j.assignedDriverId === DRIVER_ID
    ) || null;

  const pendingJobs = allJobs.filter((j) => j.status === "pending");

  res.json({ pendingJobs, activeJob });
});

// =============== DRIVER ACCEPT JOB ===============
// Called when driver hits "Accept" on driver-board.html
app.post("/api/accept-job", (req, res) => {
  const { jobId } = req.body || {};
  if (!jobId) {
    return res.status(400).json({ error: "jobId is required" });
  }

  const job = jobs.get(jobId);
  if (!job) {
    return res.status(404).json({ error: "Job not found" });
  }

  if (job.status !== "pending") {
    return res
      .status(400)
      .json({ error: `Job is not pending (current: ${job.status})` });
  }

  // Assign to our single driver
  job.status = "assigned";
  job.assignedDriverId = DRIVER_ID;
  jobs.set(jobId, job);

  console.log(`Job ${jobId} accepted by ${DRIVER_ID}`);

  res.json({ ok: true, job });
});

// =============== DRIVER LOCATION UPDATE (EXISTING) ===============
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

// =============== CUSTOMER POLL LOCATION (EXISTING) ===============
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

// =============== START SERVER ===============
app.listen(port, () => {
  console.log(`Plumber tracking backend running on port ${port}`);
});
