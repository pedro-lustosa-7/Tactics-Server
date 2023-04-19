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
  router.allowedMethods = [ 'GET' ];

  // Realiza ação em função do endereço passado
  router.route = function ( method, fullPath ) {
    // Validação
    if( m.app.isInDevelopment ) m.oAssert( [ method, fullPath ].every( parameter => parameter && typeof parameter == 'string' ) );

    // Retorna promessa com ação de roteamento a ser feita
    return new Promise( function( resolve, reject ) {
      // Identificadores
      var queryStringIndex = fullPath.indexOf( '?' ),
          path = fullPath.slice( 0, queryStringIndex == -1 ? fullPath.length : queryStringIndex ),
          sitePath = m.uri.siteRoot + path,
          redirectResult, checkPathExecution;

      // Caso método passado não seja suportado por nenhuma operação de roteamento, indica isso
      if( !router.allowedMethods.includes( method.toUpperCase() ) ) return resolve( { status: 405 } );

      // Tenta acessar diretório ou arquivo passado, e caso ele não seja acessível indica que página de arquivo não encontrado deve ser enviada
      m.fileSystem.stat( sitePath ).then( stats => ( checkPathExecution = checkPath( stats ) ).next(), error => resolve( { status: 404 } ) );

      // Verifica existência de caminho passado
      function * checkPath( stats ) {
        // Trata diretórios
        adjustDirectories: {
          // Apenas executa bloco caso caminho seja um diretório
          if( !stats.isDirectory() ) break adjustDirectories;

          // Caso caminho recebido não termine com separador de diretório, adiciona-o a ele e a sua referência no site
          if( !path.endsWith( '/' ) ) path += '/', sitePath += '/';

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
      m.oAssert( typeof path == 'string' );
      m.oAssert( path.endsWith( '/' ) );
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
      m.oAssert( typeof path == 'string' );
      m.oAssert( path.endsWith( '/' ) );
    }

    // Identificadores
    var sitePath = m.uri.siteRoot + path,
        allowedFilesToSend = router.directoryIndex;

    // Adiciona ao arranjo de arquivos possíveis a serem servidos eventuais arquivos personalizados do diretório passado
    switch( path ) {
      // Para o diretório do jogo
      case '/game/':
        // Prioriza envio de 'tactics-game.html'
        allowedFilesToSend.unshift( 'tactics-game.html' );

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
}
