// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const app = {};

/// Propriedades iniciais
defineProperties: {
  // Carrega variáveis de ambiente
  m.dotenv.config( { path: '/etc/tactics-server/.env' } );

  // Lança erro caso variável de ambiente do Node não tenha sido definida
  m.assert( process.env[ 'NODE_ENV' ] );

  // Nomes dos servidores
  app.names = {};

  // Portos de escuta dos servidores
  app.ports = {};

  // Servidores
  app.servers = {};

  // Identifica se ambiente é o de desenvolvimento
  app.isInDevelopment = process.env[ 'NODE_ENV' ] != 'production';

  // Identifica se ambiente está sendo executado por meio do PM2
  app.isRunByPM2 = Boolean( process.env.pm_id );

  // Inicia servidores
  app.init = async function () {
    // Identificadores
    var { servers } = this;

    // Registra dados de validação de acesso
    await m.auth.parseFile();

    // Inicia armazenamento de informações sobre arquivos do servidor
    await m.storage.init();

    // Inicia configurações para gerenciar partidas
    await m.match.init();

    // Inicia configurações para gerenciar sessões
    await m.session.init();

    // Inicia servidor padrão
    initDefaultServer: {
      // Identificadores
      let server = servers.https = m.https.createServer( {
            key: await m.fileSystem.readFile( m.uri.certificates.sslKey ),
            cert: await m.fileSystem.readFile( m.uri.certificates.ssl )
          } );

      // Evento para processamento de requisições
      server.addListener( 'request', servers.processRequest );

      // Escuta conexões
      server.listen( this.ports.https );
    }

    // Inicia servidor de redirecionamento
    initRedirectServer: {
      // Gera servidor, e adiciona a ele evento para processamento de requisições
      let server = servers.http = m.http.createServer( servers.processRequest );

      // Escuta conexões
      server.listen( this.ports.http );
    }

    // Inicia configurações de sockets
    m.socket.init();

    // Para caso aplicativo esteja sendo executado via o PM2
    if( this.isRunByPM2 ) {
      // Adiciona evento para notificar usuários no jogo sobre desligamento manual do servidor
      process.addListener( 'SIGINT', () => m.socket.game.namespace.emit( 'shut-down', 'manual' ) );

      // Adiciona evento para notificar usuários no jogo sobre desligamento do servidor devido a um erro
      for( let eventName of [ 'uncaughtException', 'unhandledRejection' ] )
        process.addListener( eventName, () => m.socket.game.namespace.emit( 'shut-down', 'error' ) );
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
  appPorts.http = 80;

  /// Porto de escuta para o https
  appPorts.https = 443;

  // Atribuição de propriedades de 'servers'
  let appServers = app.servers;

  /// Servidor de http
  appServers.http = null;

  /// Servidor de https
  appServers.https = null;

  /// Processa requisições
  appServers.processRequest = async function ( request, response ) {
    // Validação
    if( app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
    }

    // Identificadores
    var { port } = request.socket.address(),
        protocol = request.protocol = port == appPorts.http ? 'http' : 'https',
        stringURL = request.stringURL = `${ protocol }://${ app.names.canonical }${ request.url }`;

    // Tenta formatar URL
    try {
      // Captura dos dados da URL
      request.parsedURL = new m.url.URL( stringURL );
    }

    // Para caso URL não tenha sido formatada com sucesso
    catch( error ) {
      // Define 'status' da resposta como 400
      response.statusCode = 400;

      // Encerra resposta
      return response.end();
    }

    // Quando endereço da URL for o de validação do domínio para renovação do certificado de https, realiza essa validação e encerra operação
    if( await m.router.checkDomainValidation( request, response ) ) return;

    // Caso protocolo seja o de http, redireciona requisição para o servidor de https
    if( protocol == 'http' ) return appServers.redirectToHttps( request, response );

    // Prossegue processamento da requisição de https
    return appServers.processHttpsRequest( request, response );
  }

  /// Processa requisições padrão de https
  appServers.processHttpsRequest = async function ( request, response ) {
    // Validação
    if( app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
    }

    // Identificadores
    var responseExecution = executeResponse();

    // Inicia processamento da requisição
    return responseExecution.next();

    // Processamento da requisição
    async function * executeResponse() {
      // Identificadores
      var requestBodyChunks = [],
          { pathname: requestPath, search: queryString, searchParams } = request.parsedURL;

      // Adiciona evento para coleta do corpo da requisição
      request.addListener( 'data', dataChunk => requestBodyChunks.push( dataChunk ) );

      // Define cabeçalho 'Connection'
      response.setHeader( 'Connection', 'keep-alive' );

      // Define cabeçalho 'Keep-Alive'
      response.setHeader( 'Keep-Alive', 'timeout=3, max=100' );

      // Verifica autenticação de acesso, e captura nome do usuário autenticado
      request.authUser = await m.auth.check( request, response, searchParams );

      // Não continua processamento se requisição estiver encerrada
      if( response.writableEnded ) return;

      // Caso requisição ainda não tenha coletado todo o corpo, aguarda coleta
      if( !request.readableEnded ) yield request.addListener( 'end', () => responseExecution.next() );

      // Tenta tratar corpo da requisição
      try {
        // Captura corpo da requisição
        request.body = Buffer.concat( requestBodyChunks ).toString();

        // Caso requisição tenha um corpo, formata-o
        request.body &&= request.body.oFormatFrom( request.headers[ 'content-type' ] );

        // Para caso formato do corpo não seja suportado
        if( request.body === false ) {
          // Define 'status' da resposta como 415
          response.statusCode = 415;

          // Encerra resposta
          return response.end();
        }
      }

      // Para caso tenha ocorrido um erro durante o tratamento do corpo da requisição
      catch( error ) {
        // Define 'status' da resposta como 400
        response.statusCode = 400;

        // Encerra resposta
        return response.end();
      }

      // Caso corpo da requisição especifique o usuário global, ajusta-o para nenhum
      if( request.body.user && request.body.user == m.user.gobalName ) request.body.user = false;

      // Captura informações para montagem da resposta
      let { status, path: responsePath = '', content, contentType } = await m.router.route( request, response, requestPath );

      // Define status da resposta
      response.statusCode = status;

      // Para o caso de redirecionamentos
      if( status.toString().startsWith( '3' ) ) {
        // Define cabeçalho de redirecionamento
        response.setHeader( 'Location', responsePath + queryString );

        // Encerra resposta
        return response.end();
      }

      // Caso não exista um arquivo ou conteúdo vinculado à resposta, encerra-a
      if( !responsePath && !content ) return response.end();

      // Delega continuidade da operação em função do tipo de conteúdo a ser enviado
      let responseBody = responsePath ? await m.router.processPath( request, response, responsePath ) : processContent();

      // Não continua processamento se requisição estiver encerrada
      if( response.writableEnded ) return;

      // Finaliza resposta, e, caso requisição não seja 'HEAD', inseri em seu corpo o conteúdo da resposta
      return response.end( request.method == 'HEAD' ? '' : responseBody );

      // Funções

      /// Processa uma resposta a enviar conteúdo já definido
      function processContent() {
        // Define cabeçaho 'Content-Type'
        response.setHeader( 'Content-Type', contentType ?? 'text/plain' );

        // Define cabeçaho 'Content-Length'
        response.setHeader( 'Content-Length', Buffer.byteLength( content ) );

        // Retorna conteúdo a ser enviado pela resposta
        return content;
      }
    }
  }

  /// Redireciona requisição para servidor de https
  appServers.redirectToHttps = function ( request, response ) {
    // Validação
    if( app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
    }

    // Identificadores
    var { hostname, port, pathname, search } = request.parsedURL;

    // Ajusta porto da requisição, quando existente
    port &&= ':' + app.ports.https;

    // Envia cabeçalho para redirecionamento
    response.writeHead( 301, {
      Location: `https://${ hostname }${ port }${ pathname }${ search }`
    } );

    // Encerra resposta
    response.end();
  }
}
