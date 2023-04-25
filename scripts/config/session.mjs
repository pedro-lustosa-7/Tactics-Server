// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const session = {};

/// Propriedades iniciais
defineProperties: {
  // Nome dos cookies de sessões
  session.cookieName = 'tasn';

  // Inicia configurações para gerenciar sessões
  session.init = async function () {
    // Identificadores
    var { sessionsDir } = m.uri;

    // Cria diretório de sessões, caso ainda não exista
    await m.fileSystem.mkdir( sessionsDir, { recursive: true } );
  }

  // Busca id da sessão atual
  session.fetch = function ( request ) {
    // Validação
    if( m.app.isInDevelopment ) m.oAssert( request instanceof m.http2.Http2ServerRequest );

    // Identificadores
    var serverCookie = request.headers.cookie?.split( ';' ).find( cookie => cookie.startsWith( `${ session.cookieName }=` ) ),
        sessionId = serverCookie?.slice( serverCookie.indexOf( '=' ) + 1 );

    // Retorna id da sessão, ou indica que ele não foi encontrado
    return sessionId || false;
  }

  // Atualiza data de acesso do arquivo da sessão atual, ou, caso sessão não exista, cria-a
  session.touch = async function ( request, response, userName ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.oAssert( request instanceof m.http2.Http2ServerRequest );
      m.oAssert( response instanceof m.http2.Http2ServerResponse );
      m.oAssert( !userName || typeof userName == 'string' );
    }

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionId = session.fetch( request );

    // Caso ainda não haja um ID de sessão, cria-o
    if( !sessionId ) return session.create( request, response, userName );

    // Modifica arquivo da sessão alvo, quando já existente
    try {
      // Identificadores
      let sessionFile = `${ sessionsDir }/${ sessionId }.json`,
          fileStats = await m.fileSystem.stat( sessionFile ),
          modifiedDate = fileStats.mtime,
          accessDate = new Date();

      // Realiza alteração da data de acesso do arquivo da sessão
      await m.fileSystem.utimes( sessionFile, accessDate, modifiedDate );
    }
    // Para caso arquivo da sessão ainda não exista
    catch( error ) {
      // Cria arquivo da sessão
      return session.create( request, response, userName );
    }

    // Retorna id da sessão
    return sessionId;
  }

  // Gera nova sessão
  session.create = async function ( request, response, userName ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.oAssert( request instanceof m.http2.Http2ServerRequest );
      m.oAssert( response instanceof m.http2.Http2ServerResponse );
      m.oAssert( !userName || typeof userName == 'string' );
    }

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionId = m.crypto.randomUUID(),
        sessionFile = `${ sessionsDir }/${ sessionId }.json`,
        userAgentData = m.UAParser( request.headers[ 'user-agent' ] ),
        sessionData = {
          user: userName || 'guest',
          language: userName ? ( await m.user.get( userName ) ).language : m.language.setDefault( request ),
          ip: request.socket.remoteAddress,
          finalIp: request.headers[ 'x-forwarded-for' ] ?? null,
          accessDate: ( new Date() ).oToUTCDate( true, true ),
          browser: {
            name: userAgentData.browser.name, version: userAgentData.browser.major
          },
          os: {
            name: userAgentData.os.name, version: userAgentData.os.version
          },
          device: {
            type: userAgentData.device.type ?? 'desktop'
          },
          actions: []
        };

    // Cria arquivo da sessão
    await m.fileSystem.writeFile( sessionFile, JSON.stringify( sessionData ) );

    // Inclui cabeçalho de cookie
    response.setHeader( 'Set-Cookie', `${ session.cookieName }=${ sessionId }` );

    // Retorna id da sessão
    return sessionId;
  }

  // Retorna dados da sessão passada
  session.get = async function ( sessionId ) {
    // Validação
    if( m.app.isInDevelopment ) m.oAssert( sessionId && typeof sessionId == 'string' );

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFile = sessionsDir + `/${ sessionId }.json`,
        sessionData = await m.fileSystem.readFile( sessionFile, 'utf8' );

    // Retorna dados da sessão em um objeto literal
    return JSON.parse( sessionData );
  }
}
