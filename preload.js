const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Git operations
  selectRepo: () => ipcRenderer.invoke('select-repo'),
  cloneRepo: (url, path) => ipcRenderer.invoke('clone-repo', url, path),
  getBranches: () => ipcRenderer.invoke('get-branches'),
  checkoutBranch: (branch) => ipcRenderer.invoke('checkout-branch', branch),
  getCurrentBranch: () => ipcRenderer.invoke('get-current-branch'),
  commitChanges: (message) => ipcRenderer.invoke('commit-changes', message),
  pushChanges: () => ipcRenderer.invoke('push-changes'),
  
  // File operations
  readFile: (path) => ipcRenderer.invoke('read-file', path),
  writeFile: (path, content) => ipcRenderer.invoke('write-file', path, content),
  getProjectFiles: () => ipcRenderer.invoke('get-project-files'),
  
  // Dev server
  startDevServer: (command) => ipcRenderer.invoke('start-dev-server', command),
  stopDevServer: () => ipcRenderer.invoke('stop-dev-server'),
  onDevServerOutput: (callback) => ipcRenderer.on('dev-server-output', (event, data) => callback(data)),
  onFileChanged: (callback) => ipcRenderer.on('file-changed', (event, path) => callback(path)),
  
  // AI integration
  sendAIMessage: (message, context) => ipcRenderer.invoke('send-ai-message', message, context)
});
