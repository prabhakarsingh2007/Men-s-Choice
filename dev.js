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
const mode = process.argv[2];
const startBackend = !mode || mode === 'backend';
const startFrontend = !mode || mode === 'frontend';

console.log('--------------------------------------------------');
console.log('🚀 Starting Backend & Frontend...');
if (startBackend) console.log(`🐍 Python:   ${pythonCmd}`);
if (startFrontend) console.log(`⚡ Frontend: ${npmCmd} run dev`);
console.log('--------------------------------------------------\n');

// 1. Start Backend (Django) without shell:true so paths containing spaces (e.g. "Men's Choice") work on Windows
const backendPort = process.env.BACKEND_PORT || process.env.PORT || '8000';
const backend = startBackend
  ? spawn(pythonCmd, ['manage.py', 'runserver', backendPort], {
      cwd: path.join(__dirname, 'backend'),
      stdio: 'inherit',
      shell: false
    })
  : null;

// 2. Start Frontend (Vite)
const frontend = startFrontend
  ? spawn(npmCmd, ['run', 'dev'], {
      cwd: path.join(__dirname, 'frontend'),
      stdio: 'inherit',
      shell: process.platform === 'win32'
    })
  : null;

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

if (backend) {
  backend.on('error', (err) => {
    console.error('❌ Failed to start Backend:', err.message);
  });
}

if (frontend) {
  frontend.on('error', (err) => {
    console.error('❌ Failed to start Frontend:', err.message);
  });
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);
