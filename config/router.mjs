// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const router = {};

/// Propriedades iniciais
defineProperties: {
  // Agrupa expressões regulares de diretórios válidos
  router.validDirectories = {};

  // Agrupa expressões regulares de arquivos válidos, válidos

  // Realiza ação em função do endereço passado
  router.route = function ( method, path ) {
    // Identificadores
    var sitePath = m.uri.siteRoot + path;

    // Tenta acessar diretório ou arquivo passado
    m.fileSystem.access( sitePath, checkFilePath );

    // Verifica existência de arquivo passado
    function checkFilePath( error ) {
      
    }
  }
}
