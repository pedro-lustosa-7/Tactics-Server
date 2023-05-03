// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const app = {};

/// Propriedades iniciais
defineProperties: {
  // Carrega variáveis de ambiente
  m.dotenv.config();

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

  // Inicia servidores
  app.init = async function () {
    // Identificadores
    var { servers } = app,
        serverName = app.names.canonical;

    // Inicia configurações para gerenciar sessões
    await m.session.init();

    // Inicia armazenamento de informações sobre arquivos do servidor
    await m.storage.init();

    // Inicia servidor padrão
    initDefaultServer: {
      // Identificadores
      let server = servers.https = m.http2.createSecureServer( {
            key: await m.fileSystem.readFile( m.uri.certificates.sslKey ),
            cert: await m.fileSystem.readFile( m.uri.certificates.ssl )
          } );

      // Evento para processamento de requisições
      server.addListener( 'request', servers.proccessRequest );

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
  appServers.proccessRequest = async function ( request, response ) {
    // Validação
    if( app.isInDevelopment ) {
      m.assert( request instanceof m.http2.Http2ServerRequest );
      m.assert( response instanceof m.http2.Http2ServerResponse );
    }

    // Identificadores
    var responseExecution = executeResponse();

    // Inicia processamento da requisição
    responseExecution.next();

    async function * executeResponse() {
      // Identificadores
      var requestStringURL = `${ request.scheme }://${ request.authority }${ request.url }`,
          requestURL = new m.url.URL( requestStringURL ),
          { pathname: requestPath, search: queryString, searchParams } = requestURL,
          requestBodyChunks = [];

      // Adiciona evento para coleta do corpo da requisição
      request.addListener( 'data', dataChunk => requestBodyChunks.push( dataChunk ) );

      // Adiciona evento para prosseguir requisição após coleta de todo seu corpo
      request.addListener( 'end', () => responseExecution.next() );

      // Aguarda coleta de todo corpo da requisição
      yield;

      // Tenta tratar corpo da requisição
      handleRequestBody: {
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
      }

      // Verifica autenticação de acesso, e captura nome do usuário autenticado
      let userName = await m.auth.check( request, response, searchParams );

      // Não continua processamento se requisição estiver encerrada
      if( response.writableEnded ) return;

      // Captura status e caminho da resposta
      let { status, path: responsePath = '' } = await m.router.route( request, response, requestPath, userName );

      // Define status da resposta
      response.statusCode = status;

      // Para o caso de redirecionamentos
      if( status.toString().startsWith( '3' ) ) {
        // Define cabeçalho de redirecionamento
        response.setHeader( 'Location', responsePath + queryString );

        // Encerra resposta
        return response.end();
      }

      // Identificadores relacionados ao arquivo vinculado à resposta
      let { base: file, ext: fileExtension } = m.path.parse( responsePath ),
          fileMime = fileExtension ? m.mime.lookup( fileExtension ) : '';

      // Caso não exista um arquivo vinculado à resposta, encerra-a
      if( !file ) return response.end();

      // Define cabeçaho 'Content-Type'
      response.setHeader( 'Content-Type', fileMime );

      // Controla cache
      cacheControl: {
        // Para caso documento requisitado seja um arquivo de HTML
        if( fileMime == 'text/html' ) {
          // Indica que não deve ser gerado um cache para o documento
          response.setHeader( 'Cache-Control', 'no-store' );

          // Encerra bloco
          break cacheControl;
        }

        // Define tratativa padrão de cache
        response.setHeader( 'Cache-Control', 'max-age=31536000, no-cache' );

        // Define cabeçalhos que precisam corresponder para que versão armazenada do arquivo seja servida
        response.setHeader( 'Vary', 'ETag' );

        // Captura valores para validação do cache
        let ifNoneMatchValue = request.headers[ 'if-none-match' ],
            fileStats = await m.fileSystem.stat( responsePath ),
            fileModifiedDate = fileStats.mtime.toGMTString(),
            fileHash = m.crypto.createHash( 'sha1' ).update( fileModifiedDate ).digest( 'hex' );

        // Define cabeçalho da 'ETag'
        response.setHeader( 'ETag', fileHash );

        // Para caso valor da 'ETag' enviado pelo requisitante seja igual ao do gerado para o arquivo alvo
        if( ifNoneMatchValue == fileHash ) {
          // Altera código da resposta para 304;
          response.statusCode = 304

          // Encerra resposta
          return response.end();
        }
      }

      // Captura conteúdo do arquivo da resposta
      let fileContent = await m.fileSystem.readFile( responsePath );

      // Para caso arquivo requisitado seja um documento de HTML
      if( fileMime == 'text/html' ) {
        // Caso usuário requisitante esteja autenticado, cria um arquivo para ele, ou, caso já exista, atualiza sua data de acesso
        if( userName ) await m.user.touch( userName, request );

        // Cria sessão do usuário alvo, ou, caso já exista, atualiza sua data de acesso
        let sessionId = await m.session.touch( request, response, userName );

        // Formata arquivo
        fileContent = Buffer.from( await m.html.format( fileContent.toString(), {
          userName: userName,
          sessionId: sessionId,
          url: requestStringURL,
          referrer: request.headers.referer
        } ) );
      }

      // Define cabeçaho 'Content-Length'
      response.setHeader( 'Content-Length', Buffer.byteLength( fileContent ) );

      // Inseri conteúdo do arquivo no corpo da resposta
      response.write( fileContent );

      // Finaliza resposta
      response.end();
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
    var requestURL = new m.url.URL( `http://${ request.headers.host }${ request.url }` ),
        requestPort = requestURL.port;

    // Ajusta porto da requisição, quando existente
    requestPort &&= ':' + app.ports.https;

    // Envia cabeçalho para redirecionamento
    response.writeHead( 301, {
      Location: `https://${ requestURL.hostname }${ requestPort }${ requestURL.pathname }${ requestURL.search }`
    } );

    // Finaliza resposta
    response.end();
  }
}
