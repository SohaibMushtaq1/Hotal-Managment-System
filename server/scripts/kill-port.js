#!/usr/bin/env node

/**
 * Script to kill process running on a specific port
 * Usage: node scripts/kill-port.js [port]
 * Default port: 5000
 */

const { exec } = require('child_process');
const port = process.argv[2] || 5000;

console.log(`🔍 Checking for process on port ${port}...`);

exec(`lsof -ti:${port}`, (error, stdout, stderr) => {
  if (error) {
    console.log(`✅ No process found on port ${port}`);
    process.exit(0);
  }

  const pid = stdout.trim();
  if (!pid) {
    console.log(`✅ No process found on port ${port}`);
    process.exit(0);
  }

  console.log(`⚠️  Found process ${pid} on port ${port}`);
  console.log(`🔪 Killing process ${pid}...`);

  exec(`kill -9 ${pid}`, (killError) => {
    if (killError) {
      console.error(`❌ Failed to kill process: ${killError.message}`);
      process.exit(1);
    }
    console.log(`✅ Successfully killed process ${pid}`);
    console.log(`✅ Port ${port} is now free`);
    process.exit(0);
  });
});
