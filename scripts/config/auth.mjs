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
      m.oAssert( request instanceof m.http2.Http2ServerRequest );
      m.oAssert( response instanceof m.http2.Http2ServerResponse );
      m.oAssert( !searchParams || searchParams instanceof m.url.URLSearchParams );
      m.oAssert( auth.realms.includes( realm ) );
    }

    // Não executa função caso acesso global ao site seja permitido e tenha sido explicitado na requisição
    if( process.env[ 'GLOBAL_ACCESS' ] && Number( searchParams?.get( 'global' ) ) ) return false;

    // Captura dados do cabeçalho de autorização
    var authHeaderData = auth.decodeAuthorizationHeader( request.headers.authorization );

    // Para caso dados de autorização não existam
    if( !authHeaderData ) {
      // Solicita autorização
      this.require( response, realm );

      // Indica que usuário não foi autenticado
      return false;
    }

    // Captura dados do arquivo de autenticação
    let authFileData = await auth.parseFile( realm );

    // Itera por entradas de usuário
    for( let userEntry of authFileData ) {
      // Para caso haja uma entrada de um usuário correspondente ao no cabeçalho de autorização
      if( authHeaderData.user == userEntry[ 0 ] ) {
        // Caso senha na entrada alvo corresponda à no cabeçalho, indica que usário está validado, retornando seu nome
        if( await m.bcrypt.compare( authHeaderData.password, userEntry[ 1 ] ) ) return userEntry[ 0 ];
      }
    }

    // Resolicita autorização
    this.require( response, realm );

    // Indica que usuário não foi autenticado
    return false;
  }

  // Solicita autenticação
  auth.require = function ( response, realm = 'access' ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.oAssert( response instanceof m.http2.Http2ServerResponse );
      m.oAssert( auth.realms.includes( realm ) );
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

    // Identificadores
    var userInput = header.split( ' ' )[ 1 ],
        decodedInput = Buffer.from( userInput, 'base64' ).toString( 'utf8' ),
        [ username, password ] = decodedInput.split( ':' );

    // Retorna dados de acesso no cabeçalho
    return { user: username, password: password };
  }

  // Lê arquivo de autenticação, e retorna dados em um arranjo
  auth.parseFile = async function ( realm = 'access' ) {
    // Validação
    if( m.app.isInDevelopment ) m.oAssert( auth.realms.includes( realm ) );

    // Identificadores
    var authFile = m.uri.auth[ realm ],
        authContent = await m.fileSystem.readFile( authFile, 'utf8' ),
        contentArray = authContent.split( '\n' ).filter( line => line.trim() ).map( line => line.split( ':' ) );

    // Retorna arranjo com dados do arquivo
    return contentArray;
  }
}
