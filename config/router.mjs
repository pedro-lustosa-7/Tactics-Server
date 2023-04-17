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
  router.route = function ( method, path ) {
    // Validação
    if( m.app.isInDevelopment ) m.oAssert( [ method, path ].every( parameter => parameter && typeof parameter == 'string' ) );

    // Retorna promessa com ação de roteamento a ser feita
    return new Promise( function( resolve, reject ) {
      // Identificadores
      var sitePath = m.uri.siteRoot + path,
          redirectResult, checkPathExecution;

      // Caso método passado não seja suportado por nenhuma operação de roteamento, indica isso
      if( !router.allowedMethods.includes( method ) ) return resolve( { status: 405 } );

      // Tenta acessar diretório ou arquivo passado
      m.fileSystem.stat( sitePath, ( error, stats ) => ( checkPathExecution = checkPath( error, stats ) ).next() );

      // Verifica existência de caminho passado
      function * checkPath( error, stats ) {
        // Caso caminho não seja acessível, indica que página de arquivo não encontrado deve ser enviada
        if( error ) return resolve( { status: 404 } );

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
  router.checkFileToSend = function ( path ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.oAssert( typeof path == 'string' );
      m.oAssert( path.endsWith( '/' ) );
    }

    // Retorna promessa com nome do arquivo a ser servido
    return new Promise( function ( resolve, reject ) {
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
      m.fileSystem.readdir( sitePath, checkDirectoryIndex );

      // Identifica qual arquivo deve ser servido, dentre os no diretório alvo
      function checkDirectoryIndex( error, filesInDir ) {
        // Não executa função caso tenha havido um erro
        if( error ) return reject( error );

        // Retorna nome do arquivo a ser servido no diretório acessado, caso exista
        for( let file of allowedFilesToSend )
          if( filesInDir.includes( file ) ) return resolve( sitePath + file );

        // Indica que nenhum arquivo deve ser por padrão servido
        return resolve( false );
      }
    } );
  }
}
