// Módulos
import * as fileSystem from 'node:fs';

// Concatena módulos de um arquivo para outro
export function mergeModules( config = {} ) {
  // Identificadores
  var { inputFile, outputFile, leadingText, tailingText, isToMinify } = config;

  // Ajusta endereço do arquivo com módulos a serem concatenados
  inputFile ??= '/home/pedro/Projetos/Web/tactics/game/scripts/modules.js';

  // Ajusta endereço do arquivo com módulos concatenados a ser gerado
  outputFile ??= '/home/pedro/Projetos/Web/tactics/game/scripts/tactics-game-release.js';

  // Define texto a encabeçar arquivo de output
  leadingText ??= '\'use strict\';\n';

  // Define texto a acaudatar arquivo de output
  tailingText ??= '\napp.init();';

  // Determina se arquivo de output deve ser minificado
  isToMinify ??= true;

  // Lança um erro caso arquivo de input ou output não tenham sido especificados
  
}
