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
  router.allowedMethods = [ 'GET', 'HEAD', 'PUT' ];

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

      // Caso tenha sido requisitada uma ação, retorna execução da ação
      if( path.startsWith( '/actions/' ) ) return resolve( await router.checkAction( request, response, path.slice( '/actions/'.length ) ) );

      // Caso método seja o 'PUT', indica que ele não é suportado nas condições atuais
      if( method == 'PUT' ) return resolve( { status: 405 } );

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
        allowedFilesToSend = this.directoryIndex;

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

    // Captura arquivos no diretório passado, e identifica qual deve ser servido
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

    // Identificadores
    var userName = request.authUser;

    // Executa operação com base no nome da ação passada
    switch( actionName ) {
      // Para caso se deseje registrar uma ação
      case 'log-action': {
        // Identificadores
        let { actionToLog } = request.body,
            sessionId = await m.session.touch( request, response, userName );

        // Registra na sessão alvo ação
        await m.session.addAction( sessionId, actionToLog );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje carregar os dados de um usuário
      case 'load-user-data': {
        // Identificadores
        var userData = userName ? ( await m.user.get( userName ) ) : {};

        // Para caso não exista um usuário logado
        if( !userName ) {
          // Captura dados da sessão atual
          let sessionData = await m.session.get( await m.session.touch( request, response, userName ) );

          // Indica que usuário é um não autenticado
          userData.name = m.user.gobalName;

          // Define foto de perfil do usuário como a padrão de novos usuários
          userData.photo = m.uri.defaultUserPhoto;

          // Atribui a usuário baralhos padrão do jogo
          userData.decks = sessionData.decks;
        }

        // Retorna dados do usuário
        return { status: 200, content: JSON.stringify( userData ), contentType: 'application/json' };
      }
      // Para caso se deseje salvar, replicar ou atualizar um baralho
      case 'save-deck':
      case 'copy-deck':
      case 'update-deck': {
        // Identificadores
        let { deck, index = 0 } = request.body,
            sessionId = await m.session.touch( request, response, userName );

        // Caso exista um usuário, salva baralho no arranjo de baralhos do usuário; do contrário, salva-o no arranjo de baralhos da sessão
        userName ? await m.user.addDeck( userName, deck, index ) : await m.session.addDeck( sessionId, deck, index );

        // Caso baralho tenha sido salvo pela primeira vez, registra essa ação
        if( actionName == 'save-deck' ) await m.session.addAction( sessionId, 'built-deck' );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje remover um baralho
      case 'remove-deck': {
        // Identificadores
        let { deckName } = request.body,
            sessionId = await m.session.touch( request, response, userName );

        // Caso exista um usuário, remove baralho do arranjo de baralhos do usuário; do contrário, remove-o do arranjo de baralhos da sessão
        userName ? await m.user.removeDeck( userName, deckName ) : await m.session.removeDeck( sessionId, deckName );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje renomear um baralho
      case 'rename-deck': {
        // Identificadores
        let { deck, formerName, index = 0 } = request.body,
            sessionId = await m.session.touch( request, response, userName );

        // Para caso usuário esteja logado
        if( userName ) {
          // Remove dos baralhos do usuário o baralho de nome original
          await m.user.removeDeck( userName, formerName );

          // Adiciona baralho renomeado aos baralhos do usuário
          await m.user.addDeck( userName, deck, index );
        }

        // Do contrário
        else {
          // Remove dos baralhos da sessão o baralho de nome original
          await m.session.removeDeck( sessionId, formerName );

          // Adiciona baralho renomeado aos baralhos da sessão
          await m.session.addDeck( sessionId, deck, index );
        }

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Para caso se deseje alterar o idioma do site
      case 'change-language': {
        // Identificadores
        let { language } = request.body;

        // Caso um idioma não tenha sido passado ou não seja suportado, indica que requisição é inválida
        if( !m.language.available.includes( language ) ) return { status: 400 };

        // Captura Id da sessão
        let sessionId = await m.session.touch( request, response, userName );

        // Altera idioma da sessão atual
        await m.session.set( sessionId, { 'language': language } );

        // Indica que o requisitante alterou o idioma para o passado
        await m.session.addAction( sessionId, `changed-lang-to-${ language }` );

        // Caso exista um usuário, altera idioma do usuário
        if( userName ) await m.user.set( userName, { 'language': language } );

        // Indica que não há um conteúdo esperado para a resposta
        return { status: 204 };
      }
      // Indica que operação é inválida
      default:
        return { status: 400 };
    }
  }
}
