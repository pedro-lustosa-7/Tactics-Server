// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const session = {};

/// Propriedades iniciais
defineProperties: {
  // Nome dos cookies de sessões
  session.cookieName = 'tasn';

  // Tempo máximo em que cookies de sessão devem permanecer registrados no navegador, em segundos
  session.cookieMaxAge = 60 * 60 * 24;

  // Tempo para expiração de uma sessão por inatividade, em milissegundos
  session.expirationTime = 1000 * 60 * 60;

  // Tempo para cada verificação de sessões que expiraram, em milissegundos
  session.filterTime = 1000 * 60 * 5;

  // Inicia configurações para gerenciar sessões
  session.init = async function () {
    // Identificadores
    var { sessionsDir } = m.uri;

    // Cria diretório de sessões, caso ainda não exista
    await m.fileSystem.mkdir( sessionsDir, { recursive: true } );

    // Remove sessões expiradas que foram previamente criadas pelo servidor
    await this.filter();

    // Monitora validade de sessões, de modo a remover sessões expiradas ao longo do tempo
    setInterval( this.filter.bind( this ), this.filterTime );
  }

  // Busca id da sessão atual
  session.fetch = function ( request, response, index = 0 ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
      m.assert( Number.isInteger( index ) && index >= 0 );
    }

    // Identificadores
    var serverCookies = ( function () {
          // Procura por cookie de sessão no cabeçalho 'Set-Cookie'
          findInResponse: {
            // Não executa bloco caso índice seja maior que 0
            if( index ) break findInResponse;

            // Identificadores
            let responseCookies = response.getHeader( 'Set-Cookie' );

            // Para caso valor de 'Set-Cookie' seja uma string
            if( typeof responseCookies == 'string' ) {
              // Caso cookie seja o da sessão, retorna-o em um arranjo
              if( responseCookies.startsWith( `${ this.cookieName }=` ) ) return [ responseCookies ];
            }

            // Para caso valor de 'Set-Cookie' seja um arranjo
            else if( Array.isArray( responseCookies ) ) {
              // Caso cookie de sessão exista dentro do arranjo, retorna-o
              if( responseCookies = responseCookies.find( cookie => cookie.startsWith( `${ this.cookieName }=` ) ) ) return [ responseCookies ];
            }
          }

          // Retorna eventuais cookies da sessão passados pelo navegador
          return request.headers.cookie?.split( ';' ).filter( cookie => cookie.trim().startsWith( `${ this.cookieName }=` ) );
        } ).call( this ),
        serverCookie = serverCookies?.[ index ],
        sessionId = serverCookie?.slice( serverCookie.indexOf( '=' ) + 1 );

    // Retorna id da sessão, ou indica que ele não foi encontrado
    return sessionId || false;
  }

  // Atualiza data de acesso do arquivo da sessão atual, ou, caso sessão não exista, cria-a
  session.touch = async function ( request, response, userName, index = 0 ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
      m.assert( !userName || typeof userName == 'string' );
      m.assert( Number.isInteger( index ) && index >= 0 );
    }

    // Identificadores
    var sessionId = this.fetch( request, response, index );

    // Caso ainda não haja um ID de sessão, cria-o
    if( !sessionId ) return this.create( request, response, userName );

    // Modifica arquivo da sessão alvo, quando já existente
    try {
      // Define dados da sessão a serem atualizados
      let dataObject = {
        'user': userName || m.user.gobalName,
        'accessDate.last': ( new Date() ).oToUTCDate( true, true )
      };

      // Modificação do arquivo
      await this.set( sessionId, dataObject );
    }
    // Para caso arquivo da sessão ainda não exista
    catch( error ) {
      // Torna a tentar manipular ou criar arquivo de sessão, tomando como referência outro cookie de mesmo nome a ser procurado
      return this.touch( request, response, userName, ++index );
    }

    // Retorna id da sessão
    return sessionId;
  }

  // Gera nova sessão
  session.create = async function ( request, response, userName ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
      m.assert( !userName || typeof userName == 'string' );
    }

    // Identificadores
    var { sessionsDir, decksDir } = m.uri,
        sessionId = m.crypto.randomUUID(),
        sessionFile = `${ sessionsDir }/${ sessionId }.json`,
        userAgentData = m.UAParser( request.headers[ 'user-agent' ] ),
        sessionData = {
          user: userName || m.user.gobalName,
          language: userName ? ( await m.user.get( userName ) ).language : m.language.setDefault( request ),
          ip: request.socket.remoteAddress,
          finalIp: request.headers[ 'x-forwarded-for' ]?.replace( /,.*/, '' ) ?? null,
          accessDate: {
            first: ( new Date() ).oToUTCDate( true, true )
          },
          browser: {
            name: userAgentData.browser.name,
            version: userAgentData.browser.major
          },
          os: {
            name: userAgentData.os.name,
            version: userAgentData.os.version
          },
          device: {
            type: userAgentData.device.type ?? 'desktop'
          },
          actions: [],
          decks: m.storage.starterDecks
        };

    // Cria arquivo da sessão
    await m.fileSystem.writeFile( sessionFile, JSON.stringify( sessionData ) );

    // Inclui cabeçalho de cookie
    response.oAppendHeader( 'Set-Cookie', `${ this.cookieName }=${ sessionId }; Path=/; SameSite=Lax; Secure; HttpOnly; Max-Age=${ this.cookieMaxAge }` );

    // Retorna id da sessão
    return sessionId;
  }

  // Retorna dados da sessão passada
  session.get = async function ( sessionId ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( sessionId && typeof sessionId == 'string' );

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFile = sessionsDir + `/${ sessionId }.json`,
        sessionData = await m.fileSystem.readFile( sessionFile, 'utf8' );

    // Retorna dados da sessão em um objeto literal
    return JSON.parse( sessionData );
  }

  // Adiciona novos dados à sessão passada
  session.set = async function ( sessionId, dataObject ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( sessionId && typeof sessionId == 'string' );
      m.assert( dataObject?.constructor == Object );
    }

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFile = sessionsDir + `/${ sessionId }.json`,
        sessionData = await this.get( sessionId );

    // Atribui propriedades passadas a dados da sessão
    Object.oSetProperties( sessionData, dataObject );

    // Inseri no arquivo da sessão seus dados atualizados
    await m.fileSystem.writeFile( sessionFile, JSON.stringify( sessionData ) );

    // Retorna dados atualizados da sessão
    return sessionData;
  }

  // Registra conteúdo da sessão passada no arquivo de logs de sessões
  session.log = async function( sessionId ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( sessionId && typeof sessionId == 'string' );

    // Identificadores
    var { sessionsLog } = m.uri,
        sessionData = await this.get( sessionId ),
        deviceName = sessionData.device.type[ 0 ].toUpperCase() + sessionData.device.type.slice( 1 ),
        logText = '';

    // Adiciona informação sobre usuário
    logText += `User: ${ sessionData.user }\n`;

    // Adiciona informação sobre IP do usuário
    logText += `  IP: ${ sessionData.finalIP ?? sessionData.ip }${ sessionData.finalIP ? ` ( Proxy: ${ sessionData.ip } )` : '' }\n`;

    // Adiciona informação sobre ambiente do usuário
    logText += '  Environment: ' +
      `${ deviceName } – ${ sessionData.os.name } ${ sessionData.os.version } – ${ sessionData.browser.name } ${ sessionData.browser.version }\n`;

    // Adiciona informação sobre data de primeiro acesso
    logText += `  Access Date: ${ sessionData.accessDate.first }`;

    // Caso haja uma data de último acesso, complementa informação sobre data de primeiro acesso
    if( sessionData.accessDate.last ) logText += ` (First); ${ sessionData.accessDate.last } (Last)`;

    // Adiciona quebra de linha à fileira de datas de acesso
    logText += `\n`;

    // Adiciona ações feitas pelo usuário durante a sessão
    logText += `  Actions: ${ sessionData.actions.reduce( ( accumulator, current ) => accumulator += current + '; ', '' ).slice( 0, -2 ) }\n\n`;

    // Inseri texto do log no arquivo de log de sessões
    return m.fileSystem.appendFile( sessionsLog, logText );
  }

  // Adiciona ação alvo a dados da sessão alvo, caso ainda não exista lá
  session.addAction = async function( sessionId, actionName ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( [ sessionId, actionName ].every( value => value && typeof value == 'string' ) );

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFile = sessionsDir + `/${ sessionId }.json`,
        sessionData = await this.get( sessionId ),
        { actions } = sessionData;

    // Não realiza operação caso ação já exista no arranjo de ações
    if( actions.includes( actionName ) ) return sessionId;

    // Inclui ação no arranjo de ações
    actions.push( actionName );

    // Atualiza conteúdo do arquivo da sessão
    await m.fileSystem.writeFile( sessionFile, JSON.stringify( sessionData ) );

    // Retorna id da sessão
    return sessionId;
  }

  // Adiciona baralho aos baralhos da sessão
  session.addDeck = async function ( sessionId, deck, index = 0 ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( sessionId && typeof sessionId == 'string' );
      m.assert( deck.constructor == Object );
      m.assert( Number.isInteger( index ) && index >= 0 );
    }

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFile = sessionsDir + `/${ sessionId }.json`,
        sessionData = await this.get( sessionId ),
        { decks } = sessionData,
        targetDeck = decks.find( sessionDeck => sessionDeck.name == deck.name );

    // Para caso tenha sido encontrado um baralho com o nome passado
    if( targetDeck ) {
      // Atualiza propriedades do baralho
      Object.assign( targetDeck, deck );

      // Altera posição do baralho em seu arranjo
      decks.splice( index, 0, decks.splice( decks.indexOf( targetDeck ), 1 ).pop() );
    }

    // Do contrário, adiciona baralho passado ao arranjo de baralhos
    else decks.splice( index, 0, deck );

    // Atualiza conteúdo do arquivo da sessão
    await m.fileSystem.writeFile( sessionFile, JSON.stringify( sessionData ) );

    // Retorna id da sessão
    return sessionId;
  }

  // Remove baralho dos baralhos da sessão
  session.removeDeck = async function ( sessionId, deckName ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( [ sessionId, deckName ].every( value => value && typeof value == 'string' ) );

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFile = sessionsDir + `/${ sessionId }.json`,
        sessionData = await this.get( sessionId ),
        { decks } = sessionData,
        targetDeckIndex = decks.findIndex( sessionDeck => sessionDeck.name == deckName );

    // Caso tenha sido encontrado um baralho com o nome passado, remove-o do arranjo de baralhos
    if( targetDeckIndex != -1 ) decks.splice( targetDeckIndex, 1 );

    // Atualiza conteúdo do arquivo da sessão
    await m.fileSystem.writeFile( sessionFile, JSON.stringify( sessionData ) );

    // Retorna id da sessão
    return sessionId;
  }

  // Remove sessões segundo o tempo desde que seu arquivo foi acessado pela última vez
  session.filter = async function () {
    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFiles = await m.fileSystem.readdir( sessionsDir );

    // Itera por arquivos encontrados no diretório de sessões
    for( let file of sessionFiles ) {
      // Identificadores
      let filePath = m.path.join( sessionsDir, file ),
          fileStats = await m.fileSystem.stat( filePath );

      // Filtra diretórios
      if( fileStats.isDirectory() ) continue;

      // Filtra arquivos que não sejam '.json'
      if( m.path.extname( file ) != '.json' ) continue;

      // Filtra arquivos cuja data de acesso ainda esteja fora do tempo de expiração
      if( Date.now() - fileStats.atimeMs < this.expirationTime ) continue;

      // Remove arquivo alvo
      await this.remove( m.path.basename( filePath, '.json' ) );
    }
  }

  // Remove sessão de ID passado
  session.remove = async function( sessionId, isToLog = m.app.isInDevelopment ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( sessionId && typeof sessionId == 'string' );

    // Identificadores
    var { sessionsDir } = m.uri,
        sessionFile = sessionsDir + `/${ sessionId }.json`;

    // Caso tenha sido explicitado o registro do conteúdo da sessão, antes da remoção o adiciona ao arquivo de logs
    if( isToLog ) await this.log( sessionId );

    // Remove arquivo relacionado à sessão
    return m.fileSystem.unlink( sessionFile );
  }
}
