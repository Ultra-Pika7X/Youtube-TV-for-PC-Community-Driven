"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const adblocker_electron_1 = require("@ghostery/adblocker-electron");
const cross_fetch_1 = __importDefault(require("cross-fetch"));
const fs_extra_1 = __importDefault(require("fs-extra"));
const child_process_1 = require("child_process");
// import Store from 'electron-store'; // ESM issue likely, using dynamic import
// Discord RPC
const discord_rpc_1 = __importDefault(require("discord-rpc"));
const clientId = '123456789012345678'; // TO BE REPLACED WITH VALID ID or GENERIC ONE
// Since we don't have a real ID yet, we might use a dummy or skip login if fails.
// Using a common generic ID often works or is needed. 
// For now, I will use a placeholder and wrap in try/catch so it doesn't crash.
// User didn't provide one, I should probably ask or use a generic "YouTube" one if available publicly, 
// but for this task I'll implement the logic assuming a valid ID or just a placeholder.
// I'll use a placeholder 'YOUR_DISCORD_CLIENT_ID' for now.
const DISCORD_CLIENT_ID = '112233445566778899'; // Placeholder
let mainWindow = null;
let store;
let rpc = null;
let startTimestamp = new Date();
// Initialize Store
function initStore() {
    return __awaiter(this, void 0, void 0, function* () {
        const { default: Store } = yield Promise.resolve().then(() => __importStar(require('electron-store')));
        store = new Store({
            defaults: {
                adblock: true,
                downloader: true,
                discordRpc: true
            }
        });
    });
}
// Initialize RPC
function initRPC() {
    if (!store.get('discordRpc'))
        return;
    rpc = new discord_rpc_1.default.Client({ transport: 'ipc' });
    rpc.on('ready', () => {
        console.log('Discord RPC Ready');
        updateActivity('Browsing', 'Home');
    });
    rpc.login({ clientId: DISCORD_CLIENT_ID }).catch(console.error);
}
function updateActivity(details, state) {
    if (!rpc || !store.get('discordRpc'))
        return;
    rpc.setActivity({
        details: details,
        state: state,
        startTimestamp,
        largeImageKey: 'youtube_logo', // Assumes we uploaded this asset or use a generic one
        largeImageText: 'YouTube Leanback',
        instance: false,
    });
}
function createWindow() {
    mainWindow = new electron_1.BrowserWindow({
        width: 1280,
        height: 720,
        fullscreen: true,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path_1.default.join(__dirname, 'preload.js'),
        },
    });
    const userAgent = 'Mozilla/5.0 (SMART-TV; Linux; Tizen 2.4.0) AppleWebkit/538.1 (KHTML, like Gecko) SamsungBrowser/1.0 TV Safari/538.1';
    mainWindow.webContents.setUserAgent(userAgent);
    // Setup AdBlocker
    if (store.get('adblock')) {
        adblocker_electron_1.ElectronBlocker.fromPrebuiltAdsAndTracking(cross_fetch_1.default).then((blocker) => {
            if (mainWindow)
                blocker.enableBlockingInSession(mainWindow.webContents.session);
        });
    }
    mainWindow.loadURL('https://www.youtube.com/tv');
    // React to Video changes for RPC (Naive approach: Preload sends events)
    // IPC Handlers
    electron_1.ipcMain.handle('get-settings', () => store.store);
    electron_1.ipcMain.handle('set-setting', (event, key, value) => {
        store.set(key, value);
        // specific side effects
        if (key === 'discordRpc') {
            if (value && !rpc)
                initRPC();
            if (!value && rpc) {
                rpc.destroy();
                rpc = null;
            }
        }
        return store.store;
    });
    electron_1.ipcMain.handle('update-discord-status', (event, status) => {
        updateActivity(status.title || 'Watching Video', status.author || 'YouTube');
    });
    electron_1.ipcMain.handle('download-video', (event, args) => __awaiter(this, void 0, void 0, function* () {
        // Args: { provider: 'ytdl' | 'savefrom', url: string }
        const currentUrl = (args === null || args === void 0 ? void 0 : args.url) || (mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.webContents.getURL());
        console.log('Downloading:', currentUrl);
        // Get Title for notification
        const title = 'Video'; // We could scrape it, but for now generic.
        if ((args === null || args === void 0 ? void 0 : args.provider) === 'savefrom') {
            const saveFromUrl = `https://en.savefrom.net/1-youtube-video-downloader-4/${currentUrl}`;
            // Create a new window for SaveFrom because it might need interaction
            const win = new electron_1.BrowserWindow({ width: 800, height: 600 });
            win.loadURL(saveFromUrl);
            return { success: true, method: 'browser' };
        }
        // Default: yt-dlp
        // Force mp4 360p
        const downloadFolder = path_1.default.join(electron_1.app.getPath('music'), 'sm music fr ur days');
        yield fs_extra_1.default.ensureDir(downloadFolder);
        // Notify Start
        if (mainWindow)
            mainWindow.webContents.send('download-status', { status: 'started' });
        // Format: mp4 360p
        // Command: yt-dlp -f "bestvideo[height<=360][ext=mp4]+bestaudio[ext=m4a]/best[height<=360][ext=mp4]" -o ...
        const format = '"bestvideo[height<=360][ext=mp4]+bestaudio[ext=m4a]/best[height<=360][ext=mp4]"';
        // Use quotes around URL and template
        const cmd = `yt-dlp -f ${format} -o "${downloadFolder}/%(title)s.%(ext)s" "${currentUrl}"`;
        return new Promise((resolve, reject) => {
            (0, child_process_1.exec)(cmd, (error, stdout, stderr) => {
                if (error) {
                    console.error(`exec error: ${error}`);
                    if (mainWindow)
                        mainWindow.webContents.send('download-status', { status: 'error', message: error.message });
                    resolve({ success: false, error: error.message });
                    return;
                }
                console.log(`stdout: ${stdout}`);
                if (mainWindow)
                    mainWindow.webContents.send('download-status', { status: 'success' });
                resolve({ success: true });
            });
        });
    }));
}
electron_1.app.whenReady().then(() => __awaiter(void 0, void 0, void 0, function* () {
    yield initStore();
    createWindow();
    initRPC();
    electron_1.app.on('activate', function () {
        if (electron_1.BrowserWindow.getAllWindows().length === 0)
            createWindow();
    });
}));
electron_1.app.on('window-all-closed', function () {
    if (process.platform !== 'darwin')
        electron_1.app.quit();
});
