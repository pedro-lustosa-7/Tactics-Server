// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const router = {};

/// Propriedades iniciais
defineProperties: {
  // Define arquivo a ser servido por padrão quando diretório for acessado, em ordem de preferência
  router.directoryIndex = [ 'index.html' ];

  // Define métodos suportados para operações de roteamento
  router.allowedMethods = [ 'GET', 'HEAD', 'PATCH' ];

  // Realiza ação em função do endereço passado
  router.route = function ( request, response, path ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
      m.assert( path && typeof path == 'string' );
    }

    // Retorna promessa com ação de roteamento a ser feita
    return new Promise( async function ( resolve, reject ) {
      // Identificadores
      var sitePath = m.uri.siteRoot + path,
          { method } = request,
          redirectResult, checkPathExecution;

      // Caso método passado não seja suportado por nenhuma operação de roteamento, indica isso
      if( !router.allowedMethods.includes( method ) ) return resolve( { status: 405 } );

      // Para caso método seja o 'PATCH'
      if( method == 'PATCH' ) {
        // Caso não tenha sido requisitada uma ação, indica que método não é suportado nas condições atuais
        if( !path.startsWith( '/actions/' ) ) return resolve( { status: 405 } );

        // Caso requisição não provenha do site, invalida-a
        if( request.headers[ 'sec-fetch-site' ] != 'same-origin' ) return resolve( { status: 403 } );

        // Retorna execução da ação
        return resolve( await router.checkAction( request, response, path.slice( '/actions/'.length ) ) );
      }

      // Tenta acessar diretório ou arquivo passado, e caso ele não seja acessível indica que página de arquivo não encontrado deve ser enviada
      m.fileSystem.stat( sitePath ).then( stats => ( checkPathExecution = checkPath( stats ) ).next(), error => resolve( { status: 404 } ) );

      // Verifica existência de caminho passado
      function * checkPath( stats ) {
        // Trata diretórios
        adjustDirectories: {
          // Apenas executa bloco caso caminho seja um diretório
          if( !stats.isDirectory() ) break adjustDirectories;

          // Caso caminho recebido não termine com separador de diretório, redireciona página para sua versão com o separador
          if( !path.endsWith( '/' ) ) return resolve( { status: 301, path: path + '/' } );

          // Indica eventual necessidade de redirecionar requisição para outro diretório
          if( redirectResult = router.checkRedirect( path ) ) return resolve( redirectResult );

          // Captura arquivo a ser exibido tendo como referência diretório passado
          sitePath = yield router.checkFileToSend( path ).then( fileName => checkPathExecution.next( fileName ), error => reject( error ) );

          // Caso não haja um arquivo a ser servido, indica que diretório não pode ser acessado diretamente
          if( !sitePath ) return resolve( { status: 403 } );
        }

        // Retorna sinal positivo para exibição do arquivo alvo
        return resolve( { status: 200, path: sitePath } );
      }
    } );
  }

  // Verifica se um redirecionamento deve ser feito para o diretório passado
  router.checkRedirect = function ( path ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( typeof path == 'string' );
      m.assert( path.endsWith( '/' ) );
    }

    // Verificação de redirecionamento
    switch( path ) {
      // Redirecionamento do diretório raiz do site para o do jogo
      case '/':
        return { status: 302, path: '/game/' };
      // Aponta que não deve ser feito um redirecionamento
      default:
        return false;
    }
  }

  // Verifica arquivo padrão a ser servido para diretório passado
  router.checkFileToSend = async function ( path ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( typeof path == 'string' );
      m.assert( path.endsWith( '/' ) );
    }

    // Identificadores
    var sitePath = m.uri.siteRoot + path,
        allowedFilesToSend = this.directoryIndex.slice();

    // Adiciona ao arranjo de arquivos possíveis a serem servidos eventuais arquivos personalizados do diretório passado
    switch( path ) {
      // Para o diretório do jogo
      case '/game/':
        // Prioriza envio de 'tactics-game.html'
        allowedFilesToSend.unshift( 'tactics-game.html' );

        // Encerra operação
        break;
      // Para o diretório do manual
      case '/manual/':
        // Prioriza envio de 'tactics-manual.html'
        allowedFilesToSend.unshift( 'tactics-manual.html' );

        // Encerra operação
        break;
    }

    // Captura arquivos no diretório passado
    let filesInDir = await m.fileSystem.readdir( sitePath );

    // Retorna nome do arquivo a ser servido no diretório acessado, caso exista
    for( let file of allowedFilesToSend )
      if( filesInDir.includes( file ) ) return sitePath + file;

    // Indica que nenhum arquivo deve ser por padrão servido
    return false;
  }

  // Executa ação requisitada
  router.checkAction = async function ( request, response, actionName ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( response instanceof m.http.ServerResponse );
      m.assert( typeof actionName == 'string' );
    }

    // Executa operação com base no nome da ação passada
    switch( actionName ) {
      // Para caso se deseje atualizar dados de uma sessão
      case 'update-session': {
        // Identificadores
        let { dataObject } = request.body,
            sessionId = await m.session.touch( request, response );

        // Atualiza dados da sessão
        await m.session.setOnJson( sessionId, dataObject );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje registrar uma ação
      case 'log-action': {
        // Identificadores
        let { actionToLog } = request.body,
            sessionId = await m.session.touch( request, response );

        // Registra na sessão alvo ação
        await m.session.addAction( sessionId, actionToLog );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje alterar o idioma do site
      case 'change-language': {
        // Identificadores
        let { user: userName = request.authUser, language } = request.body;

        // Caso um idioma não tenha sido passado ou não seja suportado, indica que requisição é inválida
        if( !m.language.available.includes( language ) ) return { status: 400 };

        // Caso haja um usuário logado e tenha sido especificado um usuário global, aponta que ação não é praticável
        if( request.authUser && !userName ) return { status: 422 };

        // Para caso usuário especificado seja igual ao autenticado
        if( userName == request.authUser ) {
          // Captura Id da sessão
          let sessionId = await m.session.touch( request, response );

          // Altera idioma da sessão atual
          await m.session.setOnJson( sessionId, { 'language': language } );

          // Indica que o requisitante alterou o idioma para o passado
          await m.session.addAction( sessionId, `changed-language-to-${ language }` );
        }

        // Caso exista um usuário especificado, altera seu idioma
        if( userName ) await m.user.setOnJson( userName, { 'language': language } );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje carregar os dados de um usuário
      case 'load-user-data': {
        // Identificadores
        let userName = request.body.user ?? request.authUser,
            userData = userName ? await m.user.getFromJson( userName ) : {};

        // Caso haja um usuário logado e tenha sido especificado um usuário global, aponta que ação não é praticável
        if( request.authUser && !userName ) return { status: 422 };

        // Para caso não exista um usuário especificado
        if( !userName ) {
          // Captura dados da sessão atual
          let sessionData = await m.session.getFromJson( await m.session.touch( request, response ) );

          // Indica que usuário é um de sessão
          userData.name = m.user.gobalName;

          // Define foto de perfil do usuário como a padrão de novos usuários
          userData.photo = m.uri.defaultUserPhoto;

          // Atribui a usuário baralhos e preferências padrão da sessão
          for( let key of [ 'decks', 'preferences' ] ) userData[ key ] = sessionData[ key ];
        }

        // Retorna dados do usuário
        return { status: 200, content: JSON.stringify( userData ), contentType: 'application/json' };
      }
      // Para caso se deseje atualizar dados de um usuário
      case 'update-user': {
        // Identificadores
        let { user: userName = request.authUser, dataObject } = request.body;

        // Caso não tenha sido especificado um usuário, aponta que ação não é praticável
        if( !userName ) return { status: 422 };

        // Atualiza dados do usuário especificado
        await m.user.setOnJson( userName, dataObject );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje salvar um baralho
      case 'save-deck': {
        // Identificadores
        let { user: userName = request.authUser, deck, index = 0 } = request.body,
            sessionId = !userName || userName == request.authUser ? await m.session.touch( request, response ) : '';

        // Caso haja um usuário logado e tenha sido especificado um usuário global, aponta que ação não é praticável
        if( request.authUser && !userName ) return { status: 422 };

        // Caso exista um usuário especificado, salva baralho no arranjo de baralhos do usuário; do contrário, salva-o no arranjo de baralhos da sessão
        userName ? await m.user.addJsonDeck( userName, deck, index ) : await m.session.addJsonDeck( sessionId, deck, index );

        // Caso usuário especificado seja igual ao autenticado, registra ação de salvar baralho
        if( userName == request.authUser ) await m.session.addAction( sessionId, 'built-deck' );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje replicar ou atualizar um baralho
      case 'copy-deck':
      case 'update-deck': {
        // Identificadores
        let { user: userName = request.authUser, deck, index = 0 } = request.body;

        // Caso haja um usuário logado e tenha sido especificado um usuário global, aponta que ação não é praticável
        if( request.authUser && !userName ) return { status: 422 };

        // Caso exista um usuário especificado, manipula baralho no arranjo de baralhos do usuário; do contrário, o faz no arranjo de baralhos da sessão
        userName ? await m.user.addJsonDeck( userName, deck, index ) : await m.session.addJsonDeck( await m.session.touch( request, response ), deck, index );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje remover um baralho
      case 'remove-deck': {
        // Identificadores
        let { user: userName = request.authUser, deckName } = request.body;

        // Caso haja um usuário logado e tenha sido especificado um usuário global, aponta que ação não é praticável
        if( request.authUser && !userName ) return { status: 422 };

        // Caso exista um usuário, remove baralho do arranjo de baralhos do usuário; do contrário, remove-o do arranjo de baralhos da sessão
        userName ? await m.user.removeJsonDeck( userName, deckName ) : await m.session.removeJsonDeck( await m.session.touch( request, response ), deckName );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje renomear um baralho
      case 'rename-deck': {
        // Identificadores
        let { user: userName = request.authUser, deck, formerName, index = 0 } = request.body;

        // Para caso haja um usuário especificado
        if( userName ) {
          // Remove dos baralhos do usuário o baralho de nome original
          await m.user.removeJsonDeck( userName, formerName );

          // Adiciona baralho renomeado aos baralhos do usuário
          await m.user.addJsonDeck( userName, deck, index );
        }

        // Do contrário, para caso usuário especificado seja igual ao autenticado
        else if( userName == request.authUser ) {
          // Captura id da sessão
          let sessionId = await m.session.touch( request, response );

          // Remove dos baralhos da sessão o baralho de nome original
          await m.session.removeJsonDeck( sessionId, formerName );

          // Adiciona baralho renomeado aos baralhos da sessão
          await m.session.addJsonDeck( sessionId, deck, index );
        }

        // Do contrário, aponta que ação não é praticável
        else return { status: 422 };

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje atualizar dados de uma partida
      case 'update-match': {
        // Identificadores
        let { match: matchName, dataObject } = request.body;

        // Atualiza dados da partida especificada
        await m.match.setOnJson( matchName, dataObject );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Indica que operação é inválida
      default:
        return { status: 400 };
    }
  }

  // Processa uma resposta a enviar conteúdo de um arquivo, e retorna conteúdo do arquivo requisitado
  router.processPath = async function ( request, response, path ) {
    // Captura dados armazenados do arquivo alvo
    var storedFile = m.storage.files[ path ] ?? {};

    // Define cabeçaho 'Content-Type'
    response.setHeader( 'Content-Type', storedFile.contentType || m.mime.lookup( path ) );

    // Define cabeçaho 'Last-Modified', se aplicável
    if( storedFile.lastModified ) response.setHeader( 'Last-Modified', storedFile.lastModified );

    // Caso uma propriedade de controle de cache não tenha sido registrada ou seja 'no-store', define-a como tal
    if( !storedFile.cacheControl || storedFile.cacheControl == 'no-store' ) response.setHeader( 'Cache-Control', 'no-store' )

    // Do contrário
    else {
      // Define cabeçalho 'Cache-Control'
      response.setHeader( 'Cache-Control', storedFile.cacheControl );

      // Define cabeçalho 'ETag'
      response.setHeader( 'ETag', storedFile.eTag || Math.random() );

      // Define cabeçalho 'Expires'
      response.setHeader( 'Expires', storedFile.expires || '0' );

      // Para caso valor da 'ETag' enviada pelo requisitante seja igual ao do gerado para o arquivo alvo
      if( storedFile.eTag == request.headers[ 'if-none-match' ] ) {
        // Altera código da resposta para 304
        response.statusCode = 304;

        // Encerra resposta
        return response.end();
      }
    }

    // Identificadores relativos ao conteúdo do arquivo da resposta
    let isEncoded = await ( async function () {
          // Captura cabeçalho 'accept-encoding' enviado
          var encodingHeader = request.headers[ 'accept-encoding' ]?.trim();

          // Caso não haja uma versão comprimida do arquivo, ou navegador não a aceite, indica que arquivo não será enviado comprimido
          if( !storedFile.encodedContent || encodingHeader != '*' && !/(^|, ?)gzip($| ?,|;q=(?!0 ?,))/.test( encodingHeader ) ) return false;

          // Define cabeçaho 'Content-Encoding'
          response.setHeader( 'Content-Encoding', 'gzip' );

          // Define cabeçaho 'Vary'
          response.setHeader( 'Vary', 'Accept-Encoding' );

          // Indica que arquivo será enviado comprimido
          return true;
        } )(),
        fileContent = isEncoded ? storedFile.encodedContent : storedFile.content ?? await m.fileSystem.readFile( path );

    // Para caso arquivo requisitado exista na armazenagem e seja um documento de HTML
    if( storedFile.contentType == 'text/html' ) {
      // Caso usuário requisitante esteja autenticado, cria um arquivo para ele, ou, caso já exista, atualiza sua data de acesso
      if( request.authUser ) await m.user.touch( request );

      // Cria sessão do usuário requisitante, ou, caso já exista, atualiza sua data de acesso
      let sessionId = await m.session.touch( request, response );

      // Formata arquivo
      fileContent = Buffer.from( await m.html.format( fileContent, {
        authUser: request.authUser || '',
        sessionId: sessionId,
        url: request.stringURL,
        referrer: request.headers.referer
      } ) );
    }

    // Define cabeçaho 'Content-Length'
    response.setHeader( 'Content-Length', isEncoded ? storedFile.encodedContentLength : storedFile.contentLength ?? Buffer.byteLength( fileContent ) );

    // Retorna conteúdo do arquivo processado
    return fileContent;
  }

  // Verifica se endereço da URL atual é o de validação do domínio para o certificado de HTTPS, e em caso afirmativo realiza essa validação
  router.checkDomainValidation = async function ( request, response ) {
    // Não executa função caso caminho da requisição não seja o de validação do domínio
    if( !request.parsedURL.pathname.startsWith( '/.well-known/' ) ) return false;

    // Identificadores
    var { pathname } = request.parsedURL,
        sitePath = m.uri.siteRoot + pathname,
        stats = await m.fileSystem.stat( sitePath ).catch( error => false );

    // Não executa função caso caminho da requisição não tenha sido encontrado
    if( !stats ) return false;

    // Não executa função caso caminho da requisição seja um diretório
    if( stats.isDirectory() ) return false;

    // Prepara resposta sobre o arquivo requisitado, e captura seu conteúdo
    let fileContent = await router.processPath( request, response, sitePath );

    // Não continua função se requisição estiver encerrada
    if( response.writableEnded ) return true;

    // Define status da resposta
    response.statusCode = 200;

    // Encerra requisição
    response.end( request.method == 'HEAD' ? '' : fileContent );

    // Indica que foi enviada uma resposta para validação do domínio
    return true;
  }
}
