// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const app = {};

/// Propriedades iniciais
defineProperties: {
  // Lança erro caso variável de ambiente do Node não tenha sido definida
  m.oAssert( process.env[ 'NODE_ENV' ] );

  // Nomes dos servidores
  app.names = {};

  // Portos de escuta dos servidores
  app.ports = {};

  // Servidores
  app.servers = {};

  // Identifica se ambiente é o de desenvolvimento
  app.isInDevelopment = process.env[ 'NODE_ENV' ] != 'production';

  // Inicia servidores
  app.init = function () {
    // Identificadores
    var { servers } = app,
        serverName = app.names.canonical;

    // Inicia servidor padrão
    initDefaultServer: {
      // Identificadores
      let server = servers.https = m.http2.createSecureServer( {
            key: m.fileSystem.readFileSync( m.uri.certificates.sslKey ),
            cert: m.fileSystem.readFileSync( m.uri.certificates.ssl )
          } );

      // Adiciona evento de 'stream' para definição da resposta padrão
      server.addListener( 'stream', servers.proccessRequest );

      // Escuta conexões
      server.listen( app.ports.https, serverName );
    }

    // Inicia servidor de redirecionamento
    initRedirectServer: {
      // Gera servidor, e adiciona a ele evento de redirecionamento
      let server = servers.http = m.http.createServer( servers.redirectToHttps );

      // Escuta conexões
      server.listen( app.ports.http, serverName );
    }
  }

  // Atribuição de propriedades de 'names'
  let appNames = app.names;

  /// Nome canônico
  appNames.canonical = app.isInDevelopment ? 'tactics.local' : 'tactics-card-game.com';

  /// Todos os nomes
  appNames.all = [ appNames.canonical, 'www.' + appNames.canonical ];

  // Atribuição de propriedades de 'ports'
  let appPorts = app.ports;

  /// Porto de escuta para o http
  appPorts.http = 84;

  /// Porto de escuta para o https
  appPorts.https = 85;

  // Atribuição de propriedades de 'servers'
  let appServers = app.servers;

  /// Servidor de http
  appServers.http = null;

  /// Servidor de https
  appServers.https = null;

  /// Processa requisições padrão de https
  appServers.proccessRequest = function ( stream, headers ) {
    // Identificadores
    var sendStreamExecution;

    // Operação a ser feita após a captura do resultado de roteamento sobre requisição alvo
    m.router.route( headers[ ':method' ], headers[ ':path' ] ).then( result => ( sendStreamExecution = sendStream( result ) ).next() );

    // Envia stream relativa à requisição
    function * sendStream( result ) {
      // Identificadores
      var headers = {},
          { status, path } = result,
          file = path?.slice( path.lastIndexOf( '/' ) + 1 ) || null;

      // Definição de cabeçalhos

      /// Do status
      headers[ ':status' ] = status;

      /// Do tipo de conteúdo, se aplicável
      if( file ) headers[ 'Content-type' ] = m.mime.lookup( file );

      /// De redirecionamento, se aplicável
      if( status.toString().startsWith( '3' ) ) headers[ 'Location' ] = path;

      // Atribuição dos cabeçalhos
      stream.respond( headers );

      // Caso exista um arquivo a ser lido
      if( file ) {
        // Captura conteúdo do arquivo alvo
        let content = yield m.fileSystem.readFile( path, ( error, content ) => sendStreamExecution.next( content ) );

        // Inseri conteúdo do arquivo alvo
        stream.write( content );
      }

      // Envia corpo da resposta
      stream.end();
    }
  }

  /// Redireciona requisição para servidor de https
  appServers.redirectToHttps = function ( request, response ) {
    // Validação
    if( app.isInDevelopment ) {
      m.oAssert( request instanceof m.http.IncomingMessage );
      m.oAssert( response instanceof m.http.ServerResponse );
    }

    // Identificadores
    var requestURL = new m.url.URL( `http://${ request.headers.host }${ request.url }` ),
        requestPort = requestURL.port;

    // Ajusta porto da requisição, quando existente
    requestPort &&= ':' + app.ports.https;

    // Envia cabeçalho para redirecionamento
    response.writeHead( 301, {
      Location: `https://${ requestURL.hostname }${ requestPort }${ requestURL.pathname }`
    } );

    // Finaliza resposta
    response.end();
  }
}
