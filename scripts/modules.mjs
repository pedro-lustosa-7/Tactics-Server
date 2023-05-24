// Módulos

/// Do Node
export { default as assert } from 'node:assert';
export * as fileSystem from 'node:fs/promises';
export * as path from 'node:path';
export * as http from 'node:http';
export * as https from 'node:https';
export * as url from 'node:url';
export * as crypto from 'node:crypto';
export * as stream from 'node:stream/promises';
export * as zlib from 'node:zlib';

/// De utilitários externos
export * as dotenv from 'dotenv';
export * as mime from 'es-mime-types';
export { default as bcrypt } from "bcrypt";
export { JSDOM as jsDom } from "jsdom";
export { UAParser } from "ua-parser-js";
export { Server as SocketServer } from "socket.io";
export { Glicko2 } from "glicko2";

/// De utilitários internos
import './config/vendors/utils/set-properties.mjs';
import './config/vendors/utils/to-utc-date.mjs';
import './config/vendors/utils/append-header.mjs';
import './config/vendors/utils/format-from.mjs';

/// De misturas
export { jsonFileManager } from './config/mixins/json-file-manager.mjs';

/// Do servidor
export { app } from './config/app.mjs';
export { uri } from './config/uri.mjs';
export { storage } from './config/storage.mjs';
export { router } from './config/router.mjs';
export { auth } from './config/auth.mjs';
export { user } from './config/user.mjs';
export { session } from './config/session.mjs';
export { language } from './config/language.mjs';
export { html } from './config/html.mjs';
export { socket } from './config/socket.mjs';
export { ranking } from './config/ranking.mjs';
export { match } from './config/match.mjs';
