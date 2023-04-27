// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const html = {};

/// Propriedades iniciais
defineProperties: {
  // Formata conteúdo de arquivo de HTML
  html.parse = async function ( fileContent, config = {} ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( fileContent && typeof fileContent == 'string' );
      m.assert( Object.keys( config ).every( key => [ 'userName', 'sessionId' ].includes( key ) ) );
      m.assert( [ 'userName', 'sessionId' ].every( value => !config[ value ] || typeof config[ value ] == 'string' ) );
    }

    // Identificadores
    var { userName = '', sessionId = '' } = config,
        userData = userName ? ( await m.user.get( userName ) ) : {},
        sessionData = sessionId ? ( await m.session.get( sessionId ) ) : {},
        htmlDocument = new m.jsDom( fileContent );


  }
}
