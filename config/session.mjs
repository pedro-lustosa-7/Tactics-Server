// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const session = {};

/// Propriedades iniciais
defineProperties: {
  // Inicia configurações para gerenciar sessões
  session.init = async function () {
    // Identificadores
    var { sessionsDir } = m.uri;

    // Cria diretório de sessões, caso ainda não exista
    await m.fileSystem.mkdir( sessionsDir, { recursive: true } );
  }

  // Gera nova sessão
  session.create = async function ( request, response ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.oAssert( request instanceof m.http2.Http2ServerRequest );
      m.oAssert( response instanceof m.http2.Http2ServerResponse );
    }

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionId = m.crypto.randomUUID(),
        userData = {
          ip: request.socket.remoteAddress,
          finalIp: request.headers[ 'x-forwarded-for' ] ?? null
        };

    // Inclui cabeçalho de cookie
    response.setHeader( 'Set-Cookie', `tactics-session=${ sessionId }` );

    console.log( `Create: ${ sessionId }` );

    // Cria arquivo da sessão
    await m.fileSystem.writeFile( `${ sessionsDir }/${ sessionId }.json`, JSON.stringify( userData ) );

    // Retorna id da sessão
    return sessionId;
  }

  // Busca id da sessão atual
  session.fetch = function ( request ) {
    // Validação
    if( m.app.isInDevelopment ) m.oAssert( request instanceof m.http2.Http2ServerRequest );

    // Identificadores
    var serverCookie = request.headers?.cookie.split( ';' ).find( cookie => cookie.startsWith( 'tactics-session=' ) ),
        sessionId = serverCookie?.slice( serverCookie.indexOf( '=' ) + 1 );

    console.log( `Fetch: ${ sessionId }` );

    // Retorna id da sessão, ou indica que ele não foi encontrado
    return sessionId || false;
  }

  // Limpa arquivos de sessões
  session.clear = async function ( sessionId ) {

  }
}
