// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const html = {};

/// Propriedades iniciais
defineProperties: {
  // Formata conteúdo de arquivo de HTML
  html.format = async function ( fileContent, config = {} ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( fileContent && typeof fileContent == 'string' );
      m.assert( Object.keys( config ).every( key => [ 'userName', 'sessionId', 'url', 'referrer' ].includes( key ) ) );
      m.assert( [ 'userName', 'sessionId', 'url', 'referrer' ].every( value => config[ value ] === undefined || typeof config[ value ] == 'string' ) );
    }

    // Identificadores
    var { userName, sessionId, url, referrer } = config,
        userData = userName ? ( await m.user.get( userName ) ) : {},
        sessionData = sessionId ? ( await m.session.get( sessionId ) ) : {},
        htmlObject = new m.jsDom( fileContent, {
          url: url,
          referrer: referrer,
          runScripts: "dangerously",
          beforeParse: beforeParse
        } ),
        nodeScripts = Array.from( htmlObject.window.document.querySelectorAll( 'script[ data-type="node" ]' ) );

    // Remove todos os scripts com a propriedade 'data-type="node"'
    nodeScripts.forEach( scriptTag => scriptTag.remove() );

    // Captura documento de HTML em uma string
    let htmlString = htmlObject.serialize();

    // Fecha janela do documento de HTML gerado, para interromper eventuais processos assíncronos executados por ela, como 'setTimeout'
    htmlObject.window.close();

    // Retorna texto do documento de HTML
    return htmlString;

    // Função para configurar página de HTML antes da leitura de seu conteúdo
    function beforeParse( window ) {
      // Atribuição de dados pertinentes do ambiente do servidor à janela
      [ window.userData, window.sessionData ] = [ userData, sessionData ];
    }
  }
}
