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
        sessionData = sessionId ? ( await m.session.get( sessionId ) ) : {};

    // Inicia leitura do arquivo de HTML
    return new Promise( function ( resolve, reject ) {
      // Identificadores
      var formatExecution = format();

      // Inicia formatação do arquivo de HTML
      return formatExecution.next();

      // Formata arquivo de HTML
      function * format() {
        // Identificadores
        var htmlObject = new m.jsDom( fileContent, {
              url: url,
              referrer: referrer,
              runScripts: "dangerously",
              beforeParse: beforeParse
            } ),
            [ htmlWindow, htmlDocument ] = [ htmlObject.window, htmlObject.window.document ],
            nodeScripts = Array.from( htmlDocument.querySelectorAll( 'script[ data-type="node" ]' ) );

        // Validação
        if( m.app.isInDevelopment ) m.assert( !nodeScripts.length || nodeScripts.length == 1 && nodeScripts[ 0 ].defer );

        // Aguarda conclusão da execução dos scripts do servidor na página de HTML alvo
        yield;

        // Define língua do documento de HTML
        htmlDocument.documentElement.lang = sessionData.language;

        // Remove todos os scripts com a propriedade 'data-type="node"'
        nodeScripts.forEach( scriptTag => scriptTag.remove() );

        // Captura documento de HTML em uma string
        let htmlString = htmlObject.serialize();

        // Fecha janela do documento de HTML gerado, para interromper eventuais processos assíncronos executados por ela, como 'setTimeout'
        htmlWindow.close();

        // Retorna texto do documento de HTML
        return resolve( htmlString );
      }

      // Função para configurar página de HTML antes da leitura de seu conteúdo
      function beforeParse( window ) {
        // Atribuição de dados pertinentes do ambiente do servidor à janela
        [ window.fileSystem, window.siteRoot, window.userData, window.sessionData ] = [ m.fileSystem, m.uri.siteRoot, userData, sessionData ];

        // Adiciona evento para continuidade das operações após todos os scripts terem sido executados
        window.addEventListener( 'nodeScriptsFinished', event => formatExecution.next() );
      }
    } );
  }
}
