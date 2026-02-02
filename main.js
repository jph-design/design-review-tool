const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const simpleGit = require('simple-git');
const fs = require('fs').promises;
const { spawn } = require('child_process');
const chokidar = require('chokidar');

let mainWindow;
let devServerProcess = null;
let fileWatcher = null;
let currentProjectPath = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      webSecurity: false // Allow cross-origin iframe access for dev server preview
    }
  });

  mainWindow.loadFile('index.html');
  
  // Open DevTools in development
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (devServerProcess) {
    devServerProcess.kill();
  }
  if (fileWatcher) {
    fileWatcher.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Git Operations
ipcMain.handle('select-repo', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    currentProjectPath = result.filePaths[0];
    return { path: currentProjectPath };
  }
  return null;
});

ipcMain.handle('clone-repo', async (event, repoUrl, targetPath) => {
  try {
    const git = simpleGit();
    await git.clone(repoUrl, targetPath);
    currentProjectPath = targetPath;
    return { success: true, path: targetPath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-branches', async () => {
  if (!currentProjectPath) return [];
  
  try {
    const git = simpleGit(currentProjectPath);
    const branches = await git.branch();
    return branches.all;
  } catch (error) {
    console.error('Error getting branches:', error);
    return [];
  }
});

ipcMain.handle('checkout-branch', async (event, branchName) => {
  if (!currentProjectPath) return { success: false, error: 'No project selected' };
  
  try {
    const git = simpleGit(currentProjectPath);
    await git.checkout(branchName);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-current-branch', async () => {
  if (!currentProjectPath) return null;
  
  try {
    const git = simpleGit(currentProjectPath);
    const status = await git.status();
    return status.current;
  } catch (error) {
    return null;
  }
});

ipcMain.handle('commit-changes', async (event, message) => {
  if (!currentProjectPath) return { success: false, error: 'No project selected' };
  
  try {
    const git = simpleGit(currentProjectPath);
    await git.add('.');
    await git.commit(message);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('push-changes', async () => {
  if (!currentProjectPath) return { success: false, error: 'No project selected' };
  
  try {
    const git = simpleGit(currentProjectPath);
    await git.push();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// File Operations
ipcMain.handle('read-file', async (event, filePath) => {
  try {
    const fullPath = path.join(currentProjectPath, filePath);
    const content = await fs.readFile(fullPath, 'utf-8');
    return { success: true, content };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('write-file', async (event, filePath, content) => {
  try {
    const fullPath = path.join(currentProjectPath, filePath);
    await fs.writeFile(fullPath, content, 'utf-8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-project-files', async () => {
  if (!currentProjectPath) return [];
  
  try {
    const files = await getFilesRecursively(currentProjectPath);
    return files.map(f => f.replace(currentProjectPath + path.sep, ''));
  } catch (error) {
    console.error('Error getting files:', error);
    return [];
  }
});

async function getFilesRecursively(dir, fileList = []) {
  const files = await fs.readdir(dir);
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = await fs.stat(filePath);
    
    // Skip node_modules, .git, and hidden files
    if (file === 'node_modules' || file === '.git' || file.startsWith('.')) {
      continue;
    }
    
    if (stat.isDirectory()) {
      await getFilesRecursively(filePath, fileList);
    } else {
      fileList.push(filePath);
    }
  }
  
  return fileList;
}

// Dev Server Management
ipcMain.handle('start-dev-server', async (event, command) => {
  if (devServerProcess) {
    devServerProcess.kill();
  }
  
  if (!currentProjectPath) {
    return { success: false, error: 'No project selected' };
  }
  
  try {
    // Default to common dev server commands if none provided
    const cmd = command || 'npm run dev';
    const [program, ...args] = cmd.split(' ');
    
    devServerProcess = spawn(program, args, {
      cwd: currentProjectPath,
      shell: true
    });
    
    devServerProcess.stdout.on('data', (data) => {
      mainWindow.webContents.send('dev-server-output', data.toString());
    });
    
    devServerProcess.stderr.on('data', (data) => {
      mainWindow.webContents.send('dev-server-output', data.toString());
    });
    
    // Watch for file changes
    if (fileWatcher) {
      fileWatcher.close();
    }
    
    fileWatcher = chokidar.watch(currentProjectPath, {
      ignored: /(^|[\/\\])\..|(node_modules|dist|build)/,
      persistent: true
    });
    
    fileWatcher.on('change', (filePath) => {
      mainWindow.webContents.send('file-changed', filePath);
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('stop-dev-server', async () => {
  if (devServerProcess) {
    devServerProcess.kill();
    devServerProcess = null;
  }
  if (fileWatcher) {
    fileWatcher.close();
    fileWatcher = null;
  }
  return { success: true };
});

// AI Integration (placeholder - you'll need to implement with Claude Code or Anthropic API)
ipcMain.handle('send-ai-message', async (event, message, context) => {
  // This is a placeholder. In production, you would:
  // 1. Call Claude Code CLI
  // 2. Use Anthropic API directly
  // 3. Or integrate with another AI tool
  
  return {
    success: true,
    response: "AI integration placeholder. Configure with Claude Code CLI or Anthropic API."
  };
});
