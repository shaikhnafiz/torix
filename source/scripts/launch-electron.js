const { spawn } = require('child_process');
const electron = require('electron');

// Explicitly delete ELECTRON_RUN_AS_NODE so Electron runs in full Chromium/GUI mode
delete process.env.ELECTRON_RUN_AS_NODE;

const args = ['.', ...process.argv.slice(2)];

const child = spawn(electron, args, {
  stdio: 'inherit',
  windowsHide: false,
  env: process.env,
});

child.on('close', (code, signal) => {
  if (code === null && signal) {
    process.exit(1);
  }
  process.exit(code || 0);
});

const handleSignal = (sig) => {
  process.on(sig, () => {
    if (!child.killed) {
      child.kill(sig);
    }
  });
};

handleSignal('SIGINT');
handleSignal('SIGTERM');
