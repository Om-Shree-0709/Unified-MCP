#!/usr/bin/env node

import { execSync, spawn } from 'child_process'
import { createRequire } from 'module'
import inquirer from 'inquirer'
import chalk from 'chalk'
import ora from 'ora'
import open from 'open'
import fs from 'fs-extra'
import path from 'path'
import os from 'os'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PACKAGE_ROOT = path.join(__dirname, '..')
const TEMPLATE_DIR = path.join(PACKAGE_ROOT, 'template')
const INSTALL_DIR = path.join(os.homedir(), '.unified-mcp')
const BACKEND_DIR = path.join(INSTALL_DIR, 'backend')
const FRONTEND_DIR = path.join(INSTALL_DIR, 'frontend', 'dist')
const ENV_FILE = path.join(BACKEND_DIR, '.env')
const INSTALLED_FLAG = path.join(INSTALL_DIR, '.installed')

const BACKEND_PORT = 8000
const FRONTEND_PORT = 5173

// handle commands
const command = process.argv[2]

if (command === 'reset') {
  if (fs.existsSync(ENV_FILE)) {
    fs.removeSync(ENV_FILE)
    console.log(chalk.yellow('✓ API keys cleared. Run npx unified-mcp to re-enter them.'))
  } else {
    console.log(chalk.yellow('No API keys found to reset.'))
  }
  process.exit(0)
}

if (command === 'stop') {
  try {
    const isWindows = os.platform() === 'win32';
    if (isWindows) {
      execSync('taskkill /F /IM uvicorn.exe /T', { stdio: 'ignore' })
      execSync('taskkill /F /IM serve.exe /T', { stdio: 'ignore' })
    } else {
      execSync('pkill -f "uvicorn server:app"', { stdio: 'ignore' })
      execSync('pkill -f "serve"', { stdio: 'ignore' })
    }
    console.log(chalk.green('✓ Unified MCP stopped.'))
  } catch {
    console.log(chalk.yellow('No running processes found.'))
  }
  process.exit(0)
}

if (command === 'update') {
  console.log(chalk.blue('Updating unified-mcp...'))
  fs.removeSync(INSTALLED_FLAG)
  fs.removeSync(INSTALL_DIR)
  console.log(chalk.green('✓ Cache cleared. Restart with npx unified-mcp'))
  process.exit(0)
}

