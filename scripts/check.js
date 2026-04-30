#!/usr/bin/env node

import { execSync } from 'child_process'
import chalk from 'chalk'

console.log(chalk.blue('\n🔍 Checking system requirements...\n'))

// Check Python
try {
  const version = execSync('python --version 2>&1').toString().trim()
  console.log(chalk.green(`✓ Python found: ${version}`))
} catch {
  try {
    const version = execSync('python3 --version 2>&1').toString().trim()
    console.log(chalk.green(`✓ Python found: ${version}`))
  } catch {
    console.log(chalk.red('✗ Python not found'))
    console.log(chalk.yellow('  Please install Python 3.8+ from https://python.org'))
    console.log(chalk.yellow('  Then run: npx unified-mcp\n'))
  }
}

// Check pip
try {
  execSync('pip --version 2>&1')
  console.log(chalk.green('✓ pip found'))
} catch {
  try {
    execSync('pip3 --version 2>&1')
    console.log(chalk.green('✓ pip3 found'))
  } catch {
    console.log(chalk.red('✗ pip not found'))
    console.log(chalk.yellow('  pip usually comes with Python'))
    console.log(chalk.yellow('  Try reinstalling Python with pip option enabled\n'))
  }
}

console.log(chalk.blue('\n✅ Setup check complete'))
console.log(chalk.white('Run: ') + chalk.cyan('npx unified-mcp') + chalk.white(' to start\n'))
