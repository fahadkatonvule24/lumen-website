require("dotenv").config();

const fs = require("fs");
const path = require("path");
const pool = require("../db");

async function init() {
  const schemaPath = path.join(__dirname, "..", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");

  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log("Database schema applied.");
  } finally {
    client.release();
  }
}

init()
  .catch((error) => {
    console.error("Failed to initialize database:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