// main flow
async function main() {
  console.log(chalk.cyan('\n🤖 Unified MCP — Multi-Agent System\n'))

  // STEP A: check python
  let pythonCmd = 'python'
  try {
    execSync('python --version', { stdio: 'ignore' })
  } catch {
    try {
      execSync('python3 --version', { stdio: 'ignore' })
      pythonCmd = 'python3'
    } catch {
      console.log(chalk.red('✗ Python not found.'))
      console.log(chalk.yellow('Install Python 3.8+ from https://python.org'))
      process.exit(1)
    }
  }
  console.log(chalk.green('✓ Python found'))

  // STEP B: first time setup
  if (!fs.existsSync(INSTALLED_FLAG)) {
    const spinner = ora('Setting up unified-mcp for first time...').start()

    try {
      // create install dir
      fs.ensureDirSync(INSTALL_DIR)

      // copy backend
      fs.copySync(
        path.join(TEMPLATE_DIR, 'backend'),
        BACKEND_DIR,
        { overwrite: true }
      )

      // copy frontend
      fs.copySync(
        path.join(TEMPLATE_DIR, 'frontend', 'dist'),
        FRONTEND_DIR,
        { overwrite: true }
      )

      spinner.text = 'Installing Python dependencies...'

      // install python deps
      execSync(
        `${pythonCmd} -m pip install -r ${path.join(BACKEND_DIR, 'requirements.txt')} --quiet`,
        { stdio: 'pipe' }
      )

      // install serve for frontend
      execSync('npm install -g serve --quiet', { stdio: 'pipe', shell: true })

      // write installed flag
      fs.writeFileSync(INSTALLED_FLAG, new Date().toISOString())

      spinner.succeed('Setup complete')
    } catch (err) {
      spinner.fail('Setup failed')
      console.log(chalk.red(err.message))
      process.exit(1)
    }
  } else {
    console.log(chalk.green('✓ Already set up'))
  }

  // STEP C: check api keys
  if (!fs.existsSync(ENV_FILE)) {
    console.log(chalk.yellow('\n🔑 API Keys needed (saved locally, never shared)\n'))

    const answers = await inquirer.prompt([
      {
        type: 'password',
        name: 'groq',
        message: 'Groq API key (get free at console.groq.com):',
        validate: (v) => v.length > 0 || 'Required'
      },
      {
        type: 'password',
        name: 'github',
        message: 'GitHub PAT (optional, press enter to skip):',
      }
    ])

    let envContent = `GROQ_API_KEY=${answers.groq}\n`
    if (answers.github) {
      envContent += `GITHUB_TOKEN=${answers.github}\nGITHUB_PAT=${answers.github}\n`
    }

    fs.writeFileSync(ENV_FILE, envContent)
    console.log(chalk.green('\n✓ API keys saved\n'))
  } else {
    console.log(chalk.green('✓ API keys found'))
  }

  // STEP D: start backend
  const backendSpinner = ora('Starting backend...').start()

  const isWindows = os.platform() === 'win32';
  
  const backend = isWindows 
    ? spawn('cmd', ['/c', `${pythonCmd} -m uvicorn server:app --port ${BACKEND_PORT} --host 127.0.0.1`], {
        cwd: BACKEND_DIR,
        env: {
          ...process.env,
          ...parseEnv(ENV_FILE)
        },
        stdio: 'pipe',
        shell: true
      })
    : spawn(pythonCmd, ['-m', 'uvicorn', 'server:app', '--port', String(BACKEND_PORT), '--host', '127.0.0.1'], {
        cwd: BACKEND_DIR,
        env: {
          ...process.env,
          ...parseEnv(ENV_FILE)
        },
        stdio: 'pipe'
      });

  backend.stderr.on('data', (data) => {
    const msg = data.toString()
    if (msg.includes('Application startup complete') || msg.includes('Uvicorn running on')) {
      backendSpinner.succeed('Backend running on port 8000')
    }
  })

  backend.on('error', (err) => {
    backendSpinner.fail('Backend failed to start')
    console.log(chalk.red(err.message))
    process.exit(1)
  })

  // wait for backend
  await new Promise(resolve => setTimeout(resolve, 3000))

  // STEP E: start frontend
  const frontendSpinner = ora('Starting frontend...').start()

  const frontend = isWindows
    ? spawn('cmd', ['/c', `serve ${FRONTEND_DIR} -p ${FRONTEND_PORT} --no-clipboard`], { stdio: 'pipe', shell: true })
    : spawn('serve', [FRONTEND_DIR, '-p', String(FRONTEND_PORT), '--no-clipboard'], { stdio: 'pipe' });

  frontend.on('error', (err) => {
    frontendSpinner.fail('Frontend failed to start')
    console.log(chalk.red(err.message))
  })

  await new Promise(resolve => setTimeout(resolve, 2000))
  frontendSpinner.succeed('Frontend running on port 5173')

  // STEP F: open browser
  console.log(chalk.cyan('\n🚀 Unified MCP is running!\n'))
  console.log(chalk.white('  UI:      ') + chalk.green('http://localhost:5173'))
  console.log(chalk.white('  API:     ') + chalk.green('http://localhost:8000'))
  console.log(chalk.white('  Files:   ') + chalk.green(path.join(INSTALL_DIR, 'backend', 'mcp_sandbox')))
  console.log(chalk.gray('\n  Press Ctrl+C to stop\n'))

  await open('http://localhost:5173')

  // keep alive
  process.on('SIGINT', () => {
    console.log(chalk.yellow('\n\nStopping Unified MCP...'))
    backend.kill()
    frontend.kill()
    process.exit(0)
  })
}

// helper to parse .env file
function parseEnv(envPath) {
  if (!fs.existsSync(envPath)) return {}
  const content = fs.readFileSync(envPath, 'utf8')
  const result = {}
  content.split('\n').forEach(line => {
    const [key, ...val] = line.split('=')
    if (key && val.length) {
      result[key.trim()] = val.join('=').trim()
    }
  })
  return result
}

main().catch(err => {
  console.log(chalk.red('\n✗ Error: ' + err.message))
  process.exit(1)
})
