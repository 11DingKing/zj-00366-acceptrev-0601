const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const db = require("./db");
const { initDatabase, migrateRectificationTasks } = require("./init");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

const dataDir = path.join(__dirname, "../data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

initDatabase();
migrateRectificationTasks();

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const buildingsRouter = require("./routes/buildings");
const reviewRouter = require("./routes/review");
const statsRouter = require("./routes/statistics");
const settingsRouter = require("./routes/settings");
const rectificationRouter = require("./routes/rectification");

app.use("/api/buildings", buildingsRouter);
app.use("/api/review", reviewRouter);
app.use("/api/statistics", statsRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/rectification", rectificationRouter);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || "服务器内部错误" });
});

app.use((req, res) => {
  res.status(404).json({ error: "接口不存在" });
});

app.listen(PORT, () => {
  console.log(`竣工验收复核系统后端服务已启动: http://localhost:${PORT}`);
});
