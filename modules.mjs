// Módulos

/// Embutidos no Node
export * as fileSystem from 'node:fs';
export * as http from 'node:http';
export * as http2 from 'node:http2';
export * as url from 'node:url';

/// Configurações

//// Do Node
export * as mime from 'es-mime-types';

//// Utilitários
export { oAssert } from './config/vendors/utils/assert.mjs';

//// Do servidor
export { app } from './config/app.mjs';
export { uri } from './config/uri.mjs';
export { router } from './config/router.mjs';
