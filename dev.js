const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Determine Python executable path (checks virtual environments first)
function getPythonCommand() {
  const candidates = [
    path.join(__dirname, 'backend', 'server', 'Scripts', 'python.exe'),
    path.join(__dirname, 'backend', 'venv', 'Scripts', 'python.exe'),
    path.join(__dirname, 'backend', '.venv', 'Scripts', 'python.exe'),
    path.join(__dirname, 'backend', 'server', 'bin', 'python'),
    path.join(__dirname, 'backend', 'venv', 'bin', 'python'),
    path.join(__dirname, 'backend', '.venv', 'bin', 'python')
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return process.platform === 'win32' ? 'python' : 'python3';
}

const pythonCmd = getPythonCommand();
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

console.log('--------------------------------------------------');
console.log('🚀 Starting Backend & Frontend...');
console.log(`🐍 Python:   ${pythonCmd}`);
console.log(`⚡ Frontend: ${npmCmd} run dev`);
console.log('--------------------------------------------------\n');

// 1. Start Backend (Django)
const backendPort = process.env.BACKEND_PORT || process.env.PORT || '8000';
const backend = spawn(pythonCmd, ['manage.py', 'runserver', backendPort], {
  cwd: path.join(__dirname, 'backend'),
  stdio: 'inherit',
  shell: true
});

// 2. Start Frontend (React + Vite)
const frontend = spawn(npmCmd, ['run', 'dev'], {
  cwd: path.join(__dirname, 'frontend'),
  stdio: 'inherit',
  shell: true
});

function cleanup() {
  try {
    if (backend && !backend.killed) {
      if (process.platform === 'win32' && backend.pid) {
        spawn('taskkill', ['/pid', backend.pid.toString(), '/f', '/t']);
      } else {
        backend.kill('SIGINT');
      }
    }
  } catch {}

  try {
    if (frontend && !frontend.killed) {
      if (process.platform === 'win32' && frontend.pid) {
        spawn('taskkill', ['/pid', frontend.pid.toString(), '/f', '/t']);
      } else {
        frontend.kill('SIGINT');
      }
    }
  } catch {}

  process.exit();
}

backend.on('error', (err) => {
  console.error('❌ Failed to start Backend:', err.message);
});

frontend.on('error', (err) => {
  console.error('❌ Failed to start Frontend:', err.message);
});

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);
