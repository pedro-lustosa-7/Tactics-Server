// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const auth = {};

/// Propriedades iniciais
defineProperties: {
  // Reinos de autenticação
  auth.realms = [ 'access' ];

  // Verifica validade da autenticação
  auth.check = async function ( request, response, searchParams, realm = 'access' ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
      m.assert( !searchParams || searchParams instanceof m.url.URLSearchParams );
      m.assert( this.realms.includes( realm ) );
    }

    // Identifica se autenticação é requerida
    var isToAuth =
      request.headers[ 'sec-fetch-mode' ] == 'navigate' ||
      request.headers[ 'sec-fetch-site' ] != 'same-origin' ||
      Boolean( request.headers[ 'requires-auth' ] );

    // Não prossegue com autenticação caso ela não seja requerida
    if( !isToAuth ) return false;

    // Identificadores para autenticação
    let authHeaderData = this.decodeAuthorizationHeader( request.headers.authorization ),
        isGlobal = process.env[ 'GLOBAL_ACCESS' ] && Number( searchParams?.get( 'global' ) ),
        authFileData = this.realms[ realm ];

    // Para caso dados de autorização não existam
    if( !authHeaderData ) {
      // Caso acesso goblal ao site não seja aplicável, solicita autorização
      if( !isGlobal ) this.require( response, realm );

      // Indica que usuário não foi autenticado
      return false;
    }

    // Itera por entradas de usuário
    for( let userEntry of authFileData ) {
      // Para caso haja uma entrada de um usuário correspondente ao no cabeçalho de autorização
      if( authHeaderData.user == userEntry[ 0 ] ) {
        // Caso senha na entrada alvo corresponda à no cabeçalho, indica que usário está validado, retornando seu nome
        if( await m.bcrypt.compare( authHeaderData.password, userEntry[ 1 ] ) ) return userEntry[ 0 ];
      }
    }

    // Caso acesso goblal ao site não seja aplicável, resolicita autorização
    if( !isGlobal ) this.require( response, realm );

    // Indica que usuário não foi autenticado
    return false;
  }

  // Solicita autenticação
  auth.require = function ( response, realm = 'access' ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( response instanceof m.http.ServerResponse );
      m.assert( this.realms.includes( realm ) );
    }

    // Define status da resposta
    response.statusCode = 401;

    // Define cabeçaho de autenticação
    response.setHeader( 'WWW-Authenticate', `Basic realm=${ realm }` );

    // Encerra requisição
    return response.end();
  }

  // Decodifica cabeçalho 'authorization'
  auth.decodeAuthorizationHeader = function ( header = '' ) {
    // Não executa função caso não haja um cabeçalho
    if( !header ) return false;

    // Captura dados do usuário
    var userInput = header.split( ' ' )[ 1 ];

    // Não executa função caso não haja dados do usuário
    if( !userInput ) return false;

    // Converte dados do usuário para um texto com seu nome e senha
    var decodedInput = Buffer.from( userInput, 'base64' ).toString( 'utf8' ),
        [ username, password ] = decodedInput.split( ':' );

    // Retorna dados de acesso no cabeçalho
    return { user: username ?? '', password: password ?? '' };
  }

  // Lê arquivo de autenticação, e salva dados na respectiva propriedade de seu reino
  auth.parseFile = async function ( realm = 'access' ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( this.realms.includes( realm ) );

    // Identificadores
    var authFile = m.uri.auth[ realm ],
        authContent = await m.fileSystem.readFile( authFile, 'utf8' ),
        contentArray = authContent.split( '\n' ).filter( line => line.trim() ).map( line => line.split( ':' ) );

    // Retorna arranjo com dados do arquivo
    return this.realms[ realm ] = contentArray;
  }

  // Atribuição de propriedades de 'realms'
  let authRealms = auth.realms;

  /// Dados de autenticação para acessos ao site
  authRealms.access = [];
}
