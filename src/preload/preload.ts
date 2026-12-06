// The only door between the screens and the program. The screens run sealed (no Node, sandboxed, their own
// isolated world); what they may ask for is this fixed list. A Platform call names one of the program's own routes
// (src/shared/types.ts ROUTES), checked again on the inside.
import { contextBridge, ipcRenderer } from "electron";
import { CHANNELS, type AccountState, type Bridge, type WindowAction } from "../shared/types.ts";

const bridge: Bridge = {
  info: () => ipcRenderer.invoke(CHANNELS.info),
  account: () => ipcRenderer.invoke(CHANNELS.account),
  onAccount: (listener) => {
    const heard = (_event: unknown, state: AccountState) => listener(state);
    ipcRenderer.on(CHANNELS.accountChanged, heard);
    return () => { ipcRenderer.removeListener(CHANNELS.accountChanged, heard); };
  },
  signIn: () => ipcRenderer.invoke(CHANNELS.signIn),
  cancelSignIn: () => ipcRenderer.invoke(CHANNELS.cancelSignIn),
  signOut: () => ipcRenderer.invoke(CHANNELS.signOut),
  call: (method, path, body, pin) => ipcRenderer.invoke(CHANNELS.call, method, path, body, pin),
  lock: () => ipcRenderer.invoke(CHANNELS.lock),
  pinKept: () => ipcRenderer.invoke(CHANNELS.pinKept),
  window: (action: WindowAction) => ipcRenderer.invoke(CHANNELS.window, action),
  ledger: () => ipcRenderer.invoke(CHANNELS.ledger),
};

contextBridge.exposeInMainWorld("pixelHelper", bridge);
