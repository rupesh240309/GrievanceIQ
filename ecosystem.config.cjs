module.exports = {
  apps: [
    {
      name: 'grievanceiq',
      cwd: './backend',
      script: 'python3',
      args: '-m uvicorn main:app --host 0.0.0.0 --port 3000',
      env: { NODE_ENV: 'production', PORT: 3000 },
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '700M',
    },
  ],
}
